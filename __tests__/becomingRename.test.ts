import fs from "fs";
import path from "path";

/**
 * Becoming+ is a RENAME of Before+, not a new app.
 *
 * That distinction decides every assertion here. The things a user owns stay
 * exactly where they are — the Firebase project, the EAS project, the Apple
 * team, the local-storage keys — because moving any of them would log people
 * out or orphan their data. What changes is only the app's own bookkeeping:
 * the URL scheme, two strings that still said Before+, and the Android channel
 * and notification ids inherited from Us+.
 *
 * The delicate half is the notification migration, so most of this file is
 * about the two ways it could lose a reminder: cancelling only the new id and
 * leaving the old one firing beside it, or deleting a channel that a pending
 * notification still needs.
 */

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const app = () => JSON.parse(read("app.json")).expo;

/**
 * GoogleService-Info.plist, as key/value pairs.
 *
 * Parsed with a regex rather than a plist library: this is a flat
 * <key>/<string|true|false> document, and the test should not gain a
 * dependency to read four fields out of it.
 */
function plist(): Record<string, string> {
  const raw = read("GoogleService-Info.plist");
  const out: Record<string, string> = {};
  const re = /<key>([^<]+)<\/key>\s*<(string|true|false)\/?>([^<]*)/g;
  for (let m = re.exec(raw); m; m = re.exec(raw)) {
    out[m[1]] = m[2] === "string" ? m[3] : m[2];
  }
  return out;
}
const service = () => read("lib/notificationService.ts");

// ── What must NOT move ──────────────────────────────────────────────────────

describe("the rename keeps everything the user owns", () => {
  it("stays on the before-plus Firebase project", () => {
    // Same backend, same accounts, same data. Renaming the app does not move it.
    expect(read("lib/firebase.ts")).toContain('projectId: "before-plus"');
    expect(plist().PROJECT_ID).toBe("before-plus");
    // The JS SDK and the native config must describe ONE project, or the app
    // would read its data from two places.
    expect(read("lib/firebase.ts")).toContain(`messagingSenderId: "${plist().GCM_SENDER_ID}"`);
    expect(read("lib/firebase.ts")).toContain(`storageBucket: "${plist().STORAGE_BUCKET}"`);
  });

  it("registers the plist against the bundle id this app actually ships", () => {
    // THE defect this guards. For two weeks the plist was registered to
    // com.andrewmckenzie.beforeplus while every build shipped as
    // com.andrewmckenzie.becomingplus, and nothing noticed — the app uses the
    // JS SDK, so the native config sits inert until something reads it. The
    // iOS SDK validates this pair at init, so the day a native Firebase module
    // is added, a mismatch here stops being harmless.
    expect(plist().BUNDLE_ID).toBe(app().ios.bundleIdentifier);
    expect(app().ios.googleServicesFile).toBe("./GoogleService-Info.plist");
    // Registered as an iOS app inside that same project, not a different one.
    const [version, projectNumber, platform] = plist().GOOGLE_APP_ID.split(":");
    expect(version).toBe("1");
    expect(projectNumber).toBe(plist().GCM_SENDER_ID);
    expect(platform).toBe("ios");
  });

  it("keeps the existing EAS project and Apple team", () => {
    expect(app().extra.eas.projectId).toBe("0b55da0a-0cf0-4062-8929-8b1422754db1");
    expect(app().ios.appleTeamId).toBe("CYWN23FXSJ");
    expect(app().owner).toBe("cashawn72");
  });

  it("leaves the legacy local-storage keys alone", () => {
    // Renaming these is how you log everyone out. The inventory keeps them.
    const keys = read("lib/becomingLocalKeys.ts");
    expect(keys).toContain('"beforeplus_user_v5"');
    expect(keys).toContain('"usplus_streak_v1"');
  });

  it("has not been given a new slug yet", () => {
    // Deliberately unresolved: the slug ties this project to its EAS builds,
    // and it is not being changed until that is confirmed safe.
    expect(app().slug).toBe("Before-plus");
  });
});

// ── What was renamed ────────────────────────────────────────────────────────

