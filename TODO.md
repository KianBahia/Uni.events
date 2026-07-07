# OnCampus — Implementation Backlog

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

---

## 🔴 High Priority

### Forgot Password — Deep Link Fix
**Problem:** Supabase sends a reset-password email with a URL that currently redirects to `localhost`, which does nothing on a real device. The app needs a custom URL scheme so the link opens the app directly.

**Status:** the URL scheme itself is now in place — `app.json`'s `scheme` is `"oncampus"` (set during the EPFLLife→OnCampus rename), so step 1 below is already done. Steps 2–4 still need doing.

**Implementation steps:**
1. ~~Add a URL scheme to `app.json`~~ — done, already `"oncampus"`.
2. In Supabase Dashboard → Authentication → URL Configuration → **Redirect URLs**, add:
   ```
   oncampus://reset-password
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

### Custom Email Sender
**Problem:** Auth emails (confirmation, password reset) come from `noreply@mail.app.supabase.io`. Should come from an OnCampus address.

**Steps:**
1. Buy a domain (e.g. `oncampus.app`)
2. Sign up at resend.com (free tier: 3,000 emails/month)
3. Verify the domain in Resend and get SMTP credentials
4. In Supabase Dashboard → Authentication → SMTP Settings, enter the Resend SMTP details
5. Update email templates if desired (Supabase Dashboard → Authentication → Email Templates)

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
- [ ] **Permission usage strings.** `app.json`'s `plugins` array only lists `expo-router` and `expo-notifications` — no `expo-image-picker` (used for profile/event photos) or location/maps plugin entry with custom permission text. Without `NSPhotoLibraryUsageDescription`/`NSCameraUsageDescription`/location strings actually present in the built Info.plist, the app can crash on that permission prompt in production.
- [ ] **Real Google Maps API key.** `app.json`'s `android.config.googleMaps.apiKey` is still the literal placeholder `"REPLACE_WITH_GOOGLE_MAPS_API_KEY"` — maps won't work on Android until replaced.
- [x] ~~Account deletion~~ — done, see Recently Completed above.

**Should resolve before submitting:**
- [ ] Create `eas.json` for EAS Build/Submit — doesn't exist yet.
- [x] ~~App naming consistency (EPFLLife → OnCampus)~~ — done, see Recently Completed above.
- [ ] Custom Email Sender (see Medium Priority above) — a review build coming from Supabase's default address looks unpolished.
- [ ] Finish the two Push Notifications backlog items above, or explicitly decide to ship without them for v1.

**Store listing basics (not code):**
- [ ] Privacy Policy + Terms of Service URLs live and reachable.
- [ ] Website (onCampusWebsite) deployed to a public URL for the App Store listing.
- [ ] App icon, screenshots (all required device sizes), description, keywords, support URL.
- [ ] Age rating questionnaire.
- [ ] Export compliance answer in App Store Connect (should be "no"/exempt — standard HTTPS/TLS only, no custom encryption).

**Lower priority / a reviewer might flag:**
- [ ] Consider a "block user" option alongside the existing decline/remove-friend actions — the Friends system lets students search for and add each other by name, and Apple's user-generated-content guidelines sometimes expect a block/report mechanism even without in-app chat.
