import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  doc, setDoc, updateDoc, onSnapshot, getDoc,
  increment, serverTimestamp, arrayUnion,
} from "firebase/firestore";
import type { Unsubscribe } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";

// ── Types ─────────────────────────────────────────────────────────────────────

export type CompanionSpecies    = "otter" | "dragon" | "fox" | "penguin";
export type CompanionPronouns  = "they/them" | "he/him" | "she/her";
export type EvolutionStage     = "egg" | "baby" | "toddler" | "child" | "teen" | "adult" | "legendary";
export type CompanionPersonality =
  | "playful" | "calm" | "curious" | "adventurous" | "affectionate" | "silly";
export type CeremonyPhase =
  | "naming" | "coloring" | "personality" | "hatching"
  | "welcome" | "celebration" | null;

export type CompanionMode = "minimal" | "companion" | null;
export type CompanionMood = "happy" | "excited" | "calm" | "sleepy" | "playful";
export type XPSource =
  | "check-in"
  | "devotional-section"
  | "devotional-complete"
  | "challenge-log"
  | "challenge-win"
  | "date-night"
  | "goal-progress"
  | "streak-milestone"
  | "workout-complete"
  | "workout-couple"
  | "connection-complete";

export type CompanionLevel = {
  level: number;
  name: string;
  minXP: number;
  maxXP: number;
};

// ── Color palettes & personality data ────────────────────────────────────────

export const SPECIES_COLORS: Record<CompanionSpecies, { id: string; name: string; hex: string }[]> = {
  otter: [
    { id: "brown",    name: "Classic",   hex: "#C97B3A" },
    { id: "dark",     name: "Chocolate", hex: "#6B3A1F" },
    { id: "sandy",    name: "Sandy",     hex: "#E8B98A" },
    { id: "silver",   name: "Silver",    hex: "#9DB2C0" },
    { id: "midnight", name: "Midnight",  hex: "#374151" },
    { id: "rose",     name: "Rosy",      hex: "#C97B8A" },
  ],
  dragon: [
    { id: "emerald",  name: "Emerald",   hex: "#10B981" },
    { id: "violet",   name: "Violet",    hex: "#8B5CF6" },
    { id: "crimson",  name: "Crimson",   hex: "#EF4444" },
    { id: "sapphire", name: "Sapphire",  hex: "#3B82F6" },
    { id: "gold",     name: "Golden",    hex: "#F59E0B" },
    { id: "onyx",     name: "Onyx",      hex: "#1F2937" },
  ],
  fox: [
    { id: "orange",   name: "Classic",   hex: "#F97316" },
    { id: "red",      name: "Ember",     hex: "#DC2626" },
    { id: "white",    name: "Arctic",    hex: "#D1D5DB" },
    { id: "gold",     name: "Golden",    hex: "#EAB308" },
    { id: "night",    name: "Shadow",    hex: "#1F2937" },
    { id: "rose",     name: "Twilight",  hex: "#EC4899" },
  ],
  penguin: [
    { id: "classic",  name: "Classic",   hex: "#374151" },
    { id: "sky",      name: "Sky Blue",  hex: "#38BDF8" },
    { id: "purple",   name: "Purple",    hex: "#A78BFA" },
    { id: "mint",     name: "Mint",      hex: "#34D399" },
    { id: "peach",    name: "Peach",     hex: "#FCA5A5" },
    { id: "golden",   name: "Golden",    hex: "#FCD34D" },
  ],
};

export const PERSONALITY_DATA: {
  key: CompanionPersonality;
  emoji: string;
  name: string;
  tagline: string;
  desc: string;
}[] = [
  { key: "playful",      emoji: "😄", name: "Playful",      tagline: "Loves to bounce & spin",   desc: "Bounces with energy, hops to celebrate, and brings joy to every moment together." },
  { key: "calm",         emoji: "🌿", name: "Calm",         tagline: "Peaceful & grounding",      desc: "Gentle floating, slow deep breaths, sleepy eyes. A peaceful presence beside you." },
  { key: "curious",      emoji: "🔭", name: "Curious",      tagline: "Always exploring",          desc: "Tilts their head, looks around constantly, and lights up whenever something new appears." },
  { key: "adventurous",  emoji: "🌟", name: "Adventurous",  tagline: "Ready for anything",        desc: "Energetic and bold — always pointing toward the horizon. Loves when you unlock new things." },
  { key: "affectionate", emoji: "❤️",  name: "Affectionate", tagline: "Warm & full of love",       desc: "Creates little heart particles, waves hello often, and always smiles warmly at you." },
  { key: "silly",        emoji: "🎭", name: "Silly",        tagline: "Goofy & unpredictable",     desc: "Surprise dances, random spins, goofy expressions. Keeps both of you laughing together." },
];

// ── Species / Evolution / World data ──────────────────────────────────────────

export const COMPANION_SPECIES_DATA: {
  key:         CompanionSpecies;
  emoji:       string;
  name:        string;
  personality: string;
  description: string;
  eggGlow:     string;
  colors:      { top: string; mid: string; glow: string };
}[] = [
  { key: "otter",   emoji: "🦦", name: "Otter",       personality: "Playful & Affectionate", description: "Represents teamwork and affection. Otters hold hands while they sleep.",        eggGlow: "#C97B3A", colors: { top: "#E8956A", mid: "#C97B3A", glow: "#E8956A" } },
  { key: "dragon",  emoji: "🐉", name: "Baby Dragon", personality: "Bold & Magical",         description: "Rare and powerful, a baby dragon represents the extraordinary magic of your love.", eggGlow: "#8B5CF6", colors: { top: "#A78BFA", mid: "#6D28D9", glow: "#8B5CF6" } },
  { key: "fox",     emoji: "🦊", name: "Fox",         personality: "Curious & Adventurous",   description: "Represents shared adventure and the joy of exploring life together.",          eggGlow: "#F97316", colors: { top: "#FB923C", mid: "#EA580C", glow: "#F97316" } },
  { key: "penguin", emoji: "🐧", name: "Penguin",     personality: "Loyal & Devoted",         description: "Represents loyalty and lifelong partnership. Penguins mate for life.",         eggGlow: "#60A5FA", colors: { top: "#93C5FD", mid: "#3B82F6", glow: "#60A5FA" } },
];

