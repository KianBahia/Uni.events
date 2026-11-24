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
- **Rebranded from OnCampus to Uni.Events** — the `uni.events` domain was purchased. `app.json` (`name: "Uni.Events"`, `slug: "uni-events"`, `scheme: "uni-events"`, `ios.bundleIdentifier`/`android.package: "events.uni"`), all 6 locale files, every visible brand title (Home/Clubs/Calendar header + sign-in screen), the shared event/club header title, Android notification channel IDs (kept in sync with the `notify-new-event` edge function), AsyncStorage keys (theme preference, notification prefs — existing users' local preferences reset once), and the Nominatim User-Agent. Confirmed via repo-wide search: nothing named OnCampus remains in the codebase. **Not yet renamed** (external, out of code scope): the GitHub repo (`KianBahia/onCampus`) and the Supabase project's display name — both cosmetic and safe to leave, but flagged in case you want them to match.
- **Auth: stayed on Supabase email/password** — a Microsoft Entra ID (Azure AD) OAuth version was trialled and shelved to the **`microsoft-auth`** branch (kept for future SSO work; don't delete). `main` uses email/password: sign in / sign up / forgot-password all on `app/sign-in.tsx` via `useSignInViewModel`. Confirmation + reset emails now send from `noreply@uni.events` (Resend SMTP configured in Supabase). Added the **unsupported-university gate**: on sign-in, `getCurrentUser()` maps the email domain to the `universities` table and creates the profile row; if the domain isn't supported it returns `null`, and the view model signs the user out and shows "Your university is not yet supported. Contact hello@uni.events to get your university added."

---

## 🔴 High Priority

### Forgot Password — Deep Link Fix
**Problem:** Supabase sends a reset-password email with a URL that currently redirects to `localhost`, which does nothing on a real device. The app needs a custom URL scheme so the link opens the app directly.

**Status:** the reset-email **trigger** is done in both places it belongs — the "Forgot Password?" link on the sign-in screen and a "Forgot your current password?" link inside Settings → Edit Profile → Password (for a signed-in user who doesn't remember their current password). Both call `supabase.auth.resetPasswordForEmail()` and show a "check your inbox" confirmation. The URL scheme (`app.json`'s `scheme` = `"uni-events"`) is also in place, so step 1 is done. **What remains is completing the reset from the emailed link** — steps 2–4 below — deferred until the website/domain is configured.

**Implementation steps:**
1. ~~Add a URL scheme to `app.json`~~ — done, already `"uni-events"`.
2. In Supabase Dashboard → Authentication → URL Configuration → **Redirect URLs**, add:
   ```
   uni-events://reset-password
   ```
   Also update the Site URL if needed.
3. Create `app/reset-password.tsx` — a screen that:
   - Reads the `access_token` and `type=recovery` params from the deep link URL
   - Shows a "New Password" + "Confirm Password" form
   - Calls `supabase.auth.updateUser({ password: newPassword })` on submit
   - Redirects to `/(tabs)` on success
4. In `app/_layout.tsx`, handle incoming deep links on launch using `Linking.getInitialURL()` and `Linking.addEventListener` so that if the app is already open, it navigates to `/reset-password` with the token.

**Files to touch:** `app/_layout.tsx`, `app/reset-password.tsx` (new), Supabase Dashboard.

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

### ~~Custom Email Sender~~ — ✅ Done
Auth emails (confirmation, password reset) now send from `noreply@uni.events` via Resend
SMTP configured in Supabase Dashboard → Authentication → SMTP Settings. Domain purchased
and verified. (Optional follow-up: customise the email templates' copy/branding in
Supabase Dashboard → Authentication → Email Templates.)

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
- [x] ~~Custom Email Sender~~ — done, auth emails send from `noreply@uni.events` via Resend SMTP.
- [ ] Finish the two Push Notifications backlog items above, or explicitly decide to ship without them for v1.

**Store listing basics (not code):**
- [ ] Privacy Policy + Terms of Service URLs live and reachable at `uni.events`.
- [ ] Marketing website deployed to `uni.events` for the App Store listing.
- [ ] App icon, screenshots (all required device sizes), description, keywords, support URL.
- [ ] Age rating questionnaire.
- [ ] Export compliance answer in App Store Connect (should be "no"/exempt — standard HTTPS/TLS only, no custom encryption).

**Lower priority / a reviewer might flag:**
- [ ] Consider a "block user" option alongside the existing decline/remove-friend actions — the Friends system lets students search for and add each other by name, and Apple's user-generated-content guidelines sometimes expect a block/report mechanism even without in-app chat.
