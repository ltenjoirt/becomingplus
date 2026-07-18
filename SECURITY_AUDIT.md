# Us+ — Production Security Audit

**Target:** `usplus-v2` — React Native / Expo (SDK 54) / Firebase, ~100,000-user scale assumption
**Scope:** Security only (Firestore rules, auth, functions, key exposure, authorization, storage, secrets, rate limiting, input validation, privilege escalation, replay, dependencies, logging, OWASP MASVS / Mobile Top 10). UI/perf excluded.
**Method:** Static review of the full source tree. Evidence is cited as `file:line`. No code behaviour was changed; three remediation artifacts were added (`.gitignore`, `firestore.rules`, `storage.rules`) and are described at the end.

---

## Verdict

**The application is not safe to run in production in its current state.** The backend has **no access control** (`allow read, write: if true` on both Firestore and Storage), identity is a **self-asserted, enumerable 4-digit code** with no binding to any authenticated principal, and a **paid AI API key is shipped inside the client bundle**. At 100k users this is a full-database breach, mass-impersonation, and unbounded-billing exposure, not a theoretical risk. Everything else is secondary to fixing those.

**Counts:** Critical **8** · High **5** · Medium **6** · Low/Info **5**.

| ID | Finding | Severity | Category |
|----|---------|----------|----------|
| C1 | Firestore rules fully open (`if true`) | 🔴 Critical | Firestore rules / AuthZ |
| C2 | Storage rules fully open (`if true`) | 🔴 Critical | Firestore rules / Insecure storage |
| C3 | Anthropic AI key bundled in client (`EXPO_PUBLIC_`) | 🔴 Critical | Key exposure / Secrets |
| C4 | No binding between Firebase auth uid and `users/{code}` → impersonation | 🔴 Critical | Authentication / AuthZ |
| C5 | Enumerable 4-digit invite codes → mass PII + couple-data harvest | 🔴 Critical | AuthZ / Privacy |
| C6 | Arbitrary pairing / forced-unpair / couple hijack | 🔴 Critical | Privilege escalation |
| C7 | Unauthenticated, unthrottled proxy to paid APIs | 🔴 Critical | Rate limiting / Cost abuse |
| C8 | Unauthenticated push to any user | 🔴 Critical | Replay / Abuse |
| H1 | Sensitive data in unencrypted AsyncStorage | 🟠 High | Insecure storage |
| H2 | `.env` not git-ignored; keys committed alongside source | 🟠 High | Secret management |
| H3 | Identity secrets (codes, names, uid) written to logs | 🟠 High | Logging |
| H4 | No bounds on server-route inputs (amplifies C7) | 🟠 High | Input validation |
| H5 | Client-set privilege/outcome fields (winner, status, flags) | 🟠 High | Privilege escalation |
| M1 | No dependency lockfile / floating ranges / no `npm audit` | 🟡 Medium | Dependencies |
| M2 | Anonymous auth is the only identity (no real accounts/recovery) | 🟡 Medium | Authentication |
| M3 | Prompt injection + unbounded user text into AI prompts | 🟡 Medium | Input validation |
| M4 | Replay / idempotency gaps (push, pairing, game writes) | 🟡 Medium | Replay attacks |
| M5 | Security rules managed by hand, not in IaC/CI | 🟡 Medium | Secret/config mgmt |
| M6 | Key in query string; outbound `openURL` of AI URLs | 🟡 Medium | Data exposure |
| L1 | Firebase config hardcoded (expected; restrict it) | 🔵 Low | Key exposure |
| L2 | Unguarded `JSON.parse` on AI responses | 🔵 Low | Input validation |
| L3 | No XSS / `eval` / WebView sinks (good) | 🟢 Info | — |
| L4 | Inbound deep links not handled (good); outbound `openURL` minor | 🔵 Low | Input validation |
| L5 | Minimal client-side length validation | 🔵 Low | Input validation |

---

## Critical