describe("the app's own names now say Becoming+", () => {
  it("adds the becomingplus scheme without dropping the legacy one", () => {
    // Becoming+ is an UPDATE to the installed Before+ app, so links already in
    // the wild — a home-screen widget placed by an older build, anything a user
    // saved — still say beforeplus://. Registering only the new scheme would
    // break every one of them. Both are declared; the new one is first, so it
    // is the canonical scheme, and the old one keeps resolving.
    const scheme = app().scheme;
    expect(Array.isArray(scheme)).toBe(true);
    expect(scheme).toEqual(["becomingplus", "beforeplus"]);
  });

  it("keeps the shipped identifiers untouched", () => {
    // THE thing that must not change. A different bundle id or package name is
    // not a rename — it is a second app, with no access to the existing users,
    // no TestFlight history and no Play update path.
    expect(app().ios.bundleIdentifier).toBe("com.andrewmckenzie.becomingplus");
    expect(app().android.package).toBe("com.andrewmckenzie.becomingplus");
    // The app group backs the widget's shared storage; it moves only with them.
    expect(app().ios.entitlements["com.apple.security.application-groups"])
      .toEqual(["group.com.andrewmckenzie.becomingplus"]);
  });

  it("shows no Before+ or Us+ text anywhere a user can read it", () => {
    const dirs = ["app", "components", "constants", "lib"];
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(path.join(__dirname, "..", dir), { withFileTypes: true })) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) { walk(rel); continue; }
        if (!/\.tsx$/.test(entry.name)) continue;
        for (const line of read(rel).split("\n")) {
          // Rendered text only: between a JSX '>' and its closing '<'.
          if (/>[^<]*\b(Us\+|Before\+)/.test(line)) offenders.push(`${rel}: ${line.trim()}`);
        }
      }
    };
    dirs.forEach(walk);
    expect(offenders).toEqual([]);
  });
});

// ── The notification migration ──────────────────────────────────────────────

describe("retiring the inherited notification channels", () => {
  it("owns Becoming+ channel ids, and names the user will recognise", () => {
    expect(service()).toContain('DEFAULT: "becoming-default"');
    expect(service()).toContain('GOALS:   "becoming-goals"');
    expect(service()).toMatch(/name: "Becoming\+ goal reminders"/);
    expect(service()).toMatch(/name: "Becoming\+ general"/);
  });

  it("schedules nothing on a usplus channel any more", () => {
    // The only surviving mentions are the legacy list and the legacy id helpers,
    // which exist precisely so the old ones can be cancelled and cleaned up.
    const active = service()
      .split("\n")
      .filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l))       // drop comments
      .filter(l => !/LEGACY_CHANNELS|LEGACY_NID|legacy[A-Z]/.test(l))
      .filter(l => !/^\s{2}(STREAK|MOTIVATION|GOAL|COUPLE_STREAK|COACH):/.test(l))
      .join("\n");
    expect(active).not.toMatch(/usplus/);
  });

  it("cancels the Before+ id alongside the new one, so no reminder doubles up", () => {
    // A scheduler that cancelled only the new id would leave the inherited
    // reminder firing beside its replacement.
    const s = service();
    expect(s).toContain("async function replaceScheduled(");
    expect(s).toMatch(/cancelScheduledNotificationAsync\(NID\[key\]\)/);
    expect(s).toMatch(/if \(legacy\) await Notifications\.cancelScheduledNotificationAsync\(legacy\)/);
    // Every repeating reminder goes through it.
    for (const key of ["REFLECTION", "STREAK", "MOTIVATION", "GOAL", "COUPLE_STREAK", "COACH"]) {
      expect({ key, viaHelper: s.includes(`await replaceScheduled("${key}")`) })
        .toEqual({ key, viaHelper: true });
    }
    // And no scheduler cancels an id by hand any more.
    expect(s).not.toMatch(/cancelScheduledNotificationAsync\(NID\.[A-Z_]+\)/);
  });

  it("cancels both ids for the per-item reminders too", () => {
    const s = service();
    for (const pair of [
      ["challengeAlertId", "legacyChallengeAlertId"],
      ["familyNightId", "legacyFamilyNightId"],
      ["goalReminderId", "legacyGoalReminderId"],
    ]) {
      for (const fn of pair) {
        expect({ fn, present: s.includes(`const ${fn} `) || s.includes(`const ${fn}=`) })
          .toEqual({ fn, present: true });
      }
    }
    expect(s).toContain("await cancelChallengeAlert(challengeId);");
    expect(s).toContain("await cancelFamilyNightReminder(eventId);");
    expect(s).toContain("await cancelGoalReminder(goal.id);");
  });

  it("deletes an old channel only once nothing is scheduled against it", () => {
    // THE failure this guards: deleting a channel a pending notification still
    // targets means that notification silently never appears.
    const s = service();
    const fn = s.slice(s.indexOf("export async function migrateLegacyNotificationChannels"));
    expect(fn).toContain("getAllScheduledNotificationsAsync");
    expect(fn).toContain("legacyStillScheduled");
    expect(fn).toMatch(/if \(legacyStillScheduled\) \{ out\.kept\.push\(channel\); continue; \}/);
    expect(fn).toContain("deleteNotificationChannelAsync");
    // It creates the replacements before removing anything.
    expect(fn.indexOf("ensureChannels()")).toBeLessThan(fn.indexOf("deleteNotificationChannelAsync"));
  });

  it("runs on launch, and cannot break one", () => {
    const layout = read("app/_layout.tsx");
    expect(layout).toContain("migrateLegacyNotificationChannels");
    expect(layout).toContain("<NotificationChannelMigration />");
    // Failure here must never take the app down with it.
    expect(layout).toMatch(/migrateLegacyNotificationChannels\(\)\.catch\(\(\) => \{\}\)/);
  });

  it("leaves the identity reminders on the channel they already had", () => {
    // These were written for Becoming+ and never carried a usplus name.
    expect(read("lib/identityReminderService.ts"))
      .toContain('IDENTITY_CHANNEL = "becoming-identity-reminders"');
  });
});

