import React, {
  createContext, useCallback, useContext, useEffect, useRef, useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  doc, setDoc, updateDoc, onSnapshot, getDoc, collection, query, where,
  orderBy, limit, getDocs, arrayUnion, type Unsubscribe,
} from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { sendConnectionPush } from "../lib/pairingService";
import { useUser } from "./UserContext";

// ── Types ─────────────────────────────────────────────────────────────────────

export type ConnectionCategory =
  | "appreciation" | "communication" | "growth"
  | "faith" | "reflection" | "fun" | "dreams";

export type ConnectionQuestion = {
  id:       string;
  category: ConnectionCategory;
  text:     string;
};

export type ConnectionEntry = {
  coupleId:     string;
  date:         string;
  questionId:   string;
  questionText: string;
  category:     ConnectionCategory;
  answers:      Record<string, string>;       // userId → answer
  submittedAt:  Record<string, string>;       // userId → ISO timestamp
  reactions:    Record<string, string>;       // userId → emoji
  createdAt:    string;
};

export type ConnectionStatus =
  | "idle"        // neither submitted
  | "my-done"     // I submitted, waiting for partner
  | "revealed"    // both submitted
  | "rest";       // non-paired users — feature not applicable

export type ConnectionHistoryEntry = {
  date:         string;
  questionText: string;
  category:     ConnectionCategory;
  myAnswer:     string;
  partnerAnswer:string;
  myReaction:   string | null;
};

export type ConnectionContextType = {
  todayQuestion:    ConnectionQuestion | null;
  myAnswer:         string | null;
  partnerAnswer:    string | null;   // only populated when revealed
  mySubmitted:      boolean;
  partnerSubmitted: boolean;
  revealed:         boolean;
  myReaction:       string | null;
  partnerReaction:  string | null;
  status:           ConnectionStatus;
  draft:            string;
  setDraft:         (s: string) => void;
  submitAnswer:     () => Promise<void>;
  setReaction:      (emoji: string) => Promise<void>;
  history:          ConnectionHistoryEntry[];
  loaded:           boolean;
};

const DEFAULT: ConnectionContextType = {
  todayQuestion: null, myAnswer: null, partnerAnswer: null,
  mySubmitted: false, partnerSubmitted: false, revealed: false,
  myReaction: null, partnerReaction: null, status: "rest",
  draft: "", setDraft: () => {}, submitAnswer: async () => {},
  setReaction: async () => {}, history: [], loaded: false,
};

const ConnectionContext = createContext<ConnectionContextType>(DEFAULT);
export const useConnection = () => useContext(ConnectionContext);

// ── Helpers ───────────────────────────────────────────────────────────────────