### C1 — Firestore rules allow the whole internet to read/write/delete everything
**Evidence:** `FIREBASE_RULES.md:20-29` — `match /{document=**} { allow read, write: if true; }`. There are no Cloud Functions (`functions/` does not exist), so **all** authorization would have to be in rules, and there is none.
**Impact @100k:** Anyone with the (public) `projectId` can dump every collection — `users`, `couples/**`, `workloadTasks`, `challenges`, `gameSessions`, `checkIns`, `connection_entries`, `devotionals`, `intimacyCheckIns` — and modify or delete all of it. This exposes intimate relationship data (intimacy check-ins, prayer/reflection notes, connection answers) and permits total data destruction. This is the single most severe issue.
**Fix:** Deploy the provided `firestore.rules` (default-deny + per-couple membership) **together with** the identity migration in C4/F1. Enable **Firebase App Check** enforcement so only attested app builds reach Firestore at all. Manage rules via `firebase.json` + CI (`firebase deploy --only firestore:rules`), not the console (M5).

### C2 — Storage rules allow anyone to read/overwrite/delete all files
**Evidence:** `FIREBASE_RULES.md:11-14` — `match /{allPaths=**} { allow read, write: if true; }`. Photos are written to `profilePhotos/{coupleId}/{userId}/profile.jpg` (`lib/pairingService.ts:88-101`).
**Impact:** All couples' profile photos are publicly enumerable and can be replaced (defacement) or deleted. Uploads are unrestricted → arbitrary content / storage-cost abuse.
**Fix:** Deploy the provided `storage.rules` (couple-member-only, image-only, 5 MB cap) + App Check.

### C3 — Paid Anthropic API key is bundled into the client
**Evidence:** `.env` → `EXPO_PUBLIC_ANTHROPIC_API_KEY=sk-ant-api03…` (a real key). `EXPO_PUBLIC_*` is inlined into the JS bundle by Expo. Called directly from the device in ≥6 places: `lib/claudeService.ts:3,18-23`, `lib/dateItineraryService.ts:10,146`, `lib/marriageJourneyService.ts:120`, `context/DevotionalContext.tsx:185`, `context/CheckInContext.tsx:142`, `app/goal-details.tsx:112`. The code even admits it: `lib/claudeService.ts:1-2` *"In production, proxy these calls through your backend to avoid exposing API keys."*
**Impact @100k:** The key is trivially extracted from any binary and usable for unlimited Anthropic spend on the owner's account, plus it is embedded in 100k installs. Financial and reputational.
**Fix:**
1. **Rotate the key now** (assume it is burned).
2. Move every Anthropic call behind an authenticated server route (same pattern as `app/api/nearby-*+api.ts`), e.g. `app/api/ai+api.ts`, and read the key as `process.env.ANTHROPIC_API_KEY` (**no** `EXPO_PUBLIC_`).
3. On that route: verify a Firebase **ID token** (`Authorization: Bearer <idToken>` → Admin SDK `verifyIdToken`), enforce per-uid rate limits + max input length + max_tokens, and enforce App Check.
4. Delete all client `x-api-key` usages; the client calls your route instead.

### C4 — Identity is self-asserted: no binding between the Firebase auth uid and `users/{code}`
**Evidence:** Anonymous sign-in only logs the uid, never persists it to a doc: `lib/firebase.ts:50-54`. `registerUser` writes `users/{code}` with `{name, code, …}` and **no owner/uid field** (`lib/pairingService.ts:121-137`). Combined with C1, any device can `setDoc(users/{anyCode}, …)`.
**Impact:** Full account takeover / impersonation — overwrite any user's name, photo, push token, priorities; claim any code. Anonymous auth (M2) is cosmetic because rules don't check it.
**Fix (F1 — prerequisite for the rules):** Bind identity to auth. On first launch, stamp `ownerUid = auth.currentUser.uid` on the user doc; make `ownerUid` immutable in rules (see `firestore.rules`). Store the couple's `memberUids: [uidA, uidB]` on the couple doc. Strongly recommend migrating to **real Firebase Auth** (Sign in with Apple / Google / email-link) so accounts are recoverable and not tied to one device; keep anonymous only as a transitional identity.