export const EVOLUTION_STAGES: { stage: EvolutionStage; name: string; levelMin: number; emoji: string; desc: string }[] = [
  { stage: "egg",      name: "Egg",      levelMin: 1,   emoji: "🥚", desc: "Your companion waits inside, full of potential."                       },
  { stage: "baby",     name: "Baby",     levelMin: 2,   emoji: "🐣", desc: "Hatched! Small and curious, just beginning to discover the world."     },
  { stage: "toddler",  name: "Toddler",  levelMin: 10,  emoji: "🐾", desc: "Growing fast! Full of energy and starting to show their personality."  },
  { stage: "child",    name: "Child",    levelMin: 25,  emoji: "🌱", desc: "Developing fast. Loves to play and celebrate every win with you."      },
  { stage: "teen",     name: "Teen",     levelMin: 50,  emoji: "🌟", desc: "Coming into their own — unique animations and special abilities."      },
  { stage: "adult",    name: "Adult",    levelMin: 75,  emoji: "✨", desc: "Fully grown — a true reflection of your relationship's journey."       },
  { stage: "legendary",name: "Legendary",levelMin: 100, emoji: "👑", desc: "Legendary status. A bond forged through extraordinary love together."  },
];

export function getEvolutionStage(level: number): EvolutionStage {
  if (level >= 100) return "legendary";
  if (level >= 75)  return "adult";
  if (level >= 50)  return "teen";
  if (level >= 25)  return "child";
  if (level >= 10)  return "toddler";
  if (level >= 2)   return "baby";
  return "egg";
}

// After hatching, level 1 is "baby" — the egg stage only exists pre-hatch
export function getEvolutionStageAfterHatch(level: number): EvolutionStage {
  if (level >= 100) return "legendary";
  if (level >= 75)  return "adult";
  if (level >= 50)  return "teen";
  if (level >= 25)  return "child";
  if (level >= 10)  return "toddler";
  return "baby";
}

export const WORLD_UNLOCKABLES = [
  { id: "island",    name: "Floating Island",  emoji: "🏝️", unlockLevel: 1, desc: "Your companion's home above the clouds"  },
  { id: "flower",    name: "First Flower",     emoji: "🌸", unlockLevel: 1, desc: "Love begins to bloom"                    },
  { id: "tree",      name: "Blossoming Tree",  emoji: "🌳", unlockLevel: 2, desc: "Roots that grow deep together"           },
  { id: "garden",    name: "Garden",           emoji: "🌻", unlockLevel: 2, desc: "Tending to something beautiful"          },
  { id: "bridge",    name: "Bridge",           emoji: "🌉", unlockLevel: 3, desc: "Connecting two hearts"                   },
  { id: "campfire",  name: "Campfire",         emoji: "🔥", unlockLevel: 3, desc: "Warmth you share together"              },
  { id: "lanterns",  name: "Lanterns",         emoji: "🏮", unlockLevel: 4, desc: "Light guiding your path"                },
  { id: "cabin",     name: "Cozy Cabin",       emoji: "🏡", unlockLevel: 4, desc: "Home built together"                    },
  { id: "fireflies", name: "Fireflies",        emoji: "✨", unlockLevel: 5, desc: "Magic in the evening air"               },
  { id: "waterfall", name: "Waterfall",        emoji: "💧", unlockLevel: 5, desc: "Love that flows endlessly"              },
  { id: "seasonal",  name: "Seasonal Decor",   emoji: "🎄", unlockLevel: 6, desc: "Celebrate every season together"        },
];

// ── Constants ─────────────────────────────────────────────────────────────────

const LEVEL_NAMES = [
  "Seedling", "Budding", "Flourishing", "Thriving", "Radiant", "Luminous",
  "Glowing", "Vibrant", "Blooming", "Dazzling", "Brilliant", "Shining",
  "Resplendent", "Effulgent", "Transcendent",
];

export const COMPANION_LEVELS: CompanionLevel[] = Array.from({ length: 100 }, (_, i) => {
  const level = i + 1;
  const minXP = level === 1 ? 0 : Math.round(200 * Math.pow(level - 1, 1.4));
  const maxXP = Math.round(200 * Math.pow(level, 1.4));
  return { level, name: LEVEL_NAMES[Math.min(i, LEVEL_NAMES.length - 1)], minXP, maxXP };
});

export const XP_VALUES: Record<XPSource, number> = {
  "check-in":            20,
  "devotional-section":   5,
  "devotional-complete": 30,
  "challenge-log":       15,
  "challenge-win":       50,
  "date-night":          40,
  "goal-progress":       10,
  "streak-milestone":    25,
  "workout-complete":    20,
  "workout-couple":      35,
  "connection-complete": 25,
};

export const COMPANION_BACKGROUNDS = [
  { id: "meadow",   name: "Meadow",   colors: ["#0A2F1F", "#1A5035"] as [string, string], accent: "#4ADE80", unlockLevel: 1 },
  { id: "twilight", name: "Twilight", colors: ["#1A0A2E", "#2E1055"] as [string, string], accent: "#C084FC", unlockLevel: 2 },
  { id: "aurora",   name: "Aurora",   colors: ["#062020", "#0A3A4A"] as [string, string], accent: "#22D3EE", unlockLevel: 3 },
  { id: "cosmic",   name: "Cosmic",   colors: ["#05050F", "#0A0820"] as [string, string], accent: "#818CF8", unlockLevel: 5 },
];