function todayISO(): string {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

function getCoupleId(a: string, b: string): string {
  return [a, b].sort().join("_");
}

// ── Question bank ─────────────────────────────────────────────────────────────

const QUESTIONS: Record<ConnectionCategory, ConnectionQuestion[]> = {
  appreciation: [
    { id: "app_00", category: "appreciation", text: "What's one thing your partner did this week that made you feel loved?" },
    { id: "app_01", category: "appreciation", text: "Describe a moment recently when you felt truly seen by your partner." },
    { id: "app_02", category: "appreciation", text: "What's something small your partner does that means the world to you?" },
    { id: "app_03", category: "appreciation", text: "What's one quality in your partner that you admire most right now?" },
    { id: "app_04", category: "appreciation", text: "What's a way your partner has supported you that you haven't fully thanked them for?" },
    { id: "app_05", category: "appreciation", text: "What's your favorite memory from this past month with your partner?" },
    { id: "app_06", category: "appreciation", text: "What's something your partner said recently that stuck with you?" },
    { id: "app_07", category: "appreciation", text: "How has your partner made your life better in the last year?" },
    { id: "app_08", category: "appreciation", text: "What's one thing your partner is really good at that you admire?" },
    { id: "app_09", category: "appreciation", text: "If you wrote your partner a thank-you note right now, what would it say?" },
    { id: "app_10", category: "appreciation", text: "What's a challenge your partner has overcome that you're proud of them for?" },
    { id: "app_11", category: "appreciation", text: "Describe your partner in three words — what would you choose today?" },
    { id: "app_12", category: "appreciation", text: "What's something your partner does effortlessly that you find beautiful?" },
    { id: "app_13", category: "appreciation", text: "When did you last feel butterflies around your partner? What caused it?" },
    { id: "app_14", category: "appreciation", text: "What's one way your partner has grown or changed that you've noticed lately?" },
  ],
  communication: [
    { id: "com_00", category: "communication", text: "What's one thing you've been wanting to share but haven't found the right moment?" },
    { id: "com_01", category: "communication", text: "Is there something you need more of right now — space, time, words, or closeness?" },
    { id: "com_02", category: "communication", text: "When do you feel most heard in your relationship?" },
    { id: "com_03", category: "communication", text: "What's something you wish your partner knew about how you prefer to communicate?" },
    { id: "com_04", category: "communication", text: "Describe a moment when you and your partner truly understood each other." },
    { id: "com_05", category: "communication", text: "What's one way you could be a better listener for your partner?" },
    { id: "com_06", category: "communication", text: "Is there an unspoken expectation you've been holding onto?" },
    { id: "com_07", category: "communication", text: "When you're upset, what's the best thing your partner can do or say?" },
    { id: "com_08", category: "communication", text: "What's a conversation you both keep putting off that you need to have?" },
    { id: "com_09", category: "communication", text: "How do you know when your partner is overwhelmed, and how do you respond?" },
    { id: "com_10", category: "communication", text: "What's something you've been assuming your partner knows that you should say out loud?" },
    { id: "com_11", category: "communication", text: "Do you feel like your partner truly understands your love language right now? Why?" },
    { id: "com_12", category: "communication", text: "What's a boundary in your relationship you'd like to talk more openly about?" },
    { id: "com_13", category: "communication", text: "If your partner could read one thought you've had this week, what would it be?" },
    { id: "com_14", category: "communication", text: "Is there something you've been apologizing for in your head but not said out loud?" },
  ],
  growth: [
    { id: "gro_00", category: "growth", text: "What's one area of your life where you want to grow in the next three months?" },
    { id: "gro_01", category: "growth", text: "What habit would you most like to build — and how can your partner support you?" },
    { id: "gro_02", category: "growth", text: "What's something you learned about yourself recently?" },
    { id: "gro_03", category: "growth", text: "Describe one way this relationship has made you a better person." },
    { id: "gro_04", category: "growth", text: "What's a book, podcast, or idea that's been changing how you think lately?" },
    { id: "gro_05", category: "growth", text: "Is there a fear that's been holding you back? What would you do if it disappeared?" },
    { id: "gro_06", category: "growth", text: "What's something you've been putting off that you know would improve your life?" },
    { id: "gro_07", category: "growth", text: "How has your definition of success changed in the last few years?" },
    { id: "gro_08", category: "growth", text: "What does your ideal version of yourself look like in ten years?" },
    { id: "gro_09", category: "growth", text: "What's one thing your partner does that challenges you to be better?" },
    { id: "gro_10", category: "growth", text: "What does a truly fulfilling week look like for you right now?" },
    { id: "gro_11", category: "growth", text: "What's one area where you'd like your partner to hold you more accountable?" },
    { id: "gro_12", category: "growth", text: "When was the last time you stepped outside your comfort zone? How did it go?" },
    { id: "gro_13", category: "growth", text: "What's a goal you've never told your partner about?" },
    { id: "gro_14", category: "growth", text: "If you could start one healthy habit this week, what would it be?" },
  ],
  faith: [
    { id: "fai_00", category: "faith", text: "What is one way I can pray for you today?" },
    { id: "fai_01", category: "faith", text: "What Bible verse has been on your heart lately?" },
    { id: "fai_02", category: "faith", text: "What has God been teaching you in this season of life?" },
    { id: "fai_03", category: "faith", text: "How can we grow closer to God together this week?" },
    { id: "fai_04", category: "faith", text: "What's one thing you're trusting God for right now?" },
    { id: "fai_05", category: "faith", text: "Describe a moment when you clearly felt God's presence in our relationship." },
    { id: "fai_06", category: "faith", text: "What does a spiritually healthy marriage look like to you?" },
    { id: "fai_07", category: "faith", text: "How has your faith shaped the way you love your partner?" },
    { id: "fai_08", category: "faith", text: "Is there a way our relationship could better reflect our values and beliefs?" },
    { id: "fai_09", category: "faith", text: "What's a spiritual habit you'd like to build together?" },
    { id: "fai_10", category: "faith", text: "What scripture has been most meaningful to you in our relationship?" },
    { id: "fai_11", category: "faith", text: "How do you hear God best — through prayer, Scripture, community, or silence?" },
    { id: "fai_12", category: "faith", text: "What's something you want to surrender to God but are still holding on to?" },
    { id: "fai_13", category: "faith", text: "How can we serve others together this month?" },
    { id: "fai_14", category: "faith", text: "What does praying together mean to you in our relationship?" },
  ],
  reflection: [
    { id: "ref_00", category: "reflection", text: "What moment from this week are you most grateful for?" },
    { id: "ref_01", category: "reflection", text: "If you could redo one thing from this week, what would it be?" },
    { id: "ref_02", category: "reflection", text: "What emotion have you been carrying most this week?" },
    { id: "ref_03", category: "reflection", text: "What went better than expected this week?" },
    { id: "ref_04", category: "reflection", text: "What's one thing you learned about yourself this week?" },
    { id: "ref_05", category: "reflection", text: "Describe the high and the low of your week in two sentences." },
    { id: "ref_06", category: "reflection", text: "What drained your energy most this week — and what filled it back up?" },
    { id: "ref_07", category: "reflection", text: "Looking at this past month, what are you most proud of?" },
    { id: "ref_08", category: "reflection", text: "What's something you're ready to let go of?" },
    { id: "ref_09", category: "reflection", text: "What relationship in your life has been most meaningful to you recently?" },
    { id: "ref_10", category: "reflection", text: "What would you tell yourself a year ago?" },
    { id: "ref_11", category: "reflection", text: "If this week had a title, what would it be?" },
    { id: "ref_12", category: "reflection", text: "What's something you're still processing that you haven't talked about?" },
    { id: "ref_13", category: "reflection", text: "How have you seen growth in yourself or your relationship recently?" },
    { id: "ref_14", category: "reflection", text: "What do you want to focus on differently next week?" },
  ],
  fun: [
    { id: "fun_00", category: "fun", text: "If you could teleport anywhere in the world right now, where would you go?" },
    { id: "fun_01", category: "fun", text: "What movie or show have you been wanting to watch together?" },
    { id: "fun_02", category: "fun", text: "Describe your perfect lazy Saturday from morning to night." },
    { id: "fun_03", category: "fun", text: "What's a weird or random skill you have that your partner might not know about?" },
    { id: "fun_04", category: "fun", text: "If you had a free weekend with zero responsibilities, how would you spend it together?" },
    { id: "fun_05", category: "fun", text: "What's a restaurant or food you've been craving that you haven't had in a while?" },
    { id: "fun_06", category: "fun", text: "What's the most spontaneous thing you've ever done — would you do it again?" },
    { id: "fun_07", category: "fun", text: "If your relationship had a theme song right now, what would it be?" },
    { id: "fun_08", category: "fun", text: "What's something you've always wanted to try but haven't yet?" },
    { id: "fun_09", category: "fun", text: "If you could plan the perfect date night with no budget limit, what would it look like?" },
    { id: "fun_10", category: "fun", text: "What game or competition are you convinced you'd beat your partner at?" },
    { id: "fun_11", category: "fun", text: "What's a childhood memory that always makes you smile?" },
    { id: "fun_12", category: "fun", text: "If you could relive one day from your relationship, which would you pick?" },
    { id: "fun_13", category: "fun", text: "What's something totally silly that makes you both laugh every time?" },
    { id: "fun_14", category: "fun", text: "If your relationship was a movie genre, which would it be and why?" },
  ],
  dreams: [
    { id: "drm_00", category: "dreams", text: "What's one dream you've been secretly holding on to that you've never said out loud?" },
    { id: "drm_01", category: "dreams", text: "Where do you picture us living in five years?" },
    { id: "drm_02", category: "dreams", text: "What's one place you're determined to visit together before you're old?" },
    { id: "drm_03", category: "dreams", text: "If money weren't a factor, what would you do with your life?" },
    { id: "drm_04", category: "dreams", text: "What does your dream home look like? Walk me through it." },
    { id: "drm_05", category: "dreams", text: "What kind of couple do you want to be known as in ten years?" },
    { id: "drm_06", category: "dreams", text: "If you could change one thing about your career, what would it be?" },
    { id: "drm_07", category: "dreams", text: "What's a legacy you want to leave together?" },
    { id: "drm_08", category: "dreams", text: "What's something you want to build, create, or start before you're old?" },
    { id: "drm_09", category: "dreams", text: "What does your ideal retirement look like?" },
    { id: "drm_10", category: "dreams", text: "What's an adventure you'd both be excited to explore that you haven't talked about yet?" },
    { id: "drm_11", category: "dreams", text: "If you could design your ideal day five years from now, what would a Tuesday look like?" },
    { id: "drm_12", category: "dreams", text: "What's a passion project you've been putting off that you'd love to pursue?" },
    { id: "drm_13", category: "dreams", text: "Describe your dream family life in ten years — what does a normal week feel like?" },
    { id: "drm_14", category: "dreams", text: "What's one thing you want to accomplish together before this year ends?" },
  ],
};

// ── Question selection ────────────────────────────────────────────────────────

// Category by day-of-week (Sun=0 … Sat=6)
function categoryForDOW(dow: number, isFaithCouple: boolean): ConnectionCategory {
  switch (dow) {
    case 1: return "appreciation";
    case 2: return "communication";
    case 3: return "growth";
    case 4: return isFaithCouple ? "faith" : "reflection";
    case 5: return "fun";
    case 6: return "dreams";
    default: return "reflection"; // Sunday
  }
}

export const CATEGORY_LABELS: Record<ConnectionCategory, string> = {
  appreciation:  "Appreciation",
  communication: "Communication",
  growth:        "Growth",
  faith:         "Faith",
  reflection:    "Reflection",
  fun:           "Fun & Play",
  dreams:        "Dreams & Future",
};

export const CATEGORY_EMOJIS: Record<ConnectionCategory, string> = {
  appreciation:  "❤️",
  communication: "💬",
  growth:        "🌱",
  faith:         "✝️",
  reflection:    "🧠",
  fun:           "😂",
  dreams:        "🌎",
};

export const CATEGORY_COLORS: Record<ConnectionCategory, string> = {
  appreciation: "#F0427A",
  communication:"#8B5CF6",
  growth:       "#22C55E",
  faith:        "#A07AFF",
  reflection:   "#06B6D4",
  fun:          "#F59E0B",
  dreams:       "#EC4899",
};

export function getTodayQuestion(isFaithCouple: boolean): ConnectionQuestion {
  const today   = new Date();
  const dow     = today.getDay();
  const epoch   = Math.floor(today.getTime() / 86400000);
  const cat     = categoryForDOW(dow, isFaithCouple);
  const pool    = QUESTIONS[cat];
  return pool[epoch % pool.length];
}

// ── Storage ───────────────────────────────────────────────────────────────────

const DRAFT_KEY  = (uid: string) => `usplus_conn_draft_${uid}`;
const CACHE_KEY  = (coupleId: string, date: string) => `usplus_conn_${coupleId}_${date}`;
const HIST_KEY   = (coupleId: string) => `usplus_conn_hist_${coupleId}`;

// ── Provider ──────────────────────────────────────────────────────────────────

export function ConnectionProvider({ children }: { children: React.ReactNode }) {
  const { user, partner, mode } = useUser();
  const myId      = user?.inviteCode ?? "";
  const partnerId = partner?.inviteCode ?? "";

  // Faith couple: user selected a Christian tradition (Christian/Catholic/LDS) during onboarding.
  // PartnerProfile doesn't carry faithPreference; use user's own as the signal
  // since faith preference is captured for both during their individual onboarding.
  // TODO: sync partner.faithPreference via Firestore for exact check.
  const myFaith = user?.faithPreference === "christian" ||
                  user?.faithPreference === "catholic"  ||
                  user?.faithPreference === "lds";
  const isFaithCouple = myFaith;

  const coupleId = myId && partnerId ? getCoupleId(myId, partnerId) : null;

  const todayDate  = todayISO();
  const docId      = coupleId ? `${coupleId}_${todayDate}` : null;

  const todayQuestion = mode === "paired" ? getTodayQuestion(isFaithCouple) : null;

  const [entry,   setEntry]   = useState<ConnectionEntry | null>(null);
  const [draft,   setDraftRaw] = useState("");
  const [history, setHistory] = useState<ConnectionHistoryEntry[]>([]);
  const [loaded,  setLoaded]  = useState(false);

  const setDraft = useCallback((s: string) => {
    setDraftRaw(s);
    if (myId) AsyncStorage.setItem(DRAFT_KEY(myId), s).catch(() => {});
  }, [myId]);

  // Load draft from cache
  useEffect(() => {
    if (!myId) return;
    AsyncStorage.getItem(DRAFT_KEY(myId)).then(s => { if (s) setDraftRaw(s); });
  }, [myId]);

  // Firestore listener — today's entry
  useEffect(() => {
    if (!docId || !coupleId || mode !== "paired") { setLoaded(true); return; }
    let unsub: Unsubscribe | undefined;
    const ref = doc(db, "connection_entries", docId);
    unsub = onSnapshot(ref, snap => {
      if (snap.exists()) {
        const data = snap.data() as ConnectionEntry;
        setEntry(data);
        AsyncStorage.setItem(CACHE_KEY(coupleId, todayDate), JSON.stringify(data)).catch(() => {});
      } else {
        setEntry(null);
      }
      setLoaded(true);
    }, () => { setLoaded(true); });
    return () => unsub?.();
  }, [docId, coupleId, mode, todayDate]);

  // Load history (last 30 completed entries for this couple)
  useEffect(() => {
    if (!coupleId || mode !== "paired") return;
    AsyncStorage.getItem(HIST_KEY(coupleId)).then(raw => {
      if (raw) { try { setHistory(JSON.parse(raw)); } catch {} }
    });
    const q = query(
      collection(db, "connection_entries"),
      where("coupleId", "==", coupleId),
      orderBy("date", "desc"),
      limit(30)
    );
    getDocs(q).then(snap => {
      const items: ConnectionHistoryEntry[] = [];
      snap.forEach(d => {
        const e = d.data() as ConnectionEntry;
        const myA      = e.answers?.[myId] ?? null;
        const partnerA = e.answers?.[partnerId] ?? null;
        if (myA && partnerA) {
          items.push({
            date:          e.date,
            questionText:  e.questionText,
            category:      e.category,
            myAnswer:      myA,
            partnerAnswer: partnerA,
            myReaction:    e.reactions?.[myId] ?? null,
          });
        }
      });
      setHistory(items);
      AsyncStorage.setItem(HIST_KEY(coupleId), JSON.stringify(items)).catch(() => {});
    }).catch(() => {});
  }, [coupleId, myId, partnerId, mode]);

  // ── Derived state ─────────────────────────────────────────────────────────

  const myAnswer         = entry?.answers?.[myId] ?? null;
  const partnerAnswer    = entry?.answers?.[partnerId] ?? null;
  const mySubmitted      = !!myAnswer;
  const partnerSubmitted = !!partnerAnswer;
  const revealed         = mySubmitted && partnerSubmitted;
  const myReaction       = entry?.reactions?.[myId] ?? null;
  const partnerReaction  = entry?.reactions?.[partnerId] ?? null;

  const status: ConnectionStatus = mode !== "paired" ? "rest"
    : revealed  ? "revealed"
    : mySubmitted ? "my-done"
    : "idle";

  // ── Actions ───────────────────────────────────────────────────────────────

  const submitAnswer = useCallback(async () => {
    if (!docId || !coupleId || !myId || !todayQuestion || !draft.trim()) return;
    const ref  = doc(db, "connection_entries", docId);
    const snap = await getDoc(ref).catch(() => null);
    const now  = new Date().toISOString();
    const base: Partial<ConnectionEntry> = snap?.exists()
      ? snap.data() as ConnectionEntry
      : {
          coupleId,
          date:         todayDate,
          questionId:   todayQuestion.id,
          questionText: todayQuestion.text,
          category:     todayQuestion.category,
          answers:      {},
          submittedAt:  {},
          reactions:    {},
          createdAt:    now,
        };

    const partnerAlreadySubmitted = !!(base.answers as Record<string, string> | undefined)?.[partnerId];

    await setDoc(ref, {
      ...base,
      answers:        { ...(base.answers ?? {}),     [myId]: draft.trim() },
      submittedAt:    { ...(base.submittedAt ?? {}), [myId]: now },
      answeredBy:     myId,
      answeredAt:     now,
      completedUsers: arrayUnion(myId),
    }, { merge: true }).catch(() => {});

    // Clear draft after successful submission
    await AsyncStorage.removeItem(DRAFT_KEY(myId)).catch(() => {});
    setDraftRaw("");

    // Cross-device push notification to partner
    if (partnerId) {
      if (partnerAlreadySubmitted) {
        // I submitted second — both are done, reveal is ready
        sendConnectionPush(
          partnerId,
          "Today's Connection is ready! 💑",
          "Both of you answered. Read your responses together.",
        ).catch(() => {});
      } else {
        // I submitted first — nudge partner to answer
        sendConnectionPush(
          partnerId,
          "Your partner answered! 💬",
          "Finish Today's Connection to reveal both responses.",
        ).catch(() => {});
      }
    }
  }, [docId, coupleId, myId, partnerId, todayQuestion, draft, todayDate]);

  const setReaction = useCallback(async (emoji: string) => {
    if (!docId || !myId) return;
    await setDoc(doc(db, "connection_entries", docId), {
      reactions: { ...(entry?.reactions ?? {}), [myId]: emoji },
    }, { merge: true }).catch(() => {});
  }, [docId, myId, entry]);

  return (
    <ConnectionContext.Provider value={{
      todayQuestion, myAnswer, partnerAnswer: revealed ? partnerAnswer : null,
      mySubmitted, partnerSubmitted, revealed, myReaction, partnerReaction,
      status, draft, setDraft, submitAnswer, setReaction, history, loaded,
    }}>
      {children}
    </ConnectionContext.Provider>
  );
}
