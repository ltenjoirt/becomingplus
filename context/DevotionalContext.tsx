import React, {
  createContext, useCallback, useContext, useEffect, useRef, useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  doc, getDoc, setDoc, updateDoc, onSnapshot, type Unsubscribe,
} from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { askClaude } from "../lib/anthropicClient";
import { useUser } from "./UserContext";

// ── Types ─────────────────────────────────────────────────────────────────────

export type DevotionalLength = "2min" | "5min" | "10min";
export type BibleTranslation = "NIV" | "ESV" | "KJV" | "NLT";

export type SectionKey = "verse" | "reflection" | "prayer" | "conversation" | "challenge" | "closing_prayer";

export type DevotionalProgress = Record<SectionKey, boolean>;

export type DevotionalContent = {
  reference:           string;
  verse:               string;
  reflectionParagraphs:string[];
  prayer:              string;
  conversationPrompt:  string;
  challenge:           string;
  closingPrayer?:      string;
  additionalScripture?:string;
  personalReflection?: string;
  theme?:              string;
};

export type DailyDevotional = {
  date:        string;
  accountId:    string;
  content:     DevotionalContent;
  p1Progress:  DevotionalProgress;
  p2Progress:  DevotionalProgress;
  p1Response:  string;
  p2Response:  string;
  generatedAt: string;
  length:      DevotionalLength;
};

type DevotionalContextType = {
  devotional:          DailyDevotional | null;
  loading:             boolean;
  generating:          boolean;
  myPlayer:            "p1" | "p2";
  myProgress:          DevotionalProgress;
  partnerProgress:     DevotionalProgress;
  myResponse:          string;
  partnerResponse:     string;
  length:              DevotionalLength;
  setLength:           (l: DevotionalLength) => void;
  translation:         BibleTranslation;
  setTranslation:      (t: BibleTranslation) => void;
  translationChosen:   boolean;
  markSection:         (s: SectionKey) => Promise<void>;
  submitResponse:      (text: string) => Promise<void>;
  regenerate:          () => Promise<void>;
  bothComplete:        boolean;
  myComplete:          boolean;
};

// ── Constants ─────────────────────────────────────────────────────────────────

const EMPTY_PROGRESS: DevotionalProgress = {
  verse: false, reflection: false, prayer: false, conversation: false, challenge: false, closing_prayer: false,
};

const LENGTH_KEY      = "usplus_devotional_length_v1";
const TRANSLATION_KEY = "usplus_devotional_translation_v1";
const DAILY_PROMPTS = [
  "thanksgiving and gratitude",
  "trust and faith",
  "love and patience",
  "forgiveness and grace",
  "strength through hardship",
  "God's faithfulness",
  "unity in marriage",
  "growing together spiritually",
];

function todayStr() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

function getCoupleId(a: string, b: string) {
  return [a, b].sort().join("_");
}

function getPromptForLength(length: DevotionalLength, theme: string, translation: BibleTranslation): string {
  const translationNote = ` Quote the verse from the ${translation} translation of the Bible.`;
  if (length === "2min") {
    return `Generate a brief 2-minute Christian couples devotional about ${theme}.${translationNote} Return ONLY valid JSON:
{"reference":"Book Chapter:Verse","verse":"Full verse text","reflectionParagraphs":["One concise reflection sentence."],"prayer":"Lord, [one-sentence prayer]. Amen.","conversationPrompt":"One quick question to discuss together?","challenge":"One small practical action for today.","theme":"${theme}"}`;
  }
  if (length === "10min") {
    return `Generate a rich 10-minute Christian couples devotional about ${theme}.${translationNote} Return ONLY valid JSON:
{"reference":"Book Chapter:Verse","verse":"Full verse text","reflectionParagraphs":["Deep paragraph 1.","Deep paragraph 2.","Deep paragraph 3."],"prayer":"Lord, [3-sentence guided prayer]. Amen.","conversationPrompt":"A meaningful discussion question for couples about ${theme}?","challenge":"A practical relationship challenge connected to today's theme.","closingPrayer":"Heavenly Father,\\n\\nThank You for speaking to us through Your Word today. [2-3 sentences referencing the specific theme of ${theme}, helping the couple apply what they learned, encouraging their marriage]. May this not end here but continue shaping how we speak to and serve each other today.\\n\\nIn Jesus' name,\\nAmen.","additionalScripture":"Supporting verse text (Reference).","personalReflection":"One personal question for each person to journal about.","theme":"${theme}"}`;
  }
  return `Generate a 5-minute Christian couples devotional about ${theme}.${translationNote} Return ONLY valid JSON:
{"reference":"Book Chapter:Verse","verse":"Full verse text","reflectionParagraphs":["Reflection paragraph 1.","Reflection paragraph 2."],"prayer":"Lord, [2-sentence prayer for couples]. Amen.","conversationPrompt":"A meaningful discussion question about ${theme}?","challenge":"One practical relationship challenge for today.","closingPrayer":"Heavenly Father,\\n\\nThank You for speaking to us through Your Word today. [2-3 sentences specifically about ${theme}, encouraging the couple to carry this lesson into their day, strengthening their marriage and reflecting God's love]. May what we learned together not end here.\\n\\nIn Jesus' name,\\nAmen.","theme":"${theme}"}`;
}

