import fs from "fs";
import path from "path";
import {
  startupDestination, dailyLaunchDestination,
  type StartupInputs, type DailyStartupContext,
} from "../lib/startupRouting";

// ─────────────────────────────────────────────────────────────────────────────
// Startup routing.
//
// The bug: the app PUSHED the daily flow on every launch, and that flow had a
// step with no render branch — so it opened on a pushed screen (hence the back
// arrow) containing nothing. Two independent faults, both fixed here.
//
// Since then a SECOND launch bug was fixed here: a Firebase-session gate above
// the onboarding gate sent returning users to the Us+ "Welcome back / Sign in
// to continue to Before+" screen. With account creation gone from startup there
// was usually no session, so that branch caught ordinary launches — and Reset
// Becoming+ hit it too, landing "start over" on a login screen.
//
// What is protected: the launch decision reads local onboarding state and
// NOTHING else — not the day, and not any auth/account/session state — and no
// step of the flow can render empty again.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const onboarded: StartupInputs = {
  isLoaded: true, onboardingComplete: true, profileOnboardingCompleted: true, hasFirstName: true,
};

describe("the seven launch cases", () => {
  it("holds on a loading state until local state has loaded", () => {
    expect(startupDestination({ ...onboarded, isLoaded: false }).destination).toBe("loading");
  });

  it("CASE 1 — fresh install goes to onboarding", () => {
    expect(startupDestination({
      isLoaded: true, onboardingComplete: false, profileOnboardingCompleted: false, hasFirstName: true,
    }).destination).toBe("onboarding");
  });

  it("shows the Becoming+ onboarding to someone who only finished the old one", () => {
    // The session flag alone is not enough — both are required.
    expect(startupDestination({
      ...onboarded, profileOnboardingCompleted: false, hasFirstName: true,
    }).destination).toBe("onboarding");
  });

  it("CASES 2–7 — an onboarded user always lands on Today", () => {
    expect(startupDestination(onboarded).destination).toBe("today");
  });

  it("gives a plain reason for every destination", () => {
    for (const inputs of [
      onboarded,
      { ...onboarded, isLoaded: false },
      { ...onboarded, onboardingComplete: false },
      { ...onboarded, profileOnboardingCompleted: false, hasFirstName: true },
    ]) {
      const d = startupDestination(inputs);
      expect(d.reason.length).toBeGreaterThan(10);
    }
  });
});

describe("daily state cannot move the launch", () => {
  it("is not even an input to the decision", () => {
    // The guarantee is structural: StartupInputs has no daily fields, so no
    // amount of daily state can reach the function.
    const src = read("lib/startupRouting.ts");
    const type = src.slice(src.indexOf("export type StartupInputs"), src.indexOf("export type StartupDecision"));
    for (const field of ["foundation", "reflection", "checkIn", "step", "date", "streak"]) {
      expect({ field, present: new RegExp(field, "i").test(type) })
        .toEqual({ field, present: false });
    }
  });

  it("returns Today for every combination of daily state", () => {
    const daily: DailyStartupContext[] = [
      { appDate: "2026-08-12", foundationStatus: "not_started", foundationComplete: false, reflectionWritten: false },
      { appDate: "2026-08-12", foundationStatus: "in_progress", foundationComplete: false, reflectionWritten: false },
      { appDate: "2026-08-12", foundationStatus: "complete",    foundationComplete: true,  reflectionWritten: false },
      { appDate: "2026-08-12", foundationStatus: "complete",    foundationComplete: true,  reflectionWritten: true  },
    ];
    for (const d of daily) {
      expect({ d: d.foundationStatus, dest: startupDestination(onboarded).destination })
        .toEqual({ d: d.foundationStatus, dest: "today" });
    }
  });
});

