/**
 * The Sign In screen, rendered.
 *
 * The assertion that matters most here is a negative one: no Firebase error
 * code, developer message or internal marker may EVER reach the screen. That is
 * an App Store review item, not a preference — so it is tested against the real
 * shapes Firebase throws rather than trusted to a code read.
 */
import React from "react";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";
import { Alert } from "react-native";

jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("expo-linear-gradient", () => ({ LinearGradient: "LinearGradient" }));
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: mockReplace, canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
const COLORS = {
  background: "#121316", foreground: "#E9EEF3", mutedForeground: "#93A2B4",
  card: "#1B1D22", surface: "#23262C", border: "#2D3138",
  primary: "#55AEE3", primaryText: "#55AEE3", onPrimary: "#00131F",
  gradient: ["#55AEE3", "#2673A8", "#1B5E8C"],
};
jest.mock("../context/ThemeContext", () => ({
  useTheme: () => ({ colors: COLORS, darkMode: true, mode: "dark" }),
}));

// lib/firebase initializes the real SDK at module load — never in a test.
jest.mock("../lib/firebase", () => ({ auth: { currentUser: null } }));
const mockSignIn = jest.fn();
const mockSendReset = jest.fn(async (..._a: any[]) => {});
jest.mock("firebase/auth", () => ({
  signInWithEmailAndPassword: (...a: any[]) => mockSignIn(...a),
  sendPasswordResetEmail:     (...a: any[]) => mockSendReset(...a),
}));

import SignInScreen from "../app/sign-in";

const flat = (c: any): string =>
  Array.isArray(c) ? c.map(flat).join("") : c == null || typeof c === "object" ? "" : String(c);
const texts = (t: renderer.ReactTestRenderer) =>
  t.root.findAll((n: ReactTestInstance) => (n.type as unknown as string) === "Text", { deep: true })
    .map((n) => flat(n.props.children)).join(" | ");
const byLabel = (t: renderer.ReactTestRenderer, label: string) =>
  t.root.findAll((n: ReactTestInstance) => n.props?.accessibilityLabel === label, { deep: true })[0];
const inputBy = (t: renderer.ReactTestRenderer, placeholder: string) =>
  t.root.findAll((n: ReactTestInstance) => n.props?.placeholder === placeholder, { deep: true })[0];

function render() {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<SignInScreen />); });
  return tree;
}

/** Fill both fields with something that passes client-side validation. */
function fillCredentials(t: renderer.ReactTestRenderer) {
  act(() => { inputBy(t, "you@example.com").props.onChangeText("person@example.com"); });
  act(() => { inputBy(t, "Your password").props.onChangeText("hunter2!"); });
}

async function submit(t: renderer.ReactTestRenderer) {
  await act(async () => { byLabel(t, "Sign In").props.onPress(); });
}

let errorSpy: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  // The screen logs the real error for developers — expected, and noise here.
  errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => errorSpy.mockRestore());

describe("what the screen says", () => {
  it("keeps the title and uses the welcome-back subtitle", () => {
    const t = render();
    const all = texts(t);
    expect(all).toContain("Sign In");
    expect(all).toContain("Welcome back. Sign in to continue.");
    expect(all).not.toContain("Sign in with the email and password for your account.");
  });

  it("invites a new user by name at the bottom", () => {
    const all = texts(render());
    expect(all).toContain("New to Becoming+?");
    expect(all).toContain("Create an account");
  });

  it("offers a password reset", () => {
    expect(texts(render())).toContain("Forgot password?");
  });
});

