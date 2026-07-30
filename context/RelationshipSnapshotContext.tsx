import React, { createContext, useContext, useState, useEffect } from "react";
import { doc, onSnapshot, setDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";

export type RelationshipSnapshot = {
  startDate?:          string;
  goalsCompleted?:     number;
  challengesWon?:      number;
  dataNightsLogged?:   number;
  lastActivityAt?:     string;
  lastUpdatedBy?:      string;
  [key: string]:       unknown;
};

type SnapshotContextType = {
  snapshot:                 RelationshipSnapshot | null;
  loading:                  boolean;
  updateRelationshipSnapshot: (data: Partial<RelationshipSnapshot>) => Promise<void>;
};

const SnapshotCtx = createContext<SnapshotContextType>({
  snapshot:                   null,
  loading:                    false,
  updateRelationshipSnapshot: async () => {},
});

export function RelationshipSnapshotProvider({ children }: { children: React.ReactNode }) {
  const { user, partner } = useUser();
  const [snapshot, setSnapshot] = useState<RelationshipSnapshot | null>(null);
  const [loading,  setLoading]  = useState(false);

  const userId    = user?.inviteCode    ?? "";
  const partnerId = partner?.inviteCode ?? "";
  const coupleId  = userId
    ? partnerId
      ? [userId, partnerId].sort().join("_")
      : userId
    : null;

  useEffect(() => {
    if (!coupleId) { setSnapshot(null); return; }
    setLoading(true);
    const unsub = onSnapshot(doc(db, "couples", coupleId), snap => {
      const data = snap.data();
      setSnapshot((data?.relationshipSnapshot as RelationshipSnapshot) ?? {});
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, [coupleId]);

  const updateRelationshipSnapshot = async (data: Partial<RelationshipSnapshot>) => {
    if (!coupleId) return;
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data)) {
      if (v !== undefined) clean[k] = v;
    }
    await setDoc(
      doc(db, "couples", coupleId),
      { relationshipSnapshot: { ...(snapshot ?? {}), ...clean, lastUpdatedBy: userId, lastActivityAt: new Date().toISOString() } },
      { merge: true },
    );
  };

  return (
    <SnapshotCtx.Provider value={{ snapshot, loading, updateRelationshipSnapshot }}>
      {children}
    </SnapshotCtx.Provider>
  );
}

export function useRelationshipSnapshot() {
  return useContext(SnapshotCtx);
}
