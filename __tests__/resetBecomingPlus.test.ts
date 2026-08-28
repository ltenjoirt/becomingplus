import fs from "fs";
import path from "path";
import { BECOMING_LOCAL_KEYS } from "../lib/becomingLocalKeys";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";

// ─────────────────────────────────────────────────────────────────────────────
// Reset Becoming+.
//
// This screen was the Us+ "Delete Account" flow: reauthentication, Firebase
// Auth deletion, and copy about what would "stay with your partner". Becoming+
// has no account and no partner, so what is protected here is that none of it
// came back — and that a reset actually resets, rather than being restored by
// the first Firestore snapshot that arrives.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("no Us+ left on the screen", () => {
  const src = () => code("app/delete-account.tsx");

  it("mentions no partner, couple or pairing anywhere in its code", () => {
    for (const rx of [/partner/i, /couple/i, /pairing/i, /pairCode/i,
                      /coupleId/i, /partnerId/i, /\bus\+/i, /shared/i]) {
      expect({ rx: String(rx), matched: rx.test(src()) })
        .toEqual({ rx: String(rx), matched: false });
    }
  });

  it("no longer deletes an account or reauthenticates", () => {
    const s = src();
    for (const dead of ["deleteUser", "reauthenticate", "EmailAuthProvider",
                        "reauthenticateWithApple", "hasRealAccount", "password"]) {
      expect({ dead, present: s.includes(dead) }).toEqual({ dead, present: false });
    }
  });

  it("drops the WHAT WILL REMAIN section entirely", () => {
    const s = read("app/delete-account.tsx");
    expect(s).not.toMatch(/WHAT WILL REMAIN/i);
    expect(s).not.toMatch(/KEEPS/);
  });

  it("says what it is now", () => {
    const s = read("app/delete-account.tsx");
    expect(s).toContain("Reset Becoming+");
    expect(s).toContain(
      "This permanently removes your Becoming+ data from this device and starts");
    expect(s).toContain("WHAT WILL BE DELETED");
    expect(s).not.toMatch(/>Delete Account</);
  });

  it("lists exactly the seven things it removes", () => {
    const s = read("app/delete-account.tsx");
    for (const item of [
      "Your profile and preferences", "Your Foundations and reflections",
      "Your journal entries", "Your Growth Wheel history",
      "Your saved inspirations", "Your progress and streaks",
      "Your Becoming+ settings",
    ]) {
      expect({ item, present: s.includes(item) }).toEqual({ item, present: true });
    }
  });

  it("confirms before erasing anything", () => {
    const s = read("app/delete-account.tsx");
    expect(s).toContain("Start over?");
    expect(s).toContain(
      "This will permanently erase your Becoming+ progress and return you to");
    expect(s).toContain("Cancel");
    // The destructive action runs only from the confirmation.
    expect(code("app/delete-account.tsx")).toMatch(/onPress=\{run\}/);
    expect(code("app/delete-account.tsx")).toMatch(/setConfirming\(true\)/);
  });

  it("keeps the destructive red and nothing else off-brand", () => {
    const s = read("app/delete-account.tsx");
    const hexes = new Set(s.match(/#[0-9A-Fa-f]{6}/g) ?? []);
    expect([...hexes].sort()).toEqual(["#DC2626", "#FFFFFF"]);
  });

  it("sends the user to onboarding, never backwards", () => {
    const s = code("app/delete-account.tsx");
    expect(s).toMatch(/router\.replace\("\/onboarding" as never\)/);
    // The only router.back() is the header arrow's guarded one.
    expect(s).toMatch(/router\.canGoBack\(\) \? router\.back\(\)/);
    expect((s.match(/router\.back\(\)/g) ?? []).length).toBe(1);
  });
});