### C5 — Invite codes are enumerable → mass PII and couple-data harvest
**Evidence:** `generateUniqueInviteCode` (`lib/pairingService.ts:141-158`) = `Math.floor(1000 + Math.random()*9000)` → **9000 total codes**, non-crypto RNG. `coupleId = [a,b].sort().join("_")` (`:8-10`) is derived from two such codes. With open reads (C1), enumerating all 9000 `users/{code}` and all derived `couples/{coupleId}` docs is seconds of work.
**Impact @100k:** With only 9000 codes the space is smaller than the user base (codes must be colliding/reused — a correctness bug too). An attacker harvests every user's name, push token, coupleId, pairing state, priorities, photo URLs, and every couple's intimacy/reflection content.
**Fix:** (a) Enforce App Check so raw enumeration from non-app clients is blocked. (b) Move pairing to a Cloud Function that issues a **single-use, expiring, cryptographically-random pairing token** (≥128-bit) instead of a reusable 4-digit code; the code (if any UX still shows one) becomes a display alias with no read authority. (c) Rules must forbid reading arbitrary `users/{code}` — the provided rules restrict `users` reads to the owner and expose only name/photo via `couples/.../partners`.

### C6 — Arbitrary pairing, forced unpair, and couple hijack
**Evidence:** `pairByCodes` (`lib/pairingService.ts:176-346`) authorizes solely on knowing `theirCode`; its "self-heal" path **force-archives an existing active couple** (`:269-289`) and re-pairs. `unpairByCodes` (`:384-419`) takes `myCode`+`theirCode` with no ownership proof. All are plain client Firestore writes under open rules.
**Impact:** An attacker who enumerates a victim's code can forcibly unpair the victim's real relationship and pair the victim to themselves — a targeted abuse/harassment vector with access to shared intimate data.
**Fix:** All pairing/unpairing becomes a Cloud Function (Admin SDK) that verifies the caller's `ownerUid`, validates a single-use pairing token, and performs the two-doc write atomically. Clients get `couples` create/delete = `false` (already encoded in `firestore.rules`).

### C7 — Unauthenticated, unthrottled proxy to paid third-party APIs
**Evidence:** `app/api/nearby-places+api.ts:318` and `app/api/nearby-events+api.ts:228` — `GET(request)` with **no auth, no rate limit**. Each call fans out to 3 Google Places searches (`nearby-places:208-212`) + Foursquare, or Ticketmaster + Eventbrite. Endpoint URL is derivable from `EXPO_PUBLIC_API_BASE_URL` (`lib/locationService.ts:105-106`).
**Impact @100k:** Anyone can loop these endpoints and drain Google/Foursquare/Ticketmaster/Eventbrite quota → direct billing abuse and denial of the feature for real users.
**Fix:** Require a verified Firebase ID token + App Check on both routes; add per-uid + per-IP rate limiting (e.g. a token-bucket in Firestore/Upstash) and short-TTL caching keyed on rounded coordinates; clamp inputs (H4). Reject requests without a valid token.

