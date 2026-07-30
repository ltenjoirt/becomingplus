import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  doc, setDoc, updateDoc, onSnapshot, getDoc,
  arrayUnion, arrayRemove,
} from "../lib/trackedListeners";
import type { Unsubscribe } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { useNotifications } from "./NotificationsContext";

// ── Types ──────────────────────────────────────────────────────────────────────

export type PartnerNote = {
  id:         string;
  senderCode: string;
  senderName: string;
  message:    string;
  timestamp:  string; // ISO
};

// Firestore doc shape at coupleNotes/{coupleId}
type CoupleNotesDoc = {
  messages:  PartnerNote[];
  unreadFor: string[]; // user codes who haven't opened the latest
};

// ── Standalone write helper (also called from CheckInContext) ─────────────────

async function sendNotePush(partnerCode: string, senderName: string): Promise<void> {
  try {
    const snap = await getDoc(doc(db, "users", partnerCode));
    if (!snap.exists()) return;
    const token = (snap.data() as any).expoPushToken as string | null;
    if (!token) return;
    const bodies = [
      `${senderName} left you a note 💌`,
      `${senderName} shared something with you ❤️`,
    ];
    await fetch("https://exp.host/--/api/v2/push/send", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to:    token,
        title: "💌 New Note",
        body:  bodies[Math.floor(Math.random() * bodies.length)],
        data:  { type: "partner_note" },
        sound: "default",
      }),
    });
  } catch {}
}

export async function writePartnerNote(
  coupleId:    string,
  senderCode:  string,
  senderName:  string,
  partnerCode: string,
  message:     string,
): Promise<void> {
  const note: PartnerNote = {
    id:         `${senderCode}_${Date.now()}`,
    senderCode,
    senderName,
    message:    message.trim(),
    timestamp:  new Date().toISOString(),
  };
  const ref = doc(db, "coupleNotes", coupleId);
  // arrayUnion safely appends; setDoc+merge creates the doc if it doesn't exist
  await setDoc(ref, {
    messages:  arrayUnion(note),
    unreadFor: arrayUnion(partnerCode),
  }, { merge: true });
  await sendNotePush(partnerCode, senderName);
}

// ── Context ────────────────────────────────────────────────────────────────────

type CtxType = {
  notes:     PartnerNote[];
  hasUnread: boolean;
  sending:   boolean;
  sendNote:  (message: string) => Promise<void>;
  markRead:  () => Promise<void>;
};

const Ctx = createContext<CtxType>({
  notes: [], hasUnread: false, sending: false,
  sendNote: async () => {}, markRead: async () => {},
});

function getCoupleId(a: string, b: string): string {
  return [a, b].sort().join("_");
}

export function PartnerNotesProvider({ children }: { children: React.ReactNode }) {
  const { user, partner } = useUser();
  const { addNotification } = useNotifications();

  const [notes,     setNotes]     = useState<PartnerNote[]>([]);
  const [unreadFor, setUnreadFor] = useState<string[]>([]);
  const [sending,   setSending]   = useState(false);

  // Track how many partner-sent notes we've seen so far to detect new arrivals
  const prevPartnerNoteCountRef = useRef(0);

  const coupleId = user?.inviteCode && partner?.inviteCode
    ? getCoupleId(user.inviteCode, partner.inviteCode)
    : null;

  // ── Real-time Firestore listener ───────────────────────────────────────────
  useEffect(() => {
    if (!coupleId || !user?.inviteCode) {
      setNotes([]);
      setUnreadFor([]);
      prevPartnerNoteCountRef.current = 0;
      return;
    }

    let unsub: Unsubscribe | undefined;
    try {
      unsub = onSnapshot(doc(db, "coupleNotes", coupleId), snap => {
        if (!snap.exists()) {
          setNotes([]);
          setUnreadFor([]);
          return;
        }
        const data = snap.data() as CoupleNotesDoc;
        const msgs   = data.messages  ?? [];
        const unread = data.unreadFor ?? [];

        // In-app notification for new notes from partner
        const partnerNotes = msgs.filter(m => m.senderCode !== user.inviteCode);
        if (partnerNotes.length > prevPartnerNoteCountRef.current) {
          const latest = [...partnerNotes].sort((a, b) =>
            b.timestamp.localeCompare(a.timestamp)
          )[0];
          if (latest) {
            addNotification({
              type:  "partner_note",
              title: "💌 New Note",
              body:  `${latest.senderName}: ${latest.message.slice(0, 80)}`,
              data:  { type: "partner_note" },
            });
          }
        }
        prevPartnerNoteCountRef.current = partnerNotes.length;

        setNotes(msgs.sort((a, b) => a.timestamp.localeCompare(b.timestamp)));
        setUnreadFor(unread);
      });
    } catch {}

    return () => { unsub?.(); };
  }, [coupleId, user?.inviteCode]);

  const hasUnread = !!user?.inviteCode && unreadFor.includes(user.inviteCode);

  const sendNote = async (message: string) => {
    if (!user?.inviteCode || !partner?.inviteCode || !coupleId) return;
    const trimmed = message.trim();
    if (!trimmed) return;
    setSending(true);
    try {
      await writePartnerNote(coupleId, user.inviteCode, user.name, partner.inviteCode, trimmed);
    } catch {}
    setSending(false);
  };

  const markRead = async () => {
    if (!user?.inviteCode || !coupleId || !hasUnread) return;
    try {
      await updateDoc(doc(db, "coupleNotes", coupleId), {
        unreadFor: arrayRemove(user.inviteCode),
      });
    } catch {}
  };

  return (
    <Ctx.Provider value={{ notes, hasUnread, sending, sendNote, markRead }}>
      {children}
    </Ctx.Provider>
  );
}

export function usePartnerNotes() {
  return useContext(Ctx);
}