// ── The App Store requirement ───────────────────────────────────────────────
describe("never shows technical error detail", () => {
  // The exact shape firebase/auth throws, developer message and all.
  const firebaseError = (code: string) =>
    Object.assign(new Error(`Firebase: Error (${code}).`), { code, name: "FirebaseError" });

  const FORBIDDEN = [/auth\//, /Firebase/i, /\[signIn\]/i, /FirebaseError/, /at /];

  it.each([
    "auth/invalid-credential",
    "auth/wrong-password",
    "auth/user-not-found",
    "auth/invalid-email",
  ])("collapses %s to one plain sentence", async (code) => {
    mockSignIn.mockRejectedValueOnce(firebaseError(code));
    const t = render();
    fillCredentials(t);
    await submit(t);

    const all = texts(t);
    expect(all).toContain("Incorrect email or password. Try again.");
    for (const pattern of FORBIDDEN) expect(all).not.toMatch(pattern);
  });

  it("does not echo the developer message for an unrecognised code", async () => {
    mockSignIn.mockRejectedValueOnce(firebaseError("auth/something-brand-new"));
    const t = render();
    fillCredentials(t);
    await submit(t);

    const all = texts(t);
    expect(all).toContain("Something went wrong. Please try again.");
    for (const pattern of FORBIDDEN) expect(all).not.toMatch(pattern);
  });

  it("still logs the real error for developers", async () => {
    mockSignIn.mockRejectedValueOnce(firebaseError("auth/invalid-credential"));
    const t = render();
    fillCredentials(t);
    await submit(t);
    expect(errorSpy).toHaveBeenCalled();
    expect(String(errorSpy.mock.calls[0][0])).toContain("auth/invalid-credential");
  });

  it("tells the two failures apart without naming either", async () => {
    // A wrong password and an unknown email must be indistinguishable, or the
    // screen becomes an account-enumeration oracle.
    const messageFor = async (code: string) => {
      mockSignIn.mockRejectedValueOnce(firebaseError(code));
      const t = render();
      fillCredentials(t);
      await submit(t);
      return texts(t);
    };
    expect(await messageFor("auth/wrong-password")).toEqual(await messageFor("auth/user-not-found"));
  });
});

describe("the password field", () => {
  it("hides the password until the eye is tapped, and hides it again", () => {
    const t = render();
    expect(inputBy(t, "Your password").props.secureTextEntry).toBe(true);

    act(() => { byLabel(t, "Show password").props.onPress(); });
    expect(inputBy(t, "Your password").props.secureTextEntry).toBe(false);

    act(() => { byLabel(t, "Hide password").props.onPress(); });
    expect(inputBy(t, "Your password").props.secureTextEntry).toBe(true);
  });

  it("submits on the return key", async () => {
    mockSignIn.mockResolvedValueOnce({ user: { uid: "u1" } });
    const t = render();
    fillCredentials(t);
    await act(async () => { inputBy(t, "Your password").props.onSubmitEditing(); });
    expect(mockSignIn).toHaveBeenCalledTimes(1);
  });
});

describe("while signing in", () => {
  /** A sign-in that stays pending until the test releases it. */
  function deferredSignIn() {
    let release!: (v: any) => void;
    mockSignIn.mockImplementationOnce(() => new Promise((res) => { release = res; }));
    return () => act(() => { release({ user: { uid: "u1" } }); });
  }

  it("disables the button and shows a spinner", async () => {
    const release = deferredSignIn();
    const t = render();
    fillCredentials(t);
    act(() => { byLabel(t, "Sign In").props.onPress(); });

    expect(byLabel(t, "Sign In").props.disabled).toBe(true);
    const spinners = t.root.findAll(
      (n: ReactTestInstance) => (n.type as unknown as string) === "ActivityIndicator", { deep: true },
    );
    expect(spinners.length).toBe(1);

    await act(async () => { release(); });
  });

  it("cannot be submitted twice", async () => {
    const release = deferredSignIn();
    const t = render();
    fillCredentials(t);
    act(() => { byLabel(t, "Sign In").props.onPress(); });
    act(() => { byLabel(t, "Sign In").props.onPress(); });
    act(() => { inputBy(t, "Your password").props.onSubmitEditing(); });

    expect(mockSignIn).toHaveBeenCalledTimes(1);
    await act(async () => { release(); });
  });
});

describe("forgot password", () => {
  it("asks for the email first rather than sending nothing", async () => {
    const t = render();
    await act(async () => { byLabel(t, "Forgot password?").props.onPress(); });
    expect(mockSendReset).not.toHaveBeenCalled();
    expect(texts(t)).toContain("Enter your email address first");
  });

  it("confirms identically whether or not the account exists", async () => {
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    mockSendReset.mockRejectedValueOnce(
      Object.assign(new Error("Firebase: Error (auth/user-not-found)."), { code: "auth/user-not-found" }),
    );
    const t = render();
    act(() => { inputBy(t, "you@example.com").props.onChangeText("stranger@example.com"); });
    await act(async () => { byLabel(t, "Forgot password?").props.onPress(); });

    expect(alertSpy).toHaveBeenCalledWith(
      "Check your email",
      expect.stringContaining("If an account exists for stranger@example.com"),
    );
    // The failure is logged, never shown.
    expect(texts(t)).not.toMatch(/auth\/|Firebase/i);
    alertSpy.mockRestore();
  });
});