### C8 — Any user can push arbitrary notifications to any other user
**Evidence:** `sendConnectionPush` (`lib/pairingService.ts:440-463`) reads *any* user's `expoPushToken` by code and POSTs client-controlled `title`/`body`/`data` to `https://exp.host/--/api/v2/push/send`, with no auth, rate limit, or sender check. Tokens are world-readable (C1) for all enumerable codes.
**Impact @100k:** Mass phishing/spam/harassment push to the entire user base with no pairing required and no attribution.
**Fix:** Remove client push-send entirely. Send via a Cloud Function that (a) verifies the caller, (b) confirms caller and recipient are paired, (c) rate-limits, (d) reads the token server-side (clients can never read another user's token — enforced by the new `users` rules), and (e) uses idempotency keys (M4).

---

## High

### H1 — Sensitive data stored unencrypted in AsyncStorage (no `expo-secure-store`)
**Evidence:** `expo-secure-store` is not used anywhere. Plaintext keys include: `usplus_user_v4` (names, both invite codes, `expoPushToken`, photo URLs, relationship status, coupleId, fitness baselines — `context/UserContext.tsx:159,263`); Firebase anonymous session via `getReactNativePersistence(AsyncStorage)` (`lib/firebase.ts:39-41`); `usplus_checkin_v3` (intimacy/connection/mood + free-text notes — `context/CheckInContext.tsx:197,397`); `usplus_conn_*` (30 days of both partners' intimate answers — `context/ConnectionContext.tsx:272-274,363`); fitness/health (`context/FitnessContext.tsx:462-463`); notifications (`context/NotificationsContext.tsx:72-73`).
**Impact:** On a rooted/jailbroken or backed-up device (and via any local-storage-reading exploit), all of this is recoverable in clear text — highly sensitive for a relationship/intimacy app.
**Fix:** Store the session/identity/token in `expo-secure-store` (Keychain/Keystore). For intimate content caches, either avoid persisting them, or encrypt with a key held in SecureStore. Exclude the app from iOS/Android auto-backup for these keys.

### H2 — `.env` not git-ignored; all keys sit next to the source
**Evidence:** original `.gitignore` listed only `expo-env.d.ts`; `.env` holds `GOOGLE_PLACES_KEY`, `FOURSQUARE_KEY`, `TICKETMASTER_KEY`, and the client Anthropic key. (Not currently a git repo, so latent — but one `git init && git add .` leaks everything.)
**Impact:** Any push to a remote (or shared archive) discloses every key.
**Fix:** **Done** in this audit — `.gitignore` now excludes `.env*`, keystores, service-account JSON, `node_modules`, build output. Additionally: rotate all four keys, move server keys to EAS/hosting secrets, and add a secret-scanner (e.g. gitleaks) to CI. Ship a committed `.env.example` with empty values.

### H3 — Identity secrets written to logs
**Evidence:** `lib/pairingService.ts:144,148,151` (invite codes), `:186,198-209,336` (both codes + coupleId + pairing state), `:122,128,131` (code + real name). `lib/firebase.ts:54` (anonymous uid). `context/UserContext.tsx:280-286,304,313-318,481-504` (codes/pairing on every listener fire). ~187 `console.*` overall.
**Impact:** Names + invite codes are effectively this app's identity secret; they leak to Xcode/logcat/Metro and any device-log capture, and to crash/log aggregators if added later.
**Fix:** Gate all diagnostic logs behind `__DEV__`, and never log codes/names/tokens/uids. Introduce a small redacting logger (`log.debug(...)` that no-ops in production and masks known-sensitive keys). Remove the pairing-flow logs before release.

### H4 — No bounds on server-route inputs (amplifies C7)
**Evidence:** `nearby-places+api.ts:322-325` (`radiusM`, `maxPrice` unclamped; `radiusM` multiplied ×1.5/×2 at `:210-211`), `nearby-events+api.ts:232`. `lat`/`lon` via `parseFloat` reject `NaN` but **accept `Infinity`** (`nearby-places:320-327`) and are interpolated raw into upstream URLs.
**Impact:** Lets an attacker force maximal-radius, maximal-cost queries; `Infinity` produces malformed upstream calls.
**Fix:** Validate/clamp: `lat ∈ [-90,90]`, `lon ∈ [-180,180]`, finite; `radius` clamped to a sane max (e.g. ≤ 50 km); `maxPrice ∈ [1,4]`; reject otherwise with 400. (Category is already a server-side allow-list — good, no SSRF there.)

### H5 — Client-set privilege / outcome fields
**Evidence:** Challenge `winner`/`winnerId`/`status` and couple `status`/`archivedBy` are written directly by clients (`context/ChallengesContext.tsx` completion writes; `lib/pairingService.ts:274-281`); flags like `isTestPartner` (`lib/testPartner.ts:115`). Under open rules these are arbitrary.
**Impact:** Game/challenge outcomes and relationship state can be spoofed to any value; trust in shared state is broken.
**Fix:** Move outcome resolution to server logic (Cloud Function or transactional rules) and validate transitions in `firestore.rules` (e.g. a client may only advance its own progress field, not set `winner`). Never trust client-declared outcomes.

---

## Medium

### M1 — No lockfile, floating versions, no dependency scanning
**Evidence:** No `package-lock.json`/`yarn.lock`; all deps use `^`/`~` (`package.json:10-45`); no `npm audit`/CI. Core versions (expo ~54, RN 0.81.5, firebase ^12.14.0, react 19.1.0) are current — no specific critical CVE flagged — but builds are non-reproducible and auto-adopt new minor/patch releases (supply-chain risk).
**Fix:** Commit a lockfile, pin exact versions for the security-sensitive deps, add `npm audit --audit-level=high` + Dependabot/Renovate to CI, and enable EAS build provenance.

### M2 — Anonymous auth is the only identity
**Evidence:** `lib/firebase.ts:50-54` `signInAnonymously` at boot; no real accounts. Identity is tied to one device's AsyncStorage; loss = lockout, and `auth != null` is not a meaningful authorization boundary (anyone gets an anon token).
**Fix:** Adopt real Firebase Auth (Apple/Google/email-link) for durable, recoverable accounts and a real principal to authorize against (supports C4/F1). Keep anon only as a pre-signup placeholder.

### M3 — Prompt injection + unbounded user text into AI prompts
**Evidence:** User free-text concatenated into prompts without caps/sanitization: `lib/claudeService.ts:55-60,91-99,213-215`, `app/goal-details.tsx:120`. (Output renders only as RN `<Text>` — no XSS.)
**Fix:** After moving AI server-side (C3), cap input length, set conservative `max_tokens`, separate user content from instructions (delimit + treat as data), and add per-uid quotas so a user can't drive cost/abuse.

### M4 — Replay / idempotency gaps
**Evidence:** `sendConnectionPush` has no idempotency key/rate limit (`lib/pairingService.ts:440-463`); pairing and challenge/game completion writes rely on client-computed transitions with no server guard.
**Fix:** Add idempotency keys to push + mutation endpoints; make state transitions server-authoritative (functions/transactions) so replays are no-ops.

### M5 — Security rules/config not in source control or CI
**Evidence:** Rules live only in the Firebase Console (`FIREBASE_RULES.md`); no `firebase.json`; `firestore.indexes.json` exists but rules don't.
**Fix:** Add `firebase.json` referencing `firestore.rules`/`storage.rules`/`firestore.indexes.json` (now in the repo) and deploy via CI (`firebase deploy --only firestore:rules,storage:rules`) with review required.

### M6 — Key in query string; outbound `openURL` of model-generated URLs
**Evidence:** Ticketmaster key in URL query (`nearby-events:62 ?apikey=${key}`) can surface in upstream/proxy logs. `app/date-itinerary.tsx:224` opens an AI-generated `website` URL with no scheme allow-list.
**Fix:** Send provider keys via headers where supported; allow-list `https:`(and `http:`) before `Linking.openURL`, reject other schemes.

---

## Low / Informational

- **L1** — Firebase `apiKey` hardcoded (`lib/firebase.ts:10`). Expected for Firebase (it's an identifier, not a secret). Add HTTP-referrer/app restrictions in Google Cloud Console and rely on rules + App Check for real security.
- **L2** — A few `JSON.parse` of AI text lack try/catch (`lib/claudeService.ts:63,102,136,180,220`) — robustness, not a vuln (others already guard).
- **L3** — ✅ No `WebView`, `dangerouslySetInnerHTML`, `eval`, or `new Function` anywhere. Good.
- **L4** — ✅ No inbound deep-link handler, so no open-redirect/param-injection surface; outbound `openURL` is the only minor item (M6).
- **L5** — Only ~11 `maxLength` props and ~38 `.trim()` calls across the app; user text is mostly written as-is. No XSS in RN, but add length caps to bound storage/prompt bloat.
- ✅ **Positive:** Server API keys are correctly server-only (no `EXPO_PUBLIC_`); the dev "Test Partner" engine is hard-gated on `__DEV__` and collapses to a no-op in release builds (`lib/testPartner.ts`, `context/TestPartnerContext.tsx:67`) — not a production vector (though its writes exploit the same open rules an external attacker already can).

---

## OWASP Mobile Top 10 (2024) compliance

| # | Risk | Status | Findings |
|---|------|--------|----------|
| M1 | Improper Credential Usage | ❌ Fail | C3, C8, H2 |
| M2 | Inadequate Supply Chain Security | ⚠️ Weak | M1 |
| M3 | Insecure Authentication/Authorization | ❌ Fail | C1, C2, C4, C5, C6, H5, M2 |
| M4 | Insufficient Input/Output Validation | ⚠️ Weak | H4, M3, L5 |
| M5 | Insecure Communication | ✅/⚠️ | TLS used throughout; M6 (key in query, openURL) |
| M6 | Inadequate Privacy Controls | ❌ Fail | C1, C5, H1 (intimate data exposed at rest + in transit-authz) |
| M7 | Insufficient Binary Protections | ⚠️ Weak | C3 (secret in binary); no App Check/obfuscation |
| M8 | Security Misconfiguration | ❌ Fail | C1, C2, H2, M5 |
| M9 | Insecure Data Storage | ❌ Fail | H1 |
| M10 | Insufficient Cryptography | ⚠️ Weak | H1 (no at-rest encryption of sensitive caches) |

---

## Remediation roadmap (do in this order)

**P0 — before any further release (days):**
1. **Rotate every key** in `.env` (Anthropic, Google, Foursquare, Ticketmaster) — assume all are compromised. (H2 gitignore already fixed.)
2. **Enable Firebase App Check** (enforced) for Firestore, Storage, and the API routes — single biggest blast-radius reducer for C1/C2/C5/C7/C8.
3. **Deploy locked-down rules** (`firestore.rules` + `storage.rules`) **with** the F1 identity migration (stamp `ownerUid`, couple `memberUids`). Do not deploy rules without the migration or you will lock out the app.
4. **Move the Anthropic key server-side** (C3) behind an authenticated route; delete client `x-api-key` usage.

**P1 — within the next sprint:**
5. Move **pairing/unpairing and push** to Cloud Functions with token verification, membership checks, rate limiting, idempotency (C6, C8, M4); replace 4-digit codes with single-use expiring pairing tokens (C5).
6. Add **auth + rate limiting + input clamping** to the nearby-* routes (C7, H4).
7. Move session/token/identity to **`expo-secure-store`**; stop persisting intimate content in plaintext (H1).
8. **Strip production logs** of codes/names/tokens/uids (H3).

**P2 — hardening:**
9. Real Firebase Auth accounts (M2); server-authoritative game/challenge outcomes (H5); lockfile + `npm audit`/Dependabot (M1); rules/indexes in CI via `firebase.json` (M5); input length caps + `openURL` allow-list (L5, M6); GCP API-key restrictions (L1).

---

## Artifacts added by this audit

- **`.gitignore`** — now excludes `.env*`, keystores, service-account JSON, `node_modules`, and native build output (fixes H2). Commit `.env.example` with blank values.
- **`firestore.rules`** — hardened target ruleset (default-deny + per-couple membership + immutable ownership). **Deploy only with the F1 identity migration** — header documents the prerequisites.
- **`storage.rules`** — hardened target (couple-member-only, image-only, ≤5 MB).

> These rules encode the intended end state. They intentionally will **not** pass against the current client, because the current client does not yet bind identity to auth (C4). Ship them together with the migration, and validate in the Firestore Rules emulator/Playground first.
