// Thin compatibility shim — delegates to UserContext
import { useUser } from "./UserContext";

export { UserProvider as CoupleProvider } from "./UserContext";

export function useCouple() {
  const { user, partner, updateUser } = useUser();
  return {
    partner1Name: user?.name ?? "You",
    partner2Name: partner?.name ?? "Partner",
    setPartner1Name: (name: string) => updateUser({ name }),
    // Pairing is now done via the pair modal (code-based), not by name
    setPartner2Name: (_name: string) => {},
  };
}