export const COMPANION_ACCESSORIES = [
  { id: "none",    name: "None",    emoji: "",   unlockLevel: 1 },
  { id: "halo",    name: "Halo",    emoji: "✨", unlockLevel: 3 },
  { id: "crown",   name: "Crown",   emoji: "👑", unlockLevel: 5 },
  { id: "sparkle", name: "Sparkle", emoji: "💫", unlockLevel: 4 },
];

export function getLevelForXP(xp: number): CompanionLevel {
  for (let i = COMPANION_LEVELS.length - 1; i >= 0; i--) {
    if (xp >= COMPANION_LEVELS[i].minXP) return COMPANION_LEVELS[i];
  }
  return COMPANION_LEVELS[0];
}

// ── Stored shape ──────────────────────────────────────────────────────────────

type StoredCompanion = {
  mode:              CompanionMode;
  xp:                number;
  companionName:     string;
  mood:              CompanionMood;
  currentBackground: string;
  currentAccessory:  string;
  totalActivities:   number;
  species:           CompanionSpecies | null;
  pronouns:          CompanionPronouns | null;
  // Hatch ceremony (Firestore only)
  hatched?:                boolean;
  pendingName?:            string | null;
  pendingPronouns?:        CompanionPronouns | null;
  hatchConfirmedBy?:       string[];
  // Color + personality ceremony
  companionColor?:         string | null;
  companionPersonality?:   CompanionPersonality | null;
  pendingColor?:           string | null;
  pendingPersonality?:     CompanionPersonality | null;
  colorConfirmedBy?:       string[];
  personalityConfirmedBy?: string[];
  welcomeConfirmedBy?:     string[];
  ceremonyPhase?:          CeremonyPhase;
  journeyStarted?:              boolean;
  hatchingShownTo?:             Record<string, boolean>;
  companionPreviewUnlocked?:    boolean;
  speciesConfirmedBy?:          string[];
  setupCompleted?:              boolean;
  // Change tracking (Firestore only)
  lastChangedBy?:     string | null;
  lastChangedByName?: string | null;
  lastChangeType?:    "rename" | "species" | "accessory" | "background" | null;
};

const DEFAULT_STATE: StoredCompanion = {
  mode:              null,
  xp:                0,
  companionName:     "Us",
  mood:              "happy",
  currentBackground: "meadow",
  currentAccessory:  "none",
  totalActivities:   0,
  species:           null,
  pronouns:          null,
  hatched:                false,
  pendingName:            null,
  pendingPronouns:        null,
  hatchConfirmedBy:       [],
  companionColor:         null,
  companionPersonality:   null,
  pendingColor:           null,
  pendingPersonality:     null,
  colorConfirmedBy:       [],
  personalityConfirmedBy: [],
  welcomeConfirmedBy:     [],
  ceremonyPhase:          null,
  journeyStarted:              false,
  hatchingShownTo:             {},
  companionPreviewUnlocked:    false,
  speciesConfirmedBy:          [],
  setupCompleted:              false,
};

const STORAGE_KEY = "usplus_companion_v1";

// ── Context type ──────────────────────────────────────────────────────────────

export type XPGain = { amount: number; source: XPSource; leveled: boolean; newLevel: number };

export type ExternalChange = { type: string; byName: string };

type CompanionContextType = {
  mode:                CompanionMode;
  setMode:             (m: CompanionMode) => void;
  xp:                  number;
  level:               number;
  levelInfo:           CompanionLevel;
  companionName:       string;
  setCompanionName:    (n: string) => void;
  mood:                CompanionMood;
  currentBackground:   string;
  setBackground:       (id: string) => void;
  currentAccessory:    string;
  setAccessory:        (id: string) => void;
  totalActivities:     number;
  addXP:               (source: XPSource) => XPGain;
  lastGain:            XPGain | null;
  clearLastGain:       () => void;
  species:             CompanionSpecies | null;
  setSpecies:          (s: CompanionSpecies) => void;
  pronouns:            CompanionPronouns | null;
  setPronouns:         (p: CompanionPronouns | null) => void;
  evolutionStage:      EvolutionStage;
  lastExternalChange:  ExternalChange | null;
  clearExternalChange: () => void;
  // Hatch ceremony
  hatched:                 boolean;
  pendingName:             string | null;
  pendingPronouns:         CompanionPronouns | null;
  hatchConfirmedBy:        string[];
  setPendingName:          (name: string) => void;
  setPendingPronouns:      (p: CompanionPronouns | null) => void;
  confirmHatchName:        () => void;
  // Color + personality ceremony
  companionColor:          string | null;
  companionPersonality:    CompanionPersonality | null;
  pendingColor:            string | null;
  pendingPersonality:      CompanionPersonality | null;
  colorConfirmedBy:        string[];
  personalityConfirmedBy:  string[];
  ceremonyPhase:           CeremonyPhase;
  startCeremony:           () => void;
  setPendingColor:         (hex: string) => void;
  setPendingPersonality:   (p: CompanionPersonality) => void;
  confirmNaming:           () => void;
  confirmColor:            () => void;
  confirmPersonality:      () => void;
  clearCeremonyPhase:      () => void;
  welcomeConfirmedBy:      string[];
  journeyStarted:          boolean;
  beginWelcome:            () => void;
  confirmWelcomeHome:      () => void;
  finishCelebration:       () => void;
  // Per-user hatching ceremony tracking
  hatchingShownTo:         Record<string, boolean>;
  shouldShowHatching:      boolean;
  markHatchingSeen:        () => void;
  // Beta preview
  previewUnlocked:         boolean;
  activateBetaPreview:     () => void;
  resetBetaPreview:        () => void;
  // Beta dev tools
  devSetXP:                (xp: number) => void;
  devResetCompanion:       () => void;
  // Setup tracking
  speciesConfirmedBy:      string[];
  confirmSpecies:          () => void;
  setupCompleted:          boolean;
  isLoaded:                boolean;
};