// ── Legal links ─────────────────────────────────────────────────────────────
//
// Becoming+ and Us+ share one website and one support address, but not one
// privacy policy: the two products collect different data and describe
// different deletion routes, so pointing this app at the Us+ root pages would
// be showing users a policy that does not describe the app they are using.
//
// The root pages still exist and still work — they belong to Us+. That is
// exactly why this needs a test rather than a comment: nothing would visibly
// break if a link regressed to /privacy, and App Review is where it would be
// noticed.

describe("legal links point at the Becoming+ pages", () => {
  const legal = () => read("constants/legal.ts");

  it("uses the /becoming pages for all three", () => {
    expect(legal()).toContain('privacy:       "https://usplus.app/becoming/privacy"');
    expect(legal()).toContain('terms:         "https://usplus.app/becoming/terms"');
    expect(legal()).toContain('deleteAccount: "https://usplus.app/becoming/delete-account"');
  });

  it("never points at the Us+ root legal pages", () => {
    // The specific regression: dropping /becoming from any of these silently
    // lands the user on the Us+ policy, which reads as a working link.
    for (const rootPage of ["/privacy", "/terms", "/delete-account"]) {
      const rootUrl = `https://usplus.app${rootPage}"`;
      expect({ rootPage, present: legal().includes(rootUrl) })
        .toEqual({ rootPage, present: false });
    }
    // Every legal URL in the file sits under /becoming/.
    const urls = legal().match(/https:\/\/usplus\.app[^\s"]*/g) ?? [];
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) {
      expect({ u, scoped: u.startsWith("https://usplus.app/becoming/") })
        .toEqual({ u, scoped: true });
    }
  });

  it("keeps one source of truth, with no link hardcoded past it", () => {
    // settings.tsx and support.tsx both read LEGAL_URLS. A URL written inline
    // anywhere else would not be covered by the rule above.
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(path.join(__dirname, "..", dir), { withFileTypes: true })) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) { walk(rel); continue; }
        if (!/\.tsx?$/.test(entry.name)) continue;
        if (rel === "constants/legal.ts") continue;
        const src = read(rel);
        for (const m of src.match(/https:\/\/usplus\.app\/[^\s"'`]*/g) ?? []) offenders.push(`${rel}: ${m}`);
      }
    };
    ["app", "components", "constants", "lib"].forEach(walk);
    expect(offenders).toEqual([]);
  });

  it("keeps the shared support address", () => {
    // Shared on purpose: one inbox for both apps.
    expect(read("app/support.tsx")).toContain("mailto:support@usplus.app");
  });
});
