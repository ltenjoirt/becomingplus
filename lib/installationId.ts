import AsyncStorage from "@react-native-async-storage/async-storage";

// ─────────────────────────────────────────────────────────────────────────────
// Installation id — a local, private identifier for this install.
//
// Becoming+ does not require an account, an email, a password, a sign-in or a
// pairing code. It still needs a stable key to file a person's data under, and
// this is it: generated once on the device, stored locally, never shown to the
// user, never typed by anyone, and never checked against a server.
//
// ── Why this replaced the account id ─────────────────────────────────────────
//
// The old `generateUniqueAccountId()` probed Firestore up to ten times looking
// for a free id, and threw "Could not generate a unique account id after 10
// attempts." when it could not read — which meant a first launch could fail
// because of the network. That probe was inherited: the id used to be a
// FOUR-DIGIT pairing code that Us+ partners read aloud to each other, where
// collisions were genuinely likely and uniqueness had to be verified.
//
// Nothing reads an id aloud any more, so it can simply be long enough that a
// collision is not a real event: 24 characters from a 36-character alphabet is
// about 2 x 10^37 possibilities. Generating one is arithmetic, not a network
// call, so it cannot fail and cannot block startup.
//
// ── Room for accounts later ──────────────────────────────────────────────────
//
// This is deliberately just a string used as the data root. If Becoming+ later
// adds sign-in, cloud backup or multi-device sync, an account can adopt or
// migrate this id — nothing here forecloses that, and nothing here requires it.
// ─────────────────────────────────────────────────────────────────────────────

const KEY = "becomingplus_installation_id_v1";
const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const LENGTH = 24;

/** Lowercase alphanumeric — the same character class ids have always used. */
export function newInstallationId(): string {
  let out = "";
  for (let i = 0; i < LENGTH; i++) {
    out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return out;
}

export function isInstallationId(value: unknown): boolean {
  return typeof value === "string" && /^[a-z0-9]{10,64}$/.test(value);
}

/** Held in memory so repeated calls in one session cannot produce two ids. */
let cached: string | null = null;

/**
 * This install's id, creating it on first use.
 *
 * Never throws. If storage is unavailable the id is still returned and held for
 * the session — a device that cannot write to disk should still be able to open
 * the app, and losing the id costs the same as a reinstall rather than a crash.
 */
export async function getInstallationId(): Promise<string> {
  if (cached) return cached;
  try {
    const stored = await AsyncStorage.getItem(KEY);
    if (isInstallationId(stored)) {
      cached = stored as string;
      return cached;
    }
  } catch {
    // Fall through and generate — see above.
  }
  const fresh = newInstallationId();
  cached = fresh;
  AsyncStorage.setItem(KEY, fresh).catch(() => {});
  return fresh;
}

/**
 * Adopt an id that already exists.
 *
 * Existing installs already have one under their old name. Claiming it here
 * means the switch to a local id does not orphan a single day of their history.
 */
export async function adoptInstallationId(existing: string): Promise<void> {
  if (!isInstallationId(existing) || cached === existing) return;
  cached = existing;
  AsyncStorage.setItem(KEY, existing).catch(() => {});
}

/** The id if one is already known this session, without touching storage. */
export function peekInstallationId(): string | null {
  return cached;
}

/** Testing only — clears the in-memory cache. */
export function __resetInstallationIdCache(): void {
  cached = null;
}
