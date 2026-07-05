# OnCampus — Implementation Backlog

Items that have been identified and need to be built. Add detail here as new requirements come up.

---

## 🔴 High Priority

### Forgot Password — Deep Link Fix
**Problem:** Supabase sends a reset-password email with a URL that currently redirects to `localhost`, which does nothing on a real device. The app needs a custom URL scheme so the link opens the app directly.

**Implementation steps:**
1. Add a URL scheme to `app.json`:
   ```json
   "scheme": "oncampus"
   ```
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

**Files to touch:** `app.json`, `app/_layout.tsx`, `app/reset-password.tsx` (new), Supabase Dashboard.

---

### Friends System Overhaul
**Problem:** Current system is a one-way follow with no privacy. Anyone can follow anyone and see their events. No friend requests.

**Step 0 — run first in Supabase SQL editor before any code:**
```sql
create table friend_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references users(id) on delete cascade,
  addressee_id uuid not null references users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);
alter table friend_requests enable row level security;
create policy "friend_requests_read" on friend_requests
  for select to authenticated using (requester_id = auth.uid() or addressee_id = auth.uid());
create policy "friend_requests_insert" on friend_requests
  for insert to authenticated with check (requester_id = auth.uid());
create policy "friend_requests_update" on friend_requests
  for update to authenticated using (addressee_id = auth.uid());
create policy "friend_requests_delete" on friend_requests
  for delete to authenticated using (requester_id = auth.uid() or addressee_id = auth.uid());
```

**Files to change (in order):**
1. `supabase/migrations/005_friend_requests.sql` — save the SQL above as a migration file
2. `src/model/user/userRepository.ts` — add FriendshipStatus type + 10 new method signatures
3. `src/model/user/userRepositorySupabase.ts` — implement: sendFriendRequest, acceptFriendRequest, declineFriendRequest, removeFriend, getFriendshipStatus, getFriends, getPendingIncomingRequests, searchUsers, getMutualFriendsCount, getUpcomingEnrolledEvents
4. `src/model/user/userRepositoryLocal.ts` — stub all 10 new methods
5. `src/ui/hooks/useManageFriendsViewModel.ts` — complete rewrite (friends grid + search results + incoming requests banner)
6. `src/ui/hooks/usePublicProfileViewModel.ts` — replace isFollowing with FriendshipStatus
7. `app/settings/manage-friends.tsx` — complete rewrite (2-col grid + horizontal search rows + incoming requests)
8. `app/profile/[userId].tsx` — 4 button states + upcoming events section (friends-only)
9. `app/event-details/[id]/attendees.tsx` — friends-only names, count visible to all
10. `app/(tabs)/settings.tsx` — rename nav label to "Friends"

**UX decisions confirmed:**
- Screen name: "Friends"
- Current friends: 2-column square grid
- Search results: horizontal Instagram-style rows
- Friend count: "X Friends" section header
- Remove friend: explicit "Friends ▾" pill button → confirmation sheet "Remove [Name] as friend? · Remove · Cancel"
- Decline: silent (sender sees button revert to "Add Friend", no notification)
- Pending sent: "Requested" button (greyed, untappable)
- Profile page: avatar + name + mutual friends count + 4-state button + upcoming events (friends-only, locked placeholder for non-friends)
- Attendees: count to all, names to friends only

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

**Steps:**
1. Create `supabase/functions/notify-friend-enrolled/index.ts`
2. Create a Supabase database webhook: table `enrolments`, event `INSERT`, target the new function
3. Function logic: given the new enrolment (user_id, event_id), find all users who follow that user, filter to those with `friendsEnrolling: true` preference, send push to their tokens.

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

### Admin Screens Dark Mode
Admin console screens (`src/ui/screens/admin/`) still use hardcoded `light.*` colors. Low priority since only association admins see them.

### Event Attendee Count / Visibility Toggle for Admins
Allow association admins to mark an event's attendee list as hidden. Even when hidden, attendees can still see which of their own friends are going.

### App Store Submission
- Ensure website (onCampusWebsite) is deployed to a public URL for the App Store listing
- Privacy policy and Terms of Service URLs must be live
- App icon, screenshots, and metadata needed
