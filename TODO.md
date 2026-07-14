# Uni.Events — Implementation Backlog

Items that have been identified and need to be built. Add detail here as new requirements come up.

---

## ✅ Recently Completed

- **Friends System Overhaul** — friend requests (send/accept/decline/remove), Friends screen (grid + search + incoming requests banner), 4-state friend button on public profiles, friends-only attendee visibility on event pages.
- **Profile tab redesign** — BeReal-style stretchy square photo banner (grows on pull-down, no gap), Friends/Clubs/Events-Attended stat row, Add Friends + Edit-pencil row, horizontal friends carousel, separate Settings screen reached via the gear icon.
- **In-app password change** — Edit Profile → Password, with re-authentication before updating.
- **Admin section rework** — Admin Console, club detail, Edit Club, Manage Events, and Add/Edit Event now use the app's shared native header (consistent back arrow/title with the rest of the app instead of a hand-rolled one), refresh-on-focus bugs fixed (edits now show up immediately instead of requiring a full re-entry), and full dark mode support.
- **"Association" → "Club" rename** across all user-facing text (screen titles, buttons, alerts, empty states). Internal identifiers (the `Association` model, `associationRepository`, route segments) intentionally left as-is.
- **Account deletion** — Settings now has a Delete Account button, backed by a new `delete-account` Supabase edge function. Deleting the auth user cascades through all app data (friends, enrollments, subscriptions, admin roles) via the existing `on delete cascade` foreign keys — no extra cleanup code needed.
- **Renamed app from EPFLLife to OnCampus everywhere** — `app.json` (name/slug/scheme/bundleIdentifier/package: `ch.oncampus.app`), all 6 locale files, and the Nominatim API User-Agent string. Confirmed via repo-wide search: nothing named EPFLLife remains.
- **Rebranded from OnCampus to Uni.Events** — the `uni.events` domain was purchased. `app.json` (`name: "Uni.Events"`, `slug: "uni-events"`, `scheme: "unievents"`, `ios.bundleIdentifier`/`android.package: "events.uni"`), all 6 locale files, every visible brand title (Home/Clubs/Calendar header + sign-in screen), the shared event/club header title, Android notification channel IDs (kept in sync with the `notify-new-event` edge function), AsyncStorage keys (theme preference, notification prefs — existing users' local preferences reset once), and the Nominatim User-Agent. Confirmed via repo-wide search: nothing named OnCampus remains in the codebase. **Not yet renamed** (external, out of code scope): the GitHub repo (`KianBahia/onCampus`) and the Supabase project's display name — both cosmetic and safe to leave, but flagged in case you want them to match.
- **Migrated auth to Microsoft Entra ID (Azure AD) OAuth** — replaced the Supabase email/password flow entirely. Students sign in with their existing university Microsoft account; Microsoft owns account creation, passwords, and resets, so the app sends no auth emails. Details: `signInWithMicrosoft()`/`signOut()` in `src/model/authentication/auth.ts` (PKCE flow — `signInWithOAuth({ provider: 'azure', skipBrowserRedirect: true })` → `WebBrowser.openAuthSessionAsync` → `exchangeCodeForSession`), `supabaseClient` now uses `flowType: 'pkce'`, `app.json` scheme changed `uni-events` → **`unievents`** to match the registered Supabase redirect `unievents://`. Sign-in screen rebuilt to a single "Sign in with Microsoft" button (no email/password/sign-up/forgot). University identification reuses the existing `getCurrentUser()` domain→`universities` lookup, and rejects (signs out) accounts whose email domain isn't a supported university. `User` gained an optional `universities` join, surfaced read-only in Edit Profile alongside the read-only email. Change-password screen/hook/route/tests removed (nothing to change — Microsoft owns it). New i18n keys under `signin`/`profile` in all 6 locales. Account deletion kept as-is.

---

## 🔴 High Priority

### Update Supabase redirect URLs before App Store submission
**Problem:** the Microsoft OAuth redirect URLs in Supabase Dashboard → Authentication → URL Configuration are currently set to dev values (`exp://localhost:8081`, `exp://192.168.1.*:8081`) alongside the production `unievents://`. The `exp://` entries are for Expo Go local testing and must be removed/replaced for a standalone build.

**Steps:**
1. Confirm `unievents://` (and `unievents://auth/callback`) are registered — the app's `app.json` scheme is `"unievents"` and the redirect is built via `makeRedirectUri({ scheme: 'unievents', path: 'auth/callback' })`.
2. Set the Site URL to a production value (e.g. `https://uni.events`).
3. Remove the `exp://localhost` / `exp://192.168.*` dev entries once no longer testing in Expo Go.

**Files to touch:** Supabase Dashboard only (no code).

> ~~Forgot Password deep-link screen~~ — **no longer needed.** Auth moved to Microsoft Entra ID OAuth; Microsoft handles password resets, so there is no in-app reset flow to build.

---

## 🟡 Medium Priority

### Push Notifications — New Events (Debug)
**Problem:** Edge function `notify-new-event` is dropping with EarlyDrop. Debug logging was added but the function hasn't been redeployed and tested yet.

**Steps:**
1. `supabase functions deploy notify-new-event`
2. Post a test event as an association admin
3. Check Supabase Dashboard → Edge Functions → Logs for the new log output
4. If the function runs but no push is sent, check that `push_tokens` table has rows and that the Expo push API call is correct.

---

### Push Notifications — Friends Enrolling
**Problem:** Not implemented at all. There is no edge function or webhook for this.

**Note:** now that the Friends system replaced the old one-way follow model, this should key off **friends**, not followers — use `userRepository.getFriends(userId)` (accepted friend requests), not the old `user_follows` table concept, which no longer has any code path.

**Steps:**
1. Create `supabase/functions/notify-friend-enrolled/index.ts`
2. Create a Supabase database webhook: table `event_attendees`, event `INSERT`, target the new function
3. Function logic: given the new enrolment (user_id, event_id), find that user's friends (accepted `friend_requests` in either direction), filter to those with `friendsEnrolling: true` preference, send push to their tokens.

---

### Custom Email Sender
**Status:** ~~Largely obsolete for auth.~~ The Microsoft Entra ID migration means the app sends **no** confirmation or password-reset emails — Microsoft handles all of that. A custom `@uni.events` sender is only needed if we later add app-originated transactional email (e.g. digests, invites), which doesn't exist yet. Deprioritized; revisit only if such a feature is added.

---

## 🟢 Nice to Have / Future

### Calendar Connection
Currently a disabled stub in Settings. Needs `expo-calendar` integration to let users export enrolled events to their device calendar.

### Event Attendee Count / Visibility Toggle for Admins
Allow association admins to mark an event's attendee list as hidden. Even when hidden, attendees can still see which of their own friends are going.

---

## 📱 App Store Submission Checklist

Ordered roughly by how likely each is to actually block review — see conversation history for the full reasoning.

**Will get the app rejected without these:**
- [x] ~~Permission usage strings.~~ — done. `app.json` now has an `expo-image-picker` plugin entry with a custom `NSPhotoLibraryUsageDescription` (camera/microphone permissions explicitly blocked since the app never uses them, only the photo library), plus `NSLocationWhenInUseUsageDescription` for the map's "show my location" feature and matching Android `ACCESS_FINE_LOCATION`/`ACCESS_COARSE_LOCATION` permissions.
- [ ] **Real Google Maps API key.** `app.json`'s `android.config.googleMaps.apiKey` is still the literal placeholder `"REPLACE_WITH_GOOGLE_MAPS_API_KEY"` — maps won't work on Android until replaced.
- [x] ~~Account deletion~~ — done, see Recently Completed above.

**Should resolve before submitting:**
- [ ] Create `eas.json` for EAS Build/Submit — doesn't exist yet.
- [x] ~~App naming consistency (EPFLLife → OnCampus → Uni.Events)~~ — done, see Recently Completed above.
- [x] ~~Custom Email Sender~~ — no longer a blocker; Microsoft Entra ID auth means the app sends no auth emails (see Medium Priority note).
- [ ] Update Supabase OAuth redirect URLs from the `exp://localhost` dev values to production before submitting (see High Priority above).
- [ ] Finish the two Push Notifications backlog items above, or explicitly decide to ship without them for v1.

**Store listing basics (not code):**
- [ ] Privacy Policy + Terms of Service URLs live and reachable at `uni.events`.
- [ ] Marketing website deployed to `uni.events` for the App Store listing.
- [ ] App icon, screenshots (all required device sizes), description, keywords, support URL.
- [ ] Age rating questionnaire.
- [ ] Export compliance answer in App Store Connect (should be "no"/exempt — standard HTTPS/TLS only, no custom encryption).

**Lower priority / a reviewer might flag:**
- [ ] Consider a "block user" option alongside the existing decline/remove-friend actions — the Friends system lets students search for and add each other by name, and Apple's user-generated-content guidelines sometimes expect a block/report mechanism even without in-app chat.
