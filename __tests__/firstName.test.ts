import fs from "fs";
import path from "path";
import {
  NAME_COPY, cleanFirstName, isUsableFirstName,
  ONBOARDING_STEPS, TOTAL_ONBOARDING_STEPS,
} from "../constants/onboardingFlow";
import { startupDestination } from "../lib/startupRouting";

// ─────────────────────────────────────────────────────────────────────────────
// "What should we call you?"
//
// Asked once — in onboarding for new users, and through a one-time startup gate
// for anyone who onboarded before the question existed. Saved to the profile so
// the greeting reads "Good evening, Andrew" instead of "Good evening, You".
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("the question, asked once", () => {
  it("carries the copy the brief specified, exactly", () => {
    expect(NAME_COPY.title).toBe("What should we call you?");
    expect(NAME_COPY.lead).toBe("We'll use this to make Becoming+ feel a little more personal.");
    expect(NAME_COPY.placeholder).toBe("First name");
    expect(NAME_COPY.cta).toBe("Continue");
  });

  it("never asks for a last name", () => {
    const prompt = code("components/FirstNamePrompt.tsx");
    expect(prompt.toLowerCase()).not.toContain("last name");
    expect(prompt.toLowerCase()).not.toContain("surname");
    expect(prompt.toLowerCase()).not.toContain("familyname");
    // One field only.
    expect((prompt.match(/<TextInput/g) ?? []).length).toBe(1);
  });

  it("keeps only a first name, whatever gets typed", () => {
    expect(cleanFirstName("Andrew")).toBe("Andrew");
    expect(cleanFirstName("  Andrew  ")).toBe("Andrew");
    expect(cleanFirstName("Andrew McKenzie")).toBe("Andrew");
    expect(cleanFirstName("")).toBe("");
    expect(cleanFirstName(null)).toBe("");
    expect(cleanFirstName("   ")).toBe("");
  });

  it("requires a name before continuing", () => {
    expect(isUsableFirstName("Andrew")).toBe(true);
    expect(isUsableFirstName("")).toBe(false);
    expect(isUsableFirstName("   ")).toBe(false);
    expect(isUsableFirstName(undefined)).toBe(false);
    // The control is disabled rather than failing silently on tap.
    const prompt = code("components/FirstNamePrompt.tsx");
    expect(prompt).toContain("const ready = isUsableFirstName(value);");
    expect(prompt).toContain("disabled={!ready}");
    expect(prompt).toContain("if (!ready) return;");
  });

  it("is one component, so onboarding and the gate cannot drift", () => {
    expect(fs.existsSync(path.join(__dirname, "..", "components/FirstNamePrompt.tsx"))).toBe(true);
    expect(code("app/onboarding.tsx")).toContain("<FirstNamePrompt");
    expect(code("app/_layout.tsx")).toContain("<FirstNamePrompt");
    // And neither writes the copy itself.
    for (const rel of ["app/onboarding.tsx", "app/_layout.tsx"]) {
      expect({ rel, inlined: code(rel).includes("What should we call you") })
        .toEqual({ rel, inlined: false });
    }
  });
});

describe("it is asked in onboarding, and saved once", () => {
  it("is a step, placed before anything that greets the user", () => {
    expect(ONBOARDING_STEPS).toContain("name");
    expect(ONBOARDING_STEPS.indexOf("name")).toBe(1);
    expect(code("app/onboarding.tsx")).toContain('active={idx === at("name")}');
  });

  it("writes the typed name to the profile at the end of onboarding", () => {
    const on = code("app/onboarding.tsx");
    expect(on).toContain("const [firstName, setFirstName] = useState(");
    expect(on).toContain("onSubmit={(n) => { setFirstName(n); to(\"idea\"); }}");
    // finishOnboarding receives it, and `name` is kept in sync for the older
    // call sites that still read user.name.
    expect(on).toContain("firstName: first,");
    expect(on).toContain("const name = first;");
  });

  it("does not ask again in the daily flow", () => {
    // The Foundation flow has no name field and never renders the prompt.
    const today = code("app/today.tsx");
    expect(today).not.toContain("FirstNamePrompt");
    expect(today).not.toContain("What should we call you");
    expect(code("app/(tabs)/index.tsx")).not.toContain("FirstNamePrompt");
  });
});

describe("an existing user is asked once, then never again", () => {
  const onboarded = { isLoaded: true, onboardingComplete: true, profileOnboardingCompleted: true };

  it("gates on the profile, not on a flag that could be forgotten", () => {
    expect(startupDestination({ ...onboarded, hasFirstName: false }).destination).toBe("name");
    expect(startupDestination({ ...onboarded, hasFirstName: true }).destination).toBe("today");
  });

  it("sits after onboarding, so a new user is never asked twice", () => {
    expect(startupDestination({
      isLoaded: true, onboardingComplete: false,
      profileOnboardingCompleted: false, hasFirstName: false,
    }).destination).toBe("onboarding");
  });

  it("saves through the same path every other profile edit uses", () => {
    const shell = code("app/_layout.tsx");
    expect(shell).toContain('onSubmit={(n) => updateUser({ firstName: n, name: n })}');
    expect(shell).toContain("hasFirstName: isUsableFirstName(user?.firstName ?? user?.name)");
  });
});