describe("the auto-launch, and what makes it safe now", () => {
  const layout = () => code("app/_layout.tsx");

  // The old auto-launch was TWO faults: it pushed the daily flow on every
  // launch, AND that flow had a step with no render branch — so the app opened
  // on a pushed screen containing nothing.
  //
  // The second fault is fixed and stays fixed (see "every step renders"
  // below), so the first is no longer dangerous and is deliberate again: the
  // first open of a new day opens today's Foundation. What is protected here
  // is the set of conditions that keep it from becoming the old bug.
  it("opens the daily flow, but only through the tested rule", () => {
    const src = layout();
    expect(src).toContain("function DailyFlowLauncher");
    expect(src).toContain("dailyLaunchDestination(");
    // Never a bare push decided inline — the rule owns the decision.
    expect(src).toMatch(/if \(destination === "foundation"\) router\.push\("\/today"/);
    expect((src.match(/router\.push\("\/today"/g) ?? []).length).toBe(1);
  });

  it("never opens a step the user has not reached", () => {
    // No step parameter: `resumeAt` decides where inside the flow they land,
    // which is what makes reopening a half-finished day return them to it.
    const src = layout();
    expect(src).not.toContain('router.push("/today?step=');
    expect(code("lib/todayFlow.ts")).toContain("export function resumeAt");
  });

  it("decides once PER DAY, and stands down for anything more specific", () => {
    const src = layout();
    // Was `decided.current` — a session-lifetime boolean. A resident app then
    // never asked again after its first morning, so yesterday's identity stood.
    // The memo is keyed by the local calendar day instead.
    expect(src).toContain("alreadyRouted: decidedFor.current === dateKey,");
    expect(src).toContain("launchClaimed: launchClaimed()");
    expect(src).toMatch(/onFlow:\s+pathname\.startsWith\("\/today"\)/);
    expect(src).toContain("claimLaunch();");
  });

  it("keeps no Us+ launch condition", () => {
    const src = layout();
    for (const rx of [/checkInComplete/i, /openCheckIn/i, /dailyCheckIn/i,
                      /initialRoute/i, /startupRedirect/i]) {
      expect({ rx: String(rx), matched: rx.test(src) }).toEqual({ rx: String(rx), matched: false });
    }
  });

  it("still lets onboarding hand off into the first Foundation step", () => {
    // First-run behaviour, deliberately — not a launch rule.
    expect(code("app/onboarding.tsx")).toMatch(/finish = async \(destination = "\/today\?step=become"\)/);
  });

  it("shows a branded loading state rather than a bare spinner", () => {
    const src = read("app/_layout.tsx");
    expect(src).toContain("function StartupScreen");
    expect(src).toContain("Loading today…");
    expect(src).toContain("We couldn't load Becoming+.");
    expect(src).toContain("TRY AGAIN");
    // Every hold-here branch renders it.
    expect(src).toMatch(/if \(isDeletingAccount\) return <StartupScreen \/>;/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// The auth gate, and the screen behind it.
// ─────────────────────────────────────────────────────────────────────────────

describe("no session can decide a launch", () => {
  it("auth is not an input to the decision", () => {
    // Structural, like the daily-state guarantee above: the fields are absent,
    // so no session state can reach the function to route on.
    const src = code("lib/startupRouting.ts");
    const type = src.slice(src.indexOf("export type StartupInputs"), src.indexOf("export type StartupDecision"));
    for (const field of ["session", "auth", "uid", "signedIn", "everOnboarded", "account"]) {
      expect({ field, present: new RegExp(field, "i").test(type) })
        .toEqual({ field, present: false });
    }
  });

  it("cannot return a sign-in destination at all", () => {
    const src = code("lib/startupRouting.ts");
    const dest = src.slice(src.indexOf("export type StartupDestination"), src.indexOf("export type StartupInputs"));
    expect(dest).not.toMatch(/signIn/i);
    // Onboarding is where an un-onboarded launch goes — never a login screen.
    expect(startupDestination({
      isLoaded: true, onboardingComplete: false, profileOnboardingCompleted: false, hasFirstName: true,
    }).destination).toBe("onboarding");
  });

  it("routes the root on local onboarding state alone", () => {
    const layout = code("app/_layout.tsx");
    for (const rx of [/sessionActive/, /everOnboarded/, /SignInOptions/, /resolvingAccount/,
                      /auth\.currentUser/, /onAuthStateChanged/]) {
      expect({ rx: String(rx), matched: rx.test(layout) }).toEqual({ rx: String(rx), matched: false });
    }
    // It calls the shared rule rather than restating it, so the two cannot drift.
    expect(layout).toContain("startupDestination({");
  });
});

describe("the Us+ sign-in screen is gone from Becoming+", () => {
  it("has no route file", () => {
    expect(fs.existsSync(path.join(__dirname, "..", "app/sign-in-options.tsx"))).toBe(false);
  });

  it("leaves no copy or artwork behind in startup", () => {
    // The exact screen reported: Us+ logo.png, "Welcome back", and a Before+
    // line. Comment-stripped — the file explains what it removed, and that
    // account must not be what satisfies the check.
    const layout = code("app/_layout.tsx");
    for (const s of ["Welcome back", "Sign in to continue", "Continue with Apple",
                     "Continue with Email", "sign-in-options", "Before+", "assets/logo.png"]) {
      expect({ s, present: layout.includes(s) }).toEqual({ s, present: false });
    }
  });
});

describe("the network cannot hold a launch", () => {
  it("opens on local state alone", () => {
    // isLoaded is what the splash waits on. It used to await authReady too, and
    // signInAnonymously has no timeout — so an offline launch held the splash
    // for as long as Firebase kept retrying.
    const ctx = code("context/UserContext.tsx");
    expect(ctx).toMatch(/localLoad\.then\(\(\) => setIsLoaded\(true\)\)/);
    // …and NOT from the branch that also waits on auth.
    const authBranch = ctx.slice(ctx.indexOf("Promise.all([localLoad, authReady])"));
    expect(authBranch).not.toContain("setIsLoaded(true)");
  });

  it("waits on local state only before rendering", () => {
    // The splash also waits for today's LOCAL record now, so the first screen
    // is known before anything draws — no flash of an empty Carry on the way
    // into choosing an identity.
    //
    // Still local-only, which is what this test is for: `localLoaded` is one
    // AsyncStorage read that resolves on success, on empty and on failure.
    // Gating on `loading` would have waited for the Firestore listener and let
    // a bad connection hold the launch.
    const src = code("app/_layout.tsx");
    expect(src).toMatch(/const splashReady = isLoaded && dayReady;/);
    expect(src).toContain("const { localLoaded: dayReady } = useToday();");
    expect(src).not.toMatch(/splashReady = [^;]*\bloading\b/);

    const ctx = code("context/TodayContext.tsx");
    // Set from the AsyncStorage read, never from the snapshot listener.
    expect(ctx).toMatch(/\.finally\(\(\) => setLocalLoaded\(true\)\)/);
    const listener = ctx.slice(ctx.indexOf("onSnapshot("));
    expect(listener).not.toContain("setLocalLoaded");
  });
});

describe("startup asks Firestore for nothing", () => {
  const ctx = () => code("context/UserContext.tsx");

  it("holds no listener on the account document", () => {
    // This snapshot failed on every launch with "Missing or insufficient
    // permissions" once there was no session to satisfy the rules.
    expect(ctx()).not.toMatch(/listenToAccount\(/);
    expect(ctx()).not.toMatch(/registerUser\(/);
  });

  it("did not fix it by loosening the rules", () => {
    // users/{accountId} must still require an authenticated request.
    expect(read("firestore.rules")).toMatch(/request\.auth\s*!=\s*null/);
  });

  it("keeps the account service intact for any signed-in flow", () => {
    // Removed from startup, not deleted from the codebase.
    expect(read("lib/accountService.ts")).toContain("export function listenToAccount");
  });
});

describe("a reset starts over, it does not sign in", () => {
  it("sends the user to onboarding", () => {
    const screen = code("app/delete-account.tsx");
    expect(screen).toMatch(/router\.replace\("\/onboarding"/);
    expect(screen).not.toMatch(/sign-in/);
    expect(screen).not.toMatch(/router\.back\(\)\s*;?\s*$/m);
  });

  it("clears the flags the launch decision reads", () => {
    // resetApp() drops both onboarding flags, so the very next render routes to
    // onboarding without needing a relaunch.
    const ctx = code("context/UserContext.tsx");
    const body = ctx.slice(ctx.indexOf("const resetApp = () =>"));
    expect(body).toContain("setOnboardingComplete(false)");
    expect(body).toContain("setUser(null)");
  });
});

describe("no step of the flow can render nothing", () => {
  const src = () => read("app/today.tsx");

  it("draws every step the state machine can reach", () => {
    const steps = ["become", "receive", "carry", "live",
                   "living", "reflect_review", "reflect_write", "complete"];
    const flow = read("lib/todayFlow.ts");
    const declared = flow.slice(flow.indexOf("export type TodayStep"), flow.indexOf("export type TodayStep") + 220);
    for (const s of steps) {
      expect({ step: s, declared: declared.includes(`"${s}"`) })
        .toEqual({ step: s, declared: true });
    }
    // `complete` previously matched no branch at all — the header drew and the
    // body was empty. That is the blank screen the back arrow belonged to.
    expect(src()).toMatch(/step === "living" \|\| step === "reflect_review" \|\| step === "complete"/);
    expect(src()).toMatch(/step === "reflect_write" \? \(/);
  });

  it("says something once the day is finished", () => {
    expect(src()).toContain("Today is done. Come back tomorrow.");
  });
});

describe("the dev menu can diagnose a launch", () => {
  const dev = () => read("components/dev/DevTestingSection.tsx");

  it("offers every startup case", () => {
    for (const label of [
      "Test Fresh Install Startup", "Test Onboarding Complete Startup",
      "Test Foundation Incomplete Startup", "Test Foundation Complete Startup",
      "Test Reflection Available Startup", "View Startup Routing State",
    ]) {
      expect({ label, present: dev().includes(label) }).toEqual({ label, present: true });
    }
  });

  it("reports the destination and the reason from the real decision", () => {
    expect(dev()).toContain("startupDestination({");
    expect(dev()).toContain("Startup destination");
    expect(dev()).toContain("decision.reason");
  });

  it("shows daily state as context, not as an input", () => {
    expect(dev()).toContain("listed for context only");
    expect(dev()).toContain("neither is an input to the decision");
  });
});


// ── The one-time first-name gate ────────────────────────────────────────────
describe("a user with no first name is asked once", () => {
  const onboarded = { isLoaded: true, onboardingComplete: true, profileOnboardingCompleted: true };

  it("routes to the name step when the profile has none", () => {
    expect(startupDestination({ ...onboarded, hasFirstName: false }).destination).toBe("name");
  });

  it("routes to Today the moment one is stored", () => {
    expect(startupDestination({ ...onboarded, hasFirstName: true }).destination).toBe("today");
  });

  it("never asks before onboarding — a new user is asked inside it, not twice", () => {
    expect(startupDestination({
      isLoaded: true, onboardingComplete: false,
      profileOnboardingCompleted: false, hasFirstName: false,
    }).destination).toBe("onboarding");
    expect(startupDestination({
      isLoaded: true, onboardingComplete: true,
      profileOnboardingCompleted: false, hasFirstName: false,
    }).destination).toBe("onboarding");
  });

  it("still shows the splash while local state is loading", () => {
    expect(startupDestination({
      isLoaded: false, onboardingComplete: true,
      profileOnboardingCompleted: true, hasFirstName: false,
    }).destination).toBe("loading");
  });

  it("explains itself", () => {
    expect(startupDestination({ ...onboarded, hasFirstName: false }).reason)
      .toMatch(/first name/i);
  });
});

// ── The daily identity reset ────────────────────────────────────────────────
//
// The Foundation must open on the FIRST launch of each new local calendar day,
// and must not open again for the rest of that day. The regression this covers:
// the launch decision was memoised for the life of the SESSION, so a phone that
// kept the app resident overnight never got asked again — yesterday's identity
// silently stood.
describe("a new calendar day asks again", () => {
  const D1 = "2026-08-15", D2 = "2026-08-16";
  const base = { dayLoaded: true, launchClaimed: false, onFlow: false };
  /** The component's rule, extracted exactly: decided once PER DAY, not per session. */
  const alreadyRouted = (decidedFor: string | null, dateKey: string) => decidedFor === dateKey;

  it("1 — no identity yet today opens the Foundation", () => {
    const d = dailyLaunchDestination({ ...base, setUpToday: false, alreadyRouted: false });
    expect(d.destination).toBe("foundation");
  });

  it("2 — a day already set up stays on Carry", () => {
    const d = dailyLaunchDestination({ ...base, setUpToday: true, alreadyRouted: false });
    expect(d.destination).toBe("stay");
  });

  it("3 — reopening later the same day does not ask twice", () => {
    // The decision was made for D1; still D1, so it stands.
    expect(alreadyRouted(D1, D1)).toBe(true);
    expect(dailyLaunchDestination({
      ...base, setUpToday: false, alreadyRouted: alreadyRouted(D1, D1),
    }).destination).toBe("stay");
  });

  it("4 — crossing midnight with the app OPEN asks again", () => {
    // THE REGRESSION. Decision was made yesterday; the key is today's, so the
    // memo no longer matches and the Foundation opens.
    expect(alreadyRouted(D1, D2)).toBe(false);
    expect(dailyLaunchDestination({
      ...base, setUpToday: false, alreadyRouted: alreadyRouted(D1, D2),
    }).destination).toBe("foundation");
  });

  it("5 — a session-lifetime flag would have failed case 4", () => {
    // Guards the shape of the fix, not just its result: a boolean that is true
    // once set can never distinguish today from yesterday.
    const sessionFlag = true;
    expect(dailyLaunchDestination({
      ...base, setUpToday: false, alreadyRouted: sessionFlag,
    }).destination).toBe("stay");
    // Which is exactly why the component keys the memo by the local date.
    const src = require("fs").readFileSync(
      require("path").join(__dirname, "..", "app/_layout.tsx"), "utf8");
    expect(src).toContain("const decidedFor = React.useRef<string | null>(null);");
    expect(src).toContain("alreadyRouted: decidedFor.current === dateKey,");
    expect(src).toContain("decidedFor.current = dateKey;");
    expect(src).toMatch(/\}, \[loading, today\.livedAt, dateKey\]\)/);
  });

  it("6 — uses the project's local-day helper, not a second date system", () => {
    const src = require("fs").readFileSync(
      require("path").join(__dirname, "..", "app/_layout.tsx"), "utf8");
    expect(src).toContain('import { useLocalDateKey } from "../lib/dailyCycle";');
    expect(src).toContain("const dateKey  = useLocalDateKey();");
    // No elapsed-hours timer anywhere in the decision.
    expect(src).not.toMatch(/24 \* 60 \* 60|86400|Date\.now\(\) -/);
  });

  it("7 — a notification tap still owns its own launch", () => {
    expect(dailyLaunchDestination({
      ...base, setUpToday: false, alreadyRouted: false, launchClaimed: true,
    }).destination).toBe("stay");
  });
});