const Ctx = createContext<CompanionContextType>({
  mode:                null,
  setMode:             () => {},
  xp:                  0,
  level:               1,
  levelInfo:           COMPANION_LEVELS[0],
  companionName:       "Us",
  setCompanionName:    () => {},
  mood:                "happy",
  currentBackground:   "meadow",
  setBackground:       () => {},
  currentAccessory:    "none",
  setAccessory:        () => {},
  totalActivities:     0,
  addXP:               () => ({ amount: 0, source: "check-in", leveled: false, newLevel: 1 }),
  lastGain:            null,
  clearLastGain:       () => {},
  species:             null,
  setSpecies:          () => {},
  pronouns:            null,
  setPronouns:         () => {},
  evolutionStage:      "egg",
  lastExternalChange:  null,
  clearExternalChange: () => {},
  hatched:                false,
  pendingName:            null,
  pendingPronouns:        null,
  hatchConfirmedBy:       [],
  setPendingName:         () => {},
  setPendingPronouns:     () => {},
  confirmHatchName:       () => {},
  companionColor:         null,
  companionPersonality:   null,
  pendingColor:           null,
  pendingPersonality:     null,
  colorConfirmedBy:       [],
  personalityConfirmedBy: [],
  ceremonyPhase:          null,
  startCeremony:          () => {},
  setPendingColor:        () => {},
  setPendingPersonality:  () => {},
  confirmNaming:          () => {},
  confirmColor:           () => {},
  confirmPersonality:     () => {},
  clearCeremonyPhase:     () => {},
  welcomeConfirmedBy:     [],
  journeyStarted:         false,
  beginWelcome:           () => {},
  confirmWelcomeHome:     () => {},
  finishCelebration:      () => {},
  hatchingShownTo:        {},
  shouldShowHatching:     false,
  markHatchingSeen:       () => {},
  previewUnlocked:        false,
  activateBetaPreview:    () => {},
  resetBetaPreview:       () => {},
  devSetXP:               () => {},
  devResetCompanion:      () => {},
  speciesConfirmedBy:     [],
  confirmSpecies:         () => {},
  setupCompleted:         false,
  isLoaded:               false,
});

// ── Provider ──────────────────────────────────────────────────────────────────

const MOOD_FOR_SOURCE: Partial<Record<XPSource, CompanionMood>> = {
  "check-in":            "happy",
  "devotional-complete": "calm",
  "challenge-win":       "excited",
  "date-night":          "playful",
  "streak-milestone":    "excited",
  "workout-complete":    "happy",
  "workout-couple":      "excited",
  "connection-complete": "happy",
};