describe("the greeting", () => {
  it("uses the saved first name, by local hour", () => {
    const today = code("app/today.tsx");
    expect(today).toContain('if (h < 12) return "Good morning";');
    expect(today).toContain('if (h < 18) return "Good afternoon";');
    expect(today).toContain('return "Good evening";');
    // Local time — the device clock, not a stored or server hour.
    expect(today).toContain("greetingForHour(now.getHours())");
    expect(today).toContain("{greetingForHour(now.getHours())}, {userDisplayName(user)}");
  });

  it("can no longer say \"Good evening, You\"", () => {
    // userDisplayName still has "You" as a last resort, but the startup gate
    // means Today cannot render without a stored name: any onboarded user
    // without one is routed to the prompt first. That is the guarantee — a
    // string check on today.tsx would pass while the bug still shipped.
    const routed = ["morning", "afternoon", "evening"].map(() =>
      startupDestination({
        isLoaded: true, onboardingComplete: true,
        profileOnboardingCompleted: true, hasFirstName: false,
      }).destination);
    expect(routed).toEqual(["name", "name", "name"]);
    expect(startupDestination({
      isLoaded: true, onboardingComplete: true,
      profileOnboardingCompleted: true, hasFirstName: true,
    }).destination).toBe("today");
  });
});

describe("the screen after the name is untouched by asking for it", () => {
  it("keeps the guided Foundation, its progress and its design", () => {
    const on = code("app/onboarding.tsx");
    // RECEIVE / CARRY / LIVE are no longer three drawn pages — they are the
    // real feed, on one step. What this test is actually protecting is that
    // collecting the name did not disturb whatever comes after it.
    expect(on).toContain("<FoundationFeed");
    expect(on).toContain('active={idx === at("become")}');
    // The progress indicator still spans the flow.
    // The bar now spans THIS RUN's steps — a replay shows two fewer.
    expect(on).toContain("/ total) * 100");
    expect(TOTAL_ONBOARDING_STEPS).toBe(ONBOARDING_STEPS.length);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Continue closes the keyboard.
//
// The field kept first responder across the navigation, so the keyboard stayed
// up and covered the slide the user had just been moved to. Both callers
// navigate inside onSubmit, and the next page never owns the text field, so
// nothing downstream was taking focus away from it.
// ─────────────────────────────────────────────────────────────────────────────
describe("Continue closes the keyboard before advancing", () => {
  const submitBody = () => {
    const src = code("components/FirstNamePrompt.tsx");
    const at = src.indexOf("const submit = ()");
    expect(at).toBeGreaterThan(-1);
    return src.slice(at, src.indexOf("};", at));
  };

  it("dismisses the keyboard and blurs the field", () => {
    const body = submitBody();
    // Both halves: blur releases first responder on this field, dismiss closes
    // the keyboard itself. Either one alone leaves a way for it to survive.
    expect(body).toContain(".blur()");
    expect(body).toContain("Keyboard.dismiss()");
    expect(code("components/FirstNamePrompt.tsx")).toMatch(
      /import \{[^}]*\bKeyboard\b[^}]*\} from "react-native"/,
    );
  });

  it("closes it BEFORE navigating, not after the next slide has drawn", () => {
    const body = submitBody();
    const dismiss = body.indexOf("Keyboard.dismiss()");
    const blur    = body.indexOf(".blur()");
    const nav     = body.indexOf("onSubmit(");
    // Anchored first: a missing call indexes to -1, which would satisfy an
    // ordering check on its own and let this pass with no fix present.
    expect(dismiss).toBeGreaterThan(-1);
    expect(blur).toBeGreaterThan(-1);
    expect(nav).toBeGreaterThan(-1);
    expect(dismiss).toBeLessThan(nav);
    expect(blur).toBeLessThan(nav);
  });

  it("still hands the typed name upward, cleaned", () => {
    const body = submitBody();
    // Read out of state before anything is dismissed, so closing the keyboard
    // cannot affect what gets saved.
    expect(body).toMatch(/cleanFirstName\(value\)/);
    expect(body.indexOf("cleanFirstName(value)")).toBeLessThan(body.indexOf("Keyboard.dismiss()"));
    expect(body).toMatch(/onSubmit\(firstName\)/);
  });

  it("routes the keyboard's Done key through the same path", () => {
    // One submit function, so Done cannot leave the keyboard stuck while
    // Continue closes it.
    expect(code("components/FirstNamePrompt.tsx")).toContain("onSubmitEditing={submit}");
  });

  it("leaves validation exactly as it was", () => {
    expect(submitBody()).toContain("if (!ready) return;");
  });

  it("does not re-open the keyboard when the user navigates back", () => {
    // autoFocus applies at mount only, and every onboarding page stays mounted,
    // so returning to the name step cannot re-trigger it.
    expect(code("app/onboarding.tsx")).toContain('autoFocus={idx === at("name")}');
  });
});
