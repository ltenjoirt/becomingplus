import fs from "fs";
import path from "path";

jest.mock("@react-native-async-storage/async-storage", () => {
  const store: Record<string, string> = {};
  return {
    __esModule: true,
    default: {
      getItem: jest.fn((k: string) => Promise.resolve(store[k] ?? null)),
      setItem: jest.fn((k: string, v: string) => { store[k] = v; return Promise.resolve(); }),
      removeItem: jest.fn((k: string) => { delete store[k]; return Promise.resolve(); }),
    },
  };
});

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  newInstallationId, isInstallationId, getInstallationId,
  adoptInstallationId, peekInstallationId, __resetInstallationIdCache,
} from "../lib/installationId";

// ─────────────────────────────────────────────────────────────────────────────
// Installation id.
//
// The crash: `generateUniqueAccountId()` probed Firestore up to ten times for a
// free id and threw when it could not read one — so a first launch could fail
// because of the network, in an app that requires no account at all.
//
// What is protected here: the replacement never touches the network, never
// throws, produces one id per install, and cannot orphan an existing one.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

beforeEach(() => { __resetInstallationIdCache(); });

describe("it is generated locally", () => {
  it("needs no network, no auth and no Firestore", () => {
    const src = code("lib/installationId.ts");
    for (const rx of [/firestore/i, /getDoc/, /setDoc/, /\bdb\b/, /auth/i, /fetch\(/]) {
      expect({ rx: String(rx), matched: rx.test(src) }).toEqual({ rx: String(rx), matched: false });
    }
  });

  it("produces a long, lowercase-alphanumeric id", () => {
    const id = newInstallationId();
    expect(id).toMatch(/^[a-z0-9]{24}$/);
    expect(isInstallationId(id)).toBe(true);
  });

  it("does not collide in practice", () => {
    // 36^24 possibilities. A hundred thousand draws should not repeat once.
    const seen = new Set<string>();
    for (let i = 0; i < 100_000; i++) seen.add(newInstallationId());
    expect(seen.size).toBe(100_000);
  });

  it("rejects anything that is not an id", () => {
    for (const bad of [null, undefined, "", "SHORT", "has spaces", "Upper", 42, "ab"]) {
      expect({ bad, ok: isInstallationId(bad) }).toEqual({ bad, ok: false });
    }
  });
});

describe("one id per install", () => {
  it("generates once and reuses it", async () => {
    const first = await getInstallationId();
    const second = await getInstallationId();
    expect(second).toBe(first);
  });

  it("survives a relaunch", async () => {
    const first = await getInstallationId();
    __resetInstallationIdCache();            // as if the app restarted
    expect(await getInstallationId()).toBe(first);
  });

  it("persists it to local storage", async () => {
    const id = await getInstallationId();
    expect(AsyncStorage.setItem).toHaveBeenCalledWith("becomingplus_installation_id_v1", id);
  });

  it("adopts an id that already exists, so history is never orphaned", async () => {
    await adoptInstallationId("existingaccountid01");
    expect(await getInstallationId()).toBe("existingaccountid01");
  });

  it("ignores an adoption of something invalid", async () => {
    await adoptInstallationId("!!");
    expect(peekInstallationId()).toBeNull();
  });

  it("never throws when storage fails", async () => {
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error("disk full"));
    const id = await getInstallationId();
    expect(isInstallationId(id)).toBe(true);
  });
});

describe("the account requirement is gone from startup", () => {
  it("removed the generator rather than leaving it dormant", () => {
    const acct = code("lib/accountService.ts");
    expect(acct).not.toContain("generateUniqueAccountId");
    expect(acct).not.toContain("randomAccountId");
    expect(acct).not.toContain("Could not generate a unique account id");
    // And it is no longer advertised on the service object.
    expect(acct).not.toMatch(/generateAccountId:/);
  });

  it("has no caller anywhere", () => {
    for (const rel of [
      "app/onboarding.tsx", "context/UserContext.tsx", "app/_layout.tsx",
      "lib/accountService.ts",
    ]) {
      expect({ rel, calls: /generateUniqueAccountId\(/.test(code(rel)) })
        .toEqual({ rel, calls: false });
    }
  });

  it("onboarding uses the local id and prefers an existing one", () => {
    const src = code("app/onboarding.tsx");
    expect(src).toContain("getInstallationId()");
    expect(src).toContain("adoptInstallationId(id)");
    // An existing id always wins.
    expect(src).toMatch(/let id = user\?\.accountId;/);
  });

  it("collects no credential itself, and never requires one", () => {
    // Onboarding now OFFERS an account on its last screen, so it names the
    // sign-in route. What it must never do is become a gate: it collects no
    // email or password of its own, delegating to the existing screens, and it
    // completes without an account at all.
    const src = code("app/onboarding.tsx");
    for (const rx of [/password/i, /\bemail\b/i, /pairing/i,
                      /pairCode/i, /partnerId/i, /coupleId/i,
                      /TextInput[^]*secureTextEntry/]) {
      expect({ rx: String(rx), matched: rx.test(src) }).toEqual({ rx: String(rx), matched: false });
    }
    // The guest route finishes onboarding with no destination override, which
    // is the default: straight into the first identity.
    expect(src).toContain("onPress={() => finish()}");
    expect(src).toContain("ACCOUNT_COPY.guest");
  });

  it("cannot hang or crash startup on auth", () => {
    // authReady resolves to null on failure rather than throwing.
    expect(code("lib/firebase.ts")).toMatch(/ensureAnonymousAuth\(\)\.catch\(\(\) => null\)/);
  });

  it("does not register a user document at all", () => {
    // It used to registerUser() into users/{accountId} and then hold a snapshot
    // on it. Both are gone: with no session the rules rejected every launch
    // ("Missing or insufficient permissions"), and there is no account for a
    // registration to describe. Startup touches Firestore for nothing.
    const ctx = code("context/UserContext.tsx");
    expect(ctx).not.toMatch(/registerUser\(/);
    expect(ctx).not.toMatch(/listenToAccount\(/);
  });
});

describe("existing data is not disturbed", () => {
  it("changes no storage key any feature reads", () => {
    // The new key is additive; nothing else was renamed.
    const src = read("lib/installationId.ts");
    expect(src).toContain("becomingplus_installation_id_v1");
    for (const rel of [
      "context/TodayContext.tsx", "context/InspirationContext.tsx",
      "context/SelfChallengeContext.tsx",
    ]) {
      expect({ rel, touched: read(rel).includes("installation") })
        .toEqual({ rel, touched: false });
    }
  });

  it("keeps the same data root shape, so nothing has to migrate", () => {
    // Still users/{id}/… — only how the id is produced changed.
    expect(code("context/TodayContext.tsx")).toMatch(/"users", accountId, "todayFlow"/);
  });
});