export function CompanionProvider({ children }: { children: React.ReactNode }) {
  const { user, coupleId, mode: coupleMode } = useUser();

  const [stored,             setStored]             = useState<StoredCompanion>(DEFAULT_STATE);
  const [loaded,             setLoaded]             = useState(false);
  const [lastGain,           setLastGain]           = useState<XPGain | null>(null);
  const [lastExternalChange, setLastExternalChange] = useState<ExternalChange | null>(null);

  const storedRef     = useRef(stored);
  const prevCoupleId  = useRef<string | null>(null);
  useEffect(() => { storedRef.current = stored; }, [stored]);

  const isPaired = coupleMode === "paired" && !!coupleId;

  // ── Solo path: AsyncStorage ────────────────────────────────────────────────
  useEffect(() => {
    if (isPaired) return;
    AsyncStorage.getItem(STORAGE_KEY).then(raw => {
      if (raw) {
        try { setStored({ ...DEFAULT_STATE, ...JSON.parse(raw) }); } catch {}
      }
      setLoaded(true);
    });
  }, [isPaired]);

  // ── Paired path: Firestore real-time listener ──────────────────────────────
  useEffect(() => {
    if (!isPaired || !coupleId) return;
    let unsub: Unsubscribe | undefined;

    const companionDocPath = `couples/${coupleId}`;
    console.log("[Companion] currentUserId:", user?.inviteCode ?? "none");
    console.log("[Companion] coupleId:", coupleId);
    console.log("[Companion] companionDocPath:", companionDocPath);

    unsub = onSnapshot(
      doc(db, "couples", coupleId),
      (snap) => {
        if (!snap.exists()) { setLoaded(true); return; }
        const comp = (snap.data().companion ?? {}) as Partial<StoredCompanion>;
        const next: StoredCompanion = { ...DEFAULT_STATE, ...comp };

        const snapUserId     = user?.inviteCode ?? null;
        const snapHatchingMap = (comp.hatchingShownTo ?? {}) as Record<string, boolean>;
        const snapShouldShow = !!(comp.hatched) && snapUserId !== null && !snapHatchingMap[snapUserId];
        console.log("[Companion] Snapshot received:", {
          companionName:              comp.companionName,
          hatched:                    comp.hatched,
          ceremonyPhase:              comp.ceremonyPhase,
          hatchingShownTo:            snapHatchingMap,
          currentUserId:              snapUserId,
          shouldShowHatchingCeremony: snapShouldShow,
        });

        setStored(next);

        // Detect partner-initiated changes (within 30s) → surface as notification
        const myId = user?.inviteCode ?? null;
        if (
          comp.lastChangedBy &&
          comp.lastChangedBy !== myId &&
          comp.lastChangeType
        ) {
          const changedAt = (snap.data().companionChangedAt as any)?.toMillis?.() ?? 0;
          if (Date.now() - changedAt < 30_000) {
            setLastExternalChange({
              type:   comp.lastChangeType,
              byName: comp.lastChangedByName ?? "Your partner",
            });
          }
        }
        setLoaded(true);
      },
      (err) => {
        console.error("[Companion] Firestore listener error:", err);
        setLoaded(true);
      },
    );
    return () => unsub?.();
  }, [isPaired, coupleId, user?.inviteCode]);

  // ── Migration: on first pairing, move local data → Firestore ──────────────
  useEffect(() => {
    if (!coupleId || prevCoupleId.current === coupleId) return;
    prevCoupleId.current = coupleId;

    AsyncStorage.getItem(STORAGE_KEY).then(raw => {
      if (!raw) return;
      try {
        const local = { ...DEFAULT_STATE, ...JSON.parse(raw) } as StoredCompanion;
        if (local.mode === null && local.xp === 0) return;
        // Only migrate if Firestore has no companion data yet
        getDoc(doc(db, "couples", coupleId)).then(snap => {
          const existing = (snap.data()?.companion ?? {}) as Partial<StoredCompanion>;
          if (!existing.mode && !existing.xp) {
            setDoc(doc(db, "couples", coupleId), { companion: local }, { merge: true })
              .then(() => AsyncStorage.removeItem(STORAGE_KEY))
              .catch(() => {});
          }
        }).catch(() => {});
      } catch {}
    });
  }, [coupleId]);

  // ── Save helper ────────────────────────────────────────────────────────────
  const save = useCallback((
    next: StoredCompanion,
    changeType?: "rename" | "species" | "accessory" | "background",
  ) => {
    setStored(next);

    if (!isPaired || !coupleId) {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return;
    }

    // Build dot-notation update to avoid stomping other couple fields
    const payload: Record<string, unknown> = {
      "companion.mode":              next.mode,
      "companion.companionName":     next.companionName,
      "companion.mood":              next.mood,
      "companion.currentBackground": next.currentBackground,
      "companion.currentAccessory":  next.currentAccessory,
      "companion.totalActivities":   next.totalActivities,
      "companion.species":           next.species,
      "companion.pronouns":          next.pronouns,
    };

    if (changeType) {
      payload["companion.lastChangedBy"]     = user?.inviteCode ?? null;
      payload["companion.lastChangedByName"] = user?.name ?? null;
      payload["companion.lastChangeType"]    = changeType;
      payload["companionChangedAt"]          = serverTimestamp();
    }

    updateDoc(doc(db, "couples", coupleId), payload as any).catch(async (err) => {
      if (err?.code === "not-found") {
        await setDoc(doc(db, "couples", coupleId), { companion: next }, { merge: true }).catch(() => {});
      }
    });
  }, [isPaired, coupleId, user?.inviteCode, user?.name]);

  // ── Callbacks ──────────────────────────────────────────────────────────────

  const setMode = useCallback((m: CompanionMode) => {
    save({ ...storedRef.current, mode: m });
  }, [save]);

  const setCompanionName = useCallback((n: string) => {
    save({ ...storedRef.current, companionName: n.trim() || "Us" }, "rename");
  }, [save]);

  const setBackground = useCallback((id: string) => {
    save({ ...storedRef.current, currentBackground: id }, "background");
  }, [save]);

  const setAccessory = useCallback((id: string) => {
    save({ ...storedRef.current, currentAccessory: id }, "accessory");
  }, [save]);

  const setSpecies = useCallback((s: CompanionSpecies) => {
    save({ ...storedRef.current, species: s }, "species");
  }, [save]);

  const setPronouns = useCallback((p: CompanionPronouns | null) => {
    save({ ...storedRef.current, pronouns: p });
  }, [save]);

  // ── addXP: atomic Firestore increment for paired; local save for solo ──────
  const addXP = useCallback((source: XPSource): XPGain => {
    const curr = storedRef.current;
    if (curr.mode !== "companion") {
      return { amount: 0, source, leveled: false, newLevel: getLevelForXP(curr.xp).level };
    }

    const amount   = XP_VALUES[source];
    const oldXP    = curr.xp;
    const newXP    = oldXP + amount;
    const oldLevel = getLevelForXP(oldXP).level;
    const newLevel = getLevelForXP(newXP).level;
    const leveled  = newLevel > oldLevel;
    const mood     = MOOD_FOR_SOURCE[source] ?? curr.mood;

    if (isPaired && coupleId) {
      // Optimistic local update
      setStored(prev => ({ ...prev, xp: prev.xp + amount, totalActivities: prev.totalActivities + 1, mood }));
      // Atomic increment in Firestore — both partners' actions accumulate safely
      updateDoc(doc(db, "couples", coupleId), {
        "companion.xp":              increment(amount),
        "companion.totalActivities": increment(1),
        "companion.mood":            mood,
      }).catch((err) => {
        if (err?.code === "not-found") {
          setDoc(doc(db, "couples", coupleId), {
            companion: { ...storedRef.current, xp: amount, totalActivities: 1, mood },
          }, { merge: true }).catch(() => {});
        }
      });
    } else {
      save({ ...curr, xp: newXP, mood, totalActivities: curr.totalActivities + 1 });
    }

    const gain: XPGain = { amount, source, leveled, newLevel };
    setLastGain(gain);
    return gain;
  }, [isPaired, coupleId, save]);

  const clearLastGain       = useCallback(() => setLastGain(null), []);
  const clearExternalChange = useCallback(() => setLastExternalChange(null), []);

  // ── Hatch ceremony callbacks ───────────────────────────────────────────────

  const pendingNameDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setPendingName = useCallback((name: string) => {
    setStored(prev => ({ ...prev, pendingName: name }));
    if (!isPaired || !coupleId) return;
    if (pendingNameDebounce.current) clearTimeout(pendingNameDebounce.current);
    pendingNameDebounce.current = setTimeout(() => {
      updateDoc(doc(db, "couples", coupleId), { "companion.pendingName": name } as any).catch(() => {});
    }, 300);
  }, [isPaired, coupleId]);

  const setPendingPronouns = useCallback((p: CompanionPronouns | null) => {
    setStored(prev => ({ ...prev, pendingPronouns: p }));
    if (!isPaired || !coupleId) return;
    updateDoc(doc(db, "couples", coupleId), { "companion.pendingPronouns": p } as any).catch(() => {});
  }, [isPaired, coupleId]);

  const confirmHatchName = useCallback(() => {
    if (!isPaired || !coupleId || !user?.inviteCode) return;
    const curr = storedRef.current;
    updateDoc(doc(db, "couples", coupleId), {
      "companion.hatchConfirmedBy": arrayUnion(user.inviteCode),
      "companion.pendingName":      curr.pendingName ?? "Us",
      "companion.pendingPronouns":  curr.pendingPronouns ?? null,
    } as any).then(async () => {
      // After adding our confirmation, check if both have now confirmed
      const snap = await getDoc(doc(db, "couples", coupleId));
      if (!snap.exists()) return;
      const comp = (snap.data().companion ?? {}) as StoredCompanion;
      const confirmed = comp.hatchConfirmedBy ?? [];
      if (confirmed.length >= 2 && !comp.hatched) {
        // Both confirmed — trigger hatch
        updateDoc(doc(db, "couples", coupleId), {
          "companion.hatched":           true,
          "companion.companionName":     comp.pendingName ?? "Us",
          "companion.pronouns":          comp.pendingPronouns ?? null,
          "companion.hatchConfirmedBy":  [],
          "companion.pendingName":       null,
          "companion.pendingPronouns":   null,
        } as any).catch(() => {});
      }
    }).catch(() => {});
  }, [isPaired, coupleId, user?.inviteCode]);

  // ── Species confirmation (shared companion setup) ──────────────────────────

  const confirmSpecies = useCallback(() => {
    if (!isPaired || !coupleId || !user?.inviteCode) return;
    const curr = storedRef.current;
    if (!curr.species) return;
    const myId = user.inviteCode;
    console.log("[Companion] confirmSpecies — userId:", myId, "species:", curr.species);
    updateDoc(doc(db, "couples", coupleId), {
      "companion.speciesConfirmedBy": arrayUnion(myId),
      "companion.species":            curr.species,
    } as any).then(async () => {
      const snap = await getDoc(doc(db, "couples", coupleId));
      if (!snap.exists()) return;
      const comp = (snap.data().companion ?? {}) as StoredCompanion;
      const confirmed = comp.speciesConfirmedBy ?? [];
      if (confirmed.length >= 2) {
        console.log("[Companion] confirmSpecies — both confirmed, starting ceremony (coloring)");
        updateDoc(doc(db, "couples", coupleId), {
          "companion.ceremonyPhase":      "coloring",
          "companion.speciesConfirmedBy": [],
          "companion.setupCompleted":     true,
        } as any).catch(() => {});
      }
    }).catch(() => {});
  }, [isPaired, coupleId, user?.inviteCode]);

  // ── New ceremony callbacks ─────────────────────────────────────────────────

  const startCeremony = useCallback(() => {
    if (!isPaired || !coupleId) return;
    const curr = storedRef.current;
    if (curr.hatched || curr.ceremonyPhase) return;
    console.log("[Companion] startCeremony — starting at coloring phase");
    updateDoc(doc(db, "couples", coupleId), {
      "companion.ceremonyPhase": "coloring",
    } as any).catch(() => {});
  }, [isPaired, coupleId]);

  const pendingColorDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setPendingColor = useCallback((hex: string) => {
    setStored(prev => ({ ...prev, pendingColor: hex }));
    if (!isPaired || !coupleId) return;
    if (pendingColorDebounce.current) clearTimeout(pendingColorDebounce.current);
    pendingColorDebounce.current = setTimeout(() => {
      updateDoc(doc(db, "couples", coupleId), { "companion.pendingColor": hex } as any).catch(() => {});
    }, 150);
  }, [isPaired, coupleId]);

  const setPendingPersonality = useCallback((p: CompanionPersonality) => {
    setStored(prev => ({ ...prev, pendingPersonality: p }));
    if (!isPaired || !coupleId) return;
    updateDoc(doc(db, "couples", coupleId), { "companion.pendingPersonality": p } as any).catch(() => {});
  }, [isPaired, coupleId]);

  const confirmNaming = useCallback(() => {
    if (!isPaired || !coupleId || !user?.inviteCode) return;
    const curr = storedRef.current;
    console.log("[Companion] confirmNaming — userId:", user.inviteCode, "pendingName:", curr.pendingName);
    updateDoc(doc(db, "couples", coupleId), {
      "companion.hatchConfirmedBy": arrayUnion(user.inviteCode),
      "companion.pendingName":      curr.pendingName ?? "Us",
      "companion.pendingPronouns":  curr.pendingPronouns ?? null,
    } as any).then(async () => {
      const snap = await getDoc(doc(db, "couples", coupleId));
      if (!snap.exists()) return;
      const comp = (snap.data().companion ?? {}) as StoredCompanion;
      if ((comp.hatchConfirmedBy ?? []).length >= 2 && !comp.hatched) {
        // Both named → finalize and hatch
        console.log("[Companion] confirmNaming — both confirmed, hatching!");
        updateDoc(doc(db, "couples", coupleId), {
          "companion.hatched":              true,
          "companion.ceremonyPhase":        "hatching",
          "companion.companionName":        comp.pendingName ?? "Us",
          "companion.pronouns":             comp.pendingPronouns ?? null,
          "companion.companionColor":       comp.pendingColor ?? null,
          "companion.companionPersonality": comp.pendingPersonality ?? "playful",
          "companion.hatchConfirmedBy":     [],
          "companion.pendingName":          null,
          "companion.pendingPronouns":      null,
          "companion.pendingColor":         null,
          "companion.pendingPersonality":   null,
        } as any).catch(() => {});
      }
    }).catch(() => {});
  }, [isPaired, coupleId, user?.inviteCode]);

  const confirmColor = useCallback(() => {
    if (!isPaired || !coupleId || !user?.inviteCode) return;
    const curr = storedRef.current;
    console.log("[Companion] confirmColor — userId:", user.inviteCode, "pendingColor:", curr.pendingColor);
    updateDoc(doc(db, "couples", coupleId), {
      "companion.colorConfirmedBy": arrayUnion(user.inviteCode),
      "companion.pendingColor":     curr.pendingColor ?? null,
    } as any).then(async () => {
      const snap = await getDoc(doc(db, "couples", coupleId));
      if (!snap.exists()) return;
      const comp = (snap.data().companion ?? {}) as StoredCompanion;
      if ((comp.colorConfirmedBy ?? []).length >= 2) {
        console.log("[Companion] confirmColor — both confirmed, moving to personality");
        updateDoc(doc(db, "couples", coupleId), {
          "companion.ceremonyPhase":    "personality",
          "companion.colorConfirmedBy": [],
        } as any).catch(() => {});
      }
    }).catch(() => {});
  }, [isPaired, coupleId, user?.inviteCode]);

  const confirmPersonality = useCallback(() => {
    if (!isPaired || !coupleId || !user?.inviteCode) return;
    const curr = storedRef.current;
    console.log("[Companion] confirmPersonality — userId:", user.inviteCode, "pendingPersonality:", curr.pendingPersonality);
    updateDoc(doc(db, "couples", coupleId), {
      "companion.personalityConfirmedBy": arrayUnion(user.inviteCode),
      "companion.pendingPersonality":     curr.pendingPersonality ?? "playful",
    } as any).then(async () => {
      const snap = await getDoc(doc(db, "couples", coupleId));
      if (!snap.exists()) return;
      const comp = (snap.data().companion ?? {}) as StoredCompanion;
      if ((comp.personalityConfirmedBy ?? []).length >= 2) {
        // Both confirmed personality → move to naming
        console.log("[Companion] confirmPersonality — both confirmed, moving to naming");
        updateDoc(doc(db, "couples", coupleId), {
          "companion.ceremonyPhase":          "naming",
          "companion.personalityConfirmedBy": [],
        } as any).catch(() => {});
      }
    }).catch(() => {});
  }, [isPaired, coupleId, user?.inviteCode]);

  const clearCeremonyPhase = useCallback(() => {
    if (!isPaired || !coupleId) return;
    updateDoc(doc(db, "couples", coupleId), {
      "companion.ceremonyPhase": null,
    } as any).catch(() => {});
  }, [isPaired, coupleId]);

  const beginWelcome = useCallback(() => {
    if (!isPaired || !coupleId) return;
    updateDoc(doc(db, "couples", coupleId), {
      "companion.ceremonyPhase": "welcome",
    } as any).catch(() => {});
  }, [isPaired, coupleId]);

  const confirmWelcomeHome = useCallback(() => {
    if (!isPaired || !coupleId || !user?.inviteCode) return;
    updateDoc(doc(db, "couples", coupleId), {
      "companion.welcomeConfirmedBy": arrayUnion(user.inviteCode),
    } as any).then(async () => {
      const snap = await getDoc(doc(db, "couples", coupleId)).catch(() => null);
      if (!snap?.exists()) return;
      const comp = (snap.data().companion ?? {}) as StoredCompanion;
      if ((comp.welcomeConfirmedBy ?? []).length >= 2 && !comp.journeyStarted) {
        const now     = new Date();
        const dateStr = now.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
        const cName   = comp.companionName || "your companion";
        updateDoc(doc(db, "couples", coupleId), {
          "companion.ceremonyPhase":      "celebration",
          "companion.welcomeConfirmedBy": [],
          "companion.journeyStarted":     true,
          "companion.xp":                 increment(10),
          "milestones.journeyBegins": {
            emoji:     "❤️",
            title:     "Our Journey Begins",
            desc:      `${cName} hatched and officially joined your relationship.`,
            unlockedAt: serverTimestamp(),
          },
          "timeline.journeyBegins": {
            emoji:  "❤️",
            date:   dateStr,
            title:  "Our Journey Began",
            desc:   `${cName} hatched and officially joined your family.`,
            ts:     Date.now(),
            order:  0,
          },
        } as any).catch(() => {});
      }
    }).catch(() => {});
  }, [isPaired, coupleId, user?.inviteCode]);

  const finishCelebration = useCallback(() => {
    if (!user?.inviteCode) return;
    const myId    = user.inviteCode;
    const now     = new Date();
    const dateStr = now.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    const cName   = storedRef.current.companionName || "your companion";
    console.log("[Companion] finishCelebration — userId:", myId, "paired:", isPaired);
    if (isPaired && coupleId) {
      updateDoc(doc(db, "couples", coupleId), {
        "companion.ceremonyPhase":                    null,
        "companion.journeyStarted":                   true,
        [`companion.hatchingShownTo.${myId}`]:        true,
        "companion.xp":                               increment(10),
        "milestones.journeyBegins": {
          emoji: "❤️", title: "Our Journey Begins",
          desc: `${cName} hatched and officially joined your relationship.`,
          unlockedAt: serverTimestamp(),
        },
        "timeline.journeyBegins": {
          emoji: "❤️", date: dateStr,
          title: "Our Journey Began",
          desc: `${cName} hatched and officially joined your family.`,
          ts: Date.now(), order: 0,
        },
      } as any).catch(() => {});
    } else {
      save({
        ...storedRef.current,
        ceremonyPhase:  null,
        journeyStarted: true,
        hatchingShownTo: { ...(storedRef.current.hatchingShownTo ?? {}), [myId]: true },
      });
    }
  }, [isPaired, coupleId, user?.inviteCode, save]);

  // Mark that this user has seen the hatching ceremony (called independently on each device)
  const markHatchingSeen = useCallback(() => {
    if (!user?.inviteCode) return;
    const myId = user.inviteCode;
    console.log("[Companion] markHatchingSeen — userId:", myId);
    console.log("[Companion] coupleId:", coupleId ?? "solo");
    console.log("[Companion] companionDocPath:", coupleId ? `couples/${coupleId}` : "AsyncStorage");
    if (isPaired && coupleId) {
      updateDoc(doc(db, "couples", coupleId), {
        [`companion.hatchingShownTo.${myId}`]: true,
      } as any).catch(() => {});
    } else {
      save({ ...storedRef.current, hatchingShownTo: { ...storedRef.current.hatchingShownTo, [myId]: true } });
    }
  }, [isPaired, coupleId, user?.inviteCode, save]);

  const activateBetaPreview = useCallback(() => {
    if (isPaired && coupleId) {
      updateDoc(doc(db, "couples", coupleId), {
        "companion.companionPreviewUnlocked": true,
      } as any).catch(() => {});
    } else {
      save({ ...storedRef.current, companionPreviewUnlocked: true });
    }
  }, [isPaired, coupleId, save]);

  const resetBetaPreview = useCallback(() => {
    if (isPaired && coupleId) {
      updateDoc(doc(db, "couples", coupleId), {
        "companion.companionPreviewUnlocked": false,
      } as any).catch(() => {});
    } else {
      save({ ...storedRef.current, companionPreviewUnlocked: false });
    }
  }, [isPaired, coupleId, save]);

  const devSetXP = useCallback((xp: number) => {
    console.log("[BetaTools] devSetXP:", xp);
    if (isPaired && coupleId) {
      updateDoc(doc(db, "couples", coupleId), { "companion.xp": xp } as any).catch(() => {});
    } else {
      save({ ...storedRef.current, xp });
    }
  }, [isPaired, coupleId, save]);

  const devResetCompanion = useCallback(() => {
    console.log("[BetaTools] devResetCompanion");
    const reset: Partial<StoredCompanion> = {
      xp: 0, hatched: false, ceremonyPhase: null, journeyStarted: false,
      species: null, companionColor: null, companionPersonality: null,
      companionName: "Us", companionPreviewUnlocked: false,
      speciesConfirmedBy: [], setupCompleted: false,
      hatchConfirmedBy: [], colorConfirmedBy: [], personalityConfirmedBy: [],
      pendingName: null, pendingPronouns: null, pendingColor: null, pendingPersonality: null,
    };
    if (isPaired && coupleId) {
      const firestoreReset: Record<string, any> = {};
      for (const [k, v] of Object.entries(reset)) firestoreReset[`companion.${k}`] = v;
      updateDoc(doc(db, "couples", coupleId), firestoreReset as any).catch(() => {});
    } else {
      save({ ...storedRef.current, ...reset });
    }
  }, [isPaired, coupleId, save]);

  const levelInfo    = getLevelForXP(stored.xp);
  const isHatched    = stored.hatched ?? false;
  const myId         = user?.inviteCode ?? null;
  const hatchingMap  = stored.hatchingShownTo ?? {};
  // Ceremony shows when companion is hatched AND this user hasn't seen it yet
  const shouldShowHatching = isHatched && myId !== null && !hatchingMap[myId];

  return (
    <Ctx.Provider value={{
      mode:                stored.mode,
      setMode,
      xp:                  stored.xp,
      level:               levelInfo.level,
      levelInfo,
      companionName:       stored.companionName,
      setCompanionName,
      mood:                stored.mood,
      currentBackground:   stored.currentBackground,
      setBackground,
      currentAccessory:    stored.currentAccessory,
      setAccessory,
      totalActivities:     stored.totalActivities,
      addXP,
      lastGain,
      clearLastGain,
      species:             stored.species,
      setSpecies,
      pronouns:            stored.pronouns,
      setPronouns,
      evolutionStage:      isHatched ? getEvolutionStageAfterHatch(levelInfo.level) : "egg",
      lastExternalChange,
      clearExternalChange,
      hatched:                isHatched,
      pendingName:            stored.pendingName ?? null,
      pendingPronouns:        stored.pendingPronouns ?? null,
      hatchConfirmedBy:       stored.hatchConfirmedBy ?? [],
      setPendingName,
      setPendingPronouns,
      confirmHatchName,
      // Color + personality ceremony
      companionColor:         stored.companionColor ?? null,
      companionPersonality:   stored.companionPersonality ?? null,
      pendingColor:           stored.pendingColor ?? null,
      pendingPersonality:     stored.pendingPersonality ?? null,
      colorConfirmedBy:       stored.colorConfirmedBy ?? [],
      personalityConfirmedBy: stored.personalityConfirmedBy ?? [],
      ceremonyPhase:          stored.ceremonyPhase ?? null,
      startCeremony,
      setPendingColor,
      setPendingPersonality,
      confirmNaming,
      confirmColor,
      confirmPersonality,
      clearCeremonyPhase,
      welcomeConfirmedBy:     stored.welcomeConfirmedBy ?? [],
      journeyStarted:         stored.journeyStarted ?? false,
      beginWelcome,
      confirmWelcomeHome,
      finishCelebration,
      hatchingShownTo:        hatchingMap,
      shouldShowHatching,
      markHatchingSeen,
      previewUnlocked:        stored.companionPreviewUnlocked ?? false,
      activateBetaPreview,
      resetBetaPreview,
      devSetXP,
      devResetCompanion,
      speciesConfirmedBy:     stored.speciesConfirmedBy ?? [],
      confirmSpecies,
      setupCompleted:         stored.setupCompleted ?? false,
      isLoaded:               loaded,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useCompanion() { return useContext(Ctx); }