// ── Context ───────────────────────────────────────────────────────────────────

const Ctx = createContext<DevotionalContextType>({
  devotional:      null,
  loading:         true,
  generating:      false,
  myPlayer:        "p1",
  myProgress:      { ...EMPTY_PROGRESS },
  partnerProgress: { ...EMPTY_PROGRESS },
  myResponse:      "",
  partnerResponse: "",
  length:          "5min",
  setLength:       () => {},
  translation:     "NIV",
  setTranslation:  () => {},
  translationChosen: false,
  markSection:     async () => {},
  submitResponse:  async () => {},
  regenerate:      async () => {},
  bothComplete:    false,
  myComplete:      false,
});

export function DevotionalProvider({ children }: { children: React.ReactNode }) {
  const { user, partner } = useUser();

  const [devotional,  setDevotional]  = useState<DailyDevotional | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [generating,  setGenerating]  = useState(false);
  const [length,      setLengthState] = useState<DevotionalLength>("5min");
  const [translation, setTranslationState] = useState<BibleTranslation>("NIV");
  const [translationChosen, setTranslationChosen] = useState(false);
  const unsubRef = useRef<Unsubscribe | null>(null);

  const accountId = user && partner
    ? getCoupleId(user.accountId, partner.accountId)
    : user?.accountId ?? null;

  const myPlayer: "p1" | "p2" = user && partner
    ? (user.accountId <= partner.accountId ? "p1" : "p2")
    : "p1";

  // Load length + translation preferences
  useEffect(() => {
    AsyncStorage.getItem(LENGTH_KEY).then(v => {
      if (v === "2min" || v === "5min" || v === "10min") setLengthState(v);
    });
    AsyncStorage.getItem(TRANSLATION_KEY).then(v => {
      if (v === "NIV" || v === "ESV" || v === "KJV" || v === "NLT") {
        setTranslationState(v);
        setTranslationChosen(true);
      }
    });
  }, []);

  const setLength = useCallback((l: DevotionalLength) => {
    setLengthState(l);
    AsyncStorage.setItem(LENGTH_KEY, l).catch(() => {});
  }, []);

  const setTranslation = useCallback((t: BibleTranslation) => {
    setTranslationState(t);
    setTranslationChosen(true);
    AsyncStorage.setItem(TRANSLATION_KEY, t).catch(() => {});
  }, []);

  // Generate and store the devotional for today
  const generate = useCallback(async (cId: string, len: DevotionalLength, trans: BibleTranslation): Promise<DailyDevotional | null> => {
    setGenerating(true);
    try {
      const today = todayStr();
      const dayOfYear = Math.floor((new Date().getTime() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
      const theme = DAILY_PROMPTS[dayOfYear % DAILY_PROMPTS.length];
      const prompt = getPromptForLength(len, theme, trans);

      const raw = await askClaude({
        prompt: prompt,
        model: "claude-haiku-4-5-20251001",
        maxTokens: 1000,
      });
      const cleaned = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      const content: DevotionalContent = JSON.parse(cleaned);

      const daily: DailyDevotional = {
        date:        today,
        accountId:    cId,
        content,
        p1Progress:  { ...EMPTY_PROGRESS },
        p2Progress:  { ...EMPTY_PROGRESS },
        p1Response:  "",
        p2Response:  "",
        generatedAt: new Date().toISOString(),
        length:      len,
      };

      await setDoc(doc(db, "devotionals", `${cId}_${today}`), daily);
      return daily;
    } catch {
      return null;
    } finally {
      setGenerating(false);
    }
  }, []);

  // Load today's devotional or generate if missing, then subscribe
  useEffect(() => {
    unsubRef.current?.();
    if (!accountId) { setLoading(false); return; }

    const today  = todayStr();
    const docRef = doc(db, "devotionals", `${accountId}_${today}`);

    setLoading(true);

    // `cancelled` guards the async window: if accountId changes or the provider
    // unmounts during an await, we must NOT assign a live listener afterwards
    // (it would leak past the cleanup, which already ran with a null ref) or
    // setState on an unmounted tree.
    let cancelled = false;
    (async () => {
      const snap = await getDoc(docRef).catch(() => null);
      if (cancelled) return;
      if (!snap?.exists()) {
        const generated = await generate(accountId, length, translation);
        if (cancelled) return;
        if (generated) setDevotional(generated);
        setLoading(false);
      } else {
        const data = snap.data() as DailyDevotional;
        setDevotional(data);
        // Sync to the length the devotional was generated with (partner may have different preference)
        if (data.length) setLengthState(data.length);
        setLoading(false);
      }

      // Real-time listener for partner updates
      if (cancelled) return;
      try {
        const unsub = onSnapshot(docRef, snap2 => {
          if (snap2.exists()) setDevotional(snap2.data() as DailyDevotional);
        });
        if (cancelled) { unsub(); return; }  // torn down during attach → close immediately
        unsubRef.current = unsub;
      } catch {}
    })();

    return () => { cancelled = true; unsubRef.current?.(); };
  }, [accountId]);

  const markSection = useCallback(async (section: SectionKey) => {
    if (!accountId || !devotional) return;
    const today  = todayStr();
    const docRef = doc(db, "devotionals", `${accountId}_${today}`);
    const key    = `${myPlayer}Progress.${section}`;
    await updateDoc(docRef, { [key]: true }).catch(() => {});
  }, [accountId, devotional, myPlayer]);

  const submitResponse = useCallback(async (text: string) => {
    if (!accountId || !devotional) return;
    const today  = todayStr();
    const docRef = doc(db, "devotionals", `${accountId}_${today}`);
    const key    = `${myPlayer}Response`;
    await updateDoc(docRef, { [key]: text, [`${myPlayer}Progress.conversation`]: true }).catch(() => {});
  }, [accountId, devotional, myPlayer]);

  const regenerate = useCallback(async () => {
    if (!accountId) return;
    // Only regenerate if no doc exists today (same-day regeneration protection)
    const today  = todayStr();
    const docRef = doc(db, "devotionals", `${accountId}_${today}`);
    const snap   = await getDoc(docRef).catch(() => null);
    if (snap?.exists()) return;
    await generate(accountId, length, translation);
  }, [accountId, length, translation, generate]);

  const myProgress      = devotional ? devotional[`${myPlayer}Progress`]      : { ...EMPTY_PROGRESS };
  const partnerPlayer   = myPlayer === "p1" ? "p2" : "p1";
  const partnerProgress = devotional ? devotional[`${partnerPlayer}Progress`] : { ...EMPTY_PROGRESS };
  const myResponse      = devotional ? devotional[`${myPlayer}Response`]      : "";
  const partnerResponse = devotional ? devotional[`${partnerPlayer}Response`] : "";

  const SECTIONS: SectionKey[] = length === "2min"
    ? ["verse", "reflection", "prayer", "conversation"]
    : ["verse", "reflection", "prayer", "conversation", "challenge", "closing_prayer"];

  const isPaired = !!(user && partner);
  const bothComplete = devotional !== null && (
    isPaired
      ? SECTIONS.every(s => myProgress[s] && partnerProgress[s])
      : SECTIONS.every(s => myProgress[s])
  );
  // My side fully done for the current length (length-aware). Lets the Home
  // priority card show a partner-aware "waiting on partner" state before both
  // finish — same source of truth, no extra Firestore reads.
  const myComplete = devotional !== null && SECTIONS.every(s => myProgress[s]);

  return (
    <Ctx.Provider value={{
      devotional, loading, generating, myPlayer,
      myProgress, partnerProgress, myResponse, partnerResponse,
      length, setLength, translation, setTranslation, translationChosen,
      markSection, submitResponse, regenerate, bothComplete, myComplete,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useDevotional() {
  return useContext(Ctx);
}