describe("a reset actually resets", () => {
  const lib = () => code("lib/resetBecomingPlus.ts");

  it("sweeps the cloud as well as the device", () => {
    // Local-only would be repopulated by the first snapshot: every store
    // hydrates locally and then subscribes to users/{id}/….
    expect(lib()).toContain("deleteUserOwnedData");
    expect(lib()).toMatch(/accountId: params\.accountId, uid: params\.uid/);
  });

  it("rotates the installation id, so nothing points at the old data", () => {
    expect(BECOMING_LOCAL_KEYS).toContain("becomingplus_installation_id_v1");
    expect(code("app/delete-account.tsx")).toContain("__resetInstallationIdCache()");
  });

  it("clears every Becoming+ store the app writes", () => {
    for (const key of [
      "beforeplus_user_v5", "becomingplus_today_v1", "beforeplus_speak_life_v1",
      "becomingplus_connect_v1", "becomingplus_saved_inspiration_v1",
      "becomingplus_self_challenges_v1", "becomingplus_personal_bests_v1",
      "beforeplus_growth_wheel_v1", "becomingplus_recalibrations_v1",
      "becomingplus_journey_v1", "beforeplus_my_three_v1", "usplus_streak_v1",
    ]) {
      expect({ key, cleared: BECOMING_LOCAL_KEYS.includes(key) })
        .toEqual({ key, cleared: true });
    }
  });

  it("names its keys rather than wiping the device", () => {
    // AsyncStorage.clear() would take unrelated data with it.
    expect(lib()).not.toContain("AsyncStorage.clear");
    expect(lib()).toContain("multiRemove");
  });

  it("leaves the Us+ namespace alone apart from what this app owns", () => {
    // Three legacy-prefixed keys are demonstrably this app's: its streak store
    // and its two onboarding flags. Everything else under usplus_* is untouched.
    const usplus = BECOMING_LOCAL_KEYS.filter(k => k.startsWith("usplus")).sort();
    expect(usplus).toEqual([
      "usplus_onboarded_v1", "usplus_signed_out_v1", "usplus_streak_v1",
    ]);
  });

  it("touches no Firebase Auth user", () => {
    // There is no account here to delete; the anonymous session is what lets
    // the next install write at all.
    const s = lib();
    expect(s).not.toMatch(/deleteUser\(/);          // the Firebase Auth call
    expect(s).not.toMatch(/from "firebase\/auth"/);
    expect(s).not.toMatch(/auth\.currentUser/);
    // deleteUserOwnedData is data cleanup, not account deletion.
    expect(s).toContain("deleteUserOwnedData");
  });

  it("records failures rather than throwing halfway", () => {
    const s = lib();
    expect(s).toMatch(/errors: string\[\]/);
    expect(s).toMatch(/return \{ ok: true, errors \}/);
  });

  it("relies on a sweep list that covers the new features", () => {
    // Anything registered for account deletion is swept by the same service.
    for (const c of ["todayFlow", "savedInspirations", "selfChallenges",
                     "personalBests", "growthWheel", "recalibrations"]) {
      expect({ c, registered: (USER_SUBCOLLECTIONS as readonly string[]).includes(c) })
        .toEqual({ c, registered: true });
    }
  });
});

describe("the way in matches the way out", () => {
  it("renames the settings row too", () => {
    // Still offered, still worded as a reset — but only to a session that has
    // no account to delete. A signed-in user gets real account deletion
    // instead, so the two are mutually exclusive rather than both on screen.
    const s = read("app/settings.tsx");
    expect(s).toContain('label: "Reset Becoming+"');
    expect(s).toContain('value: "Erase your data and start over"');
    expect(s).toContain('onPress: go("/delete-account")');
    // Chosen by whether an account exists, and never shown as "Delete account".
    expect(s).toMatch(/hasRealAccount\s*\?[\s\S]{0,200}"Delete account"[\s\S]{0,200}"Reset Becoming\+"/);
  });

  it("keeps account deletion available for the sign-in path", () => {
    // An app that offers accounts still has to offer account deletion — that is
    // a different screen's job, and its machinery is untouched.
    expect(read("context/UserContext.tsx")).toContain("const deleteAccount");
  });
});
