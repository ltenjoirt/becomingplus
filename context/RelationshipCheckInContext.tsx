// Re-export shim — functionality merged into CheckInContext.tsx
export type {
  ConnectionLevel,
  IntimacyStatus,
  CoupleMood as MoodOption,
  PulseMessage,
} from "./CheckInContext";

export { computePulseMessage as getPulseMessage } from "./CheckInContext";

export function RelationshipCheckInProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

import React from "react";
import { useCheckIn } from "./CheckInContext";

export function useRelationshipCheckIn() {
  const ctx = useCheckIn();
  return {
    myCheckIn:      ctx.myCheckIn?.mode === "couple" ? ctx.myCheckIn : null,
    partnerCheckIn: ctx.partnerCheckIn?.mode === "couple" ? ctx.partnerCheckIn : null,
    submitting:     ctx.submitting,
    pulseMessage:   ctx.pulseMessage,
    submitCheckIn:  ctx.submitCoupleCheckIn,
  };
}
