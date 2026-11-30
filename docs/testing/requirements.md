# Requirements analysis

**Date:** 2026-11-24. This analysis is based on reading the code at that date: `app/`, `src/`, `supabase/migrations/`, `supabase/functions/` and `TODO.md`. Every later test is traced back to an ID here (R1–R18).

## 1. System under test

**Scope.** Uni.Events is an Expo / React Native app for university club events. Students can:
- browse and search events
- view a calendar
- enrol in events
- subscribe to clubs
- manage friends
- receive push notifications
- manage their account

Club admins manage their clubs' events. App admins manage all clubs. Data comes from in-memory fake repositories (the default, `src/model/db/repositoryFactory.ts:14`) or from Supabase (`EXPO_PUBLIC_USE_LOCAL_DATA=false`).

**Actors**
- **Student:** `users.role = 'student'`.
- **Club admin:** `role = 'association_admin'`, plus a row in `association_admins` for each club they manage.
- **App admin:** `role = 'app_admin'`. Can create clubs and edit any club or event.

**External dependencies**
- **Supabase:**
  - Auth (email/password)
  - Postgres with row-level security (RLS)
  - Storage buckets for images
  - edge functions `delete-account`, `validate-signup` and `notify-new-event`
- **Expo push service** (`exp.host`), which delivers to APNs/FCM.
- **Nominatim** (OpenStreetMap geocoding), used for event locations.
- **react-native-maps**, used for the event map.

## 2. Requirements

**Priority** is risk: the impact of a failure × the likelihood of a defect.
- **H:** security, data loss, or core flows with complex logic.
- **M:** visible but contained failures.
- **L:** cosmetic issues or low likelihood.

Priority sets the order of the test plan: all H requirements are addressed before M, and M before L.

**Test approach abbreviations:**
- **EP / BVA:** equivalence partitioning and boundary value analysis.
- **PBT:** property-based testing.
- **STT:** state-transition testing.
- **Local Supabase:** `supabase start` (Postgres, RLS and edge functions in Docker).

| ID | Requirement (short) | Type | Level | Pri | Approach | Current status |
|---|---|---|---|---|---|---|
| R1 | Event price formatting | Functional | Unit | M | EP/BVA, PBT, fault injection | Covered |
| R2 | Friend-request lifecycle | Functional | Unit | H | STT | Covered (fake); Supabase: 16/25, 9 fail (finding 7); DB-level accept rule F1–F8 (finding 47, fixed in production 29 Nov, screenshots 78–80) |
| R3 | Home search and "For You" filter | Functional | Integration | M | EP over filter × query, ordering rules, PBT; EP/BVA over the end time (finding 48) | Covered: 35/35 (`hooks/filterHomeEvents.test.ts`); past events hidden (finding 48, fixed in code) |
| R4 | Calendar grid and events per day | Functional | Unit | L | PBT, BVA | Covered: grid property + BVA, day-list property, Europe/Zurich local day |
| R5 | Enrolment and friends-only attendee names | Functional | Integration | H | End-to-end flow tests (fakes) | Covered |
| R6 | Admin event form validation | Functional | Unit | M | EP/BVA, PBT round trip (Europe/Zurich) | Covered: all tests pass; findings 23–25 and 30–34 fixed in code (ships with the next app build) |
| R7 | New-event push fan-out | Functional | System | M | Local Supabase + stubbed Expo API | Covered: 22/22 (findings 19–21 fixed in production); O8 open |
| R8 | RLS: university isolation and write rights | Security | System | H | Local Supabase, decision table | Covered: 96/96 (findings 11 and 12 fixed in production); finding 13 open; users self-update U1–U9 (finding 46, fixed in production 29 Nov, screenshots 78–80) |
| R9 | Unsupported email domain rejected | Security | Integration | H | EP over domains, mocked auth; DB trigger test (local Supabase) | Partial: real sign-up passes; finding 1 latent on the trigger, documented (fix deliberately not applied) |
| R10 | Account deletion removes all user data | Security | System | H | Local Supabase, before/after row counts | Covered: D1–D8 and S1–S5 pass (finding 16 fixed in production) |
| R11 | Password change re-authenticates | Security | Integration | M | BVA, mocked auth | Covered |
| R12 | Malformed notification payloads ignored | Robustness | Unit | M | EP/BVA | Covered (automated); Q1 pending manual check |
| R13 | Backend/geocoder failure handled gracefully | Robustness | Integration | H | Fault injection (mocks) at every call site | Covered: findings 44–45 fixed in code |
| R14 | Home filter and calendar render path, 1000 events ≤ 16 ms p95 | Performance | Unit | M | Repeated timing, percentiles, two machines | Covered: finding 35 (calendar 18.81 ms on CI) fixed in code; after: calendar 0.013 ms, first render 0.393 ms locally |
| R15 | Nominatim request rate bounded | Efficiency (measurable) | Unit | M | BVA with fake timers, call counting, sliding-window rate | Covered: all tests pass; findings 26–29 fixed in code (ships with the next app build) |
| R16 | i18n complete across 6 locales | Qualitative | Unit (static) | L | Static analysis (TS AST): key parity, placeholders, used keys, hard-coded literals | Partial: audit written, findings 36–37 open |
| R17 | Dark mode consistent and persisted | Qualitative | System | L | Persistence + system tests, WCAG contrast, colour-literal scan, screenshots | Partial: audit written, findings 38–41 open |
| R18 | Interactive elements have accessibility labels | Qualitative | System | L | Render-based audit of 14 screens, screen-reader pass | Partial: audit written, findings 42–43 open |
| R19 | Reset password from the emailed deep link | Functional | Integration | H | TDD; EP/BVA | Covered |

## 3. Requirement details

**R1: Event price formatting.**
- **Requirement:** `formatEventPrice` returns `"Free"` when `price_type` is `free` or `price_amount` is null. Otherwise it returns `"<currency> <amount>"`, with the amount to exactly 2 decimal places and the currency defaulting to `CHF`.
- **Source:** `src/model/event/Event.ts:26-30`
- **Approach:**
  - EP/BVA: free with an amount, paid with null, 0, 0.005, large values, and a missing currency.
  - PBT: for any finite amount ≥ 0, the output matches `^[A-Z]{3} \d+\.\d{2}$`.
  - Manual fault injection: PR #1 changed `toFixed(2)` to `toFixed(1)`, and 8 tests at 3 levels caught it.
  - Automated mutation testing with Stryker is planned.
- **Justification:** a pure function with clear input classes suits EP/BVA. The format invariant holds for all inputs, which suits PBT.
- **Status:** `__tests__/model/eventUtils.test.ts`, `__tests__/components/EventCard.test.tsx`

**R2: Friend-request lifecycle.**
- **Requirement:** friendship status follows these transitions:
  - none → pending_sent (for the sender) or pending_received (for the recipient)
  - pending → friends on accept
  - pending → none on decline
  - a request sent to someone who already requested you auto-accepts
  - friends → none on remove
  - self-requests, accepting with no pending request, and removing a non-friend are rejected
- **Source:** `src/model/user/userRepositoryLocal.ts:198-260`, `src/model/user/userRepositorySupabase.ts:190-276`, `supabase/migrations/005_friend_requests.sql`
- **Approach:** STT. Build a state table and cover every valid transition, plus every invalid event in each state.
- **Justification:** behaviour depends on the stored request state and on who sent it, which is exactly what a state model makes explicit and lets you exhaust.
- **Status:** covered against the fake.
  - The full STT table (25 cells) is in `__tests__/model/friendRequestStateMachine.test.ts`; the model is in [stt-friend-requests.md](stt-friend-requests.md).
  - Earlier tests are in `__tests__/model/userRepositoryLocal.test.ts` and `__tests__/hooks/useManageFriendsViewModel.test.ts`.
  - **Against the real Supabase repository** on the local stack (24 Nov), using the same table in `__tests__/db/friendRequestStateMachine.supabase.test.ts` (`npm run test:db`): 16 of 25 cells pass. The 9 cells predicted by finding 7 fail, all confirmed and none new, and run as `it.failing`. Details are in [stt-friend-requests.md](stt-friend-requests.md); run 1 is in [evidence/r2-supabase-run1.txt](evidence/r2-supabase-run1.txt).

**R3: Home search and "For You" filter.**
- **Requirement:**
  - With "All Events", the list shows the events whose title or category contains the query, case-insensitively.
  - With "For You", it shows the user's enrolled events first, then non-enrolled events from subscribed clubs.
- **Source:** `app/(tabs)/index.tsx:48-58`
- **Approach:** EP over filter (All / For You) × query (empty / title hit / category hit / no hit), using the local fake repositories.
- **Justification:** the output is determined by a few independent input classes, so a partition cross-product gives systematic coverage with few tests.
- **Status: covered (27 Nov).** `__tests__/hooks/filterHomeEvents.test.ts` tests the pure `filterHomeEvents` (extracted for R14):
  - the **EP cross-product** {All, For You} × {empty, title hit, category hit, case-variant hit, no hit} as one table, with the exact output ids and order;
  - the **For You ordering:** enrolled first (in original order), then non-enrolled events from subscribed clubs; an enrolled event from an unsubscribed club still shows; nothing duplicated; "neither" excluded;
  - a **fast-check property** (seed 20261127, 200 runs): the output is a subset with no duplicates, and All with an empty query is the input unchanged.

  15/15 pass. The screen-level tests in `HomeScreen.test.tsx` (R3 block) remain. Evidence: [evidence/close-r3-r13-red.txt](evidence/close-r3-r13-red.txt).
- **Added 30 Nov (finding 48):** Home shows only events that have not ended. The end is `end_date`, or `start_date` when `end_date` is null; an event is hidden only when its end is before now, so a running event and one ending exactly now are shown; unparseable dates are shown. The Calendar is unchanged. 20 tests in the same file ("F48 Home hides events that have ended"): EP over the end time {past, future, = now} × end source {`end_date`, `start_date`}, the boundary, an unparseable class, each under All and For You, plus a mixed list that checks the query and For You ordering are unchanged. "Now" is pinned with a Date-only fake clock (`test-utils/pinnedDate.ts`). **35/35 pass.** Evidence: [evidence/f48-red.txt](evidence/f48-red.txt), [evidence/f48-green.txt](evidence/f48-green.txt).

**R4: Calendar grid and events per day.**
- **Requirement:**
  - The month grid starts on Monday, has a length that is a multiple of 7, and contains every day of the month.
  - A selected day lists exactly the events starting that day, with enrolled events first.
- **Source:** `src/ui/hooks/useCalendarGridViewModel.ts:68-108`
- **Approach:**
  - PBT over arbitrary (year, month).
  - BVA on February in a leap year, and on months starting on a Monday or a Sunday.
- **Justification:** the grid invariants must hold for every month, which a generator checks far better than hand-picked months. The edges are where off-by-one errors live.
- **Status: covered (25 Nov).** Evidence: [evidence/r4-calendar.txt](evidence/r4-calendar.txt) (17 tests, all passing).
  - **Grid:** a fast-check property over 200 (year, month) pairs (Monday start, whole weeks, every day once, consecutive). BVA on February 2028 (leap, 29 days), February 2027, June 2026 (starts on a Monday: no leading days) and March 2026 (starts on a Sunday: 6 leading days), checking the length, first and last cell, and the number of leading days. These are in `__tests__/hooks/useCalendarGridViewModel.test.ts`.
  - **Day list:** a fast-check property (`…/useCalendarGridViewModel.property.test.ts`, seed 20261125, 200 runs). For random events in March 2026 (about 15% with unparseable dates), a random enrolled subset and a random day, `getEventsForDate` returns exactly the events whose **local** start day is that day, every enrolled event first, with nothing duplicated or lost.
  - **Time zone:** `…/useCalendarGridViewModel.zurich.test.ts` runs in Europe/Zurich, with a guard test. `2026-03-11T23:30Z` (00:30 CET) is listed and gets the enrolled dot on **12 March**, not 11 March; `2026-07-14T22:30Z` (00:30 CEST) on **15 July**, not 14 July. No finding.

**R5: Enrolment and friends-only attendee names.**
- **Requirement:**
  - Enrolling adds the user to the event's attendees exactly once, and unenrolling removes them.
  - The event page names only attendees who are the viewer's friends, excluding the viewer.
- **Source:** `src/model/user/userRepositoryLocal.ts:133-152`, `src/ui/hooks/useEventDetailsViewModel.ts:43-47`
- **Approach:** end-to-end flow tests over the fakes: enrol, view, unenrol, view.
- **Justification:** the behaviour spans the repository, the view model and the screen. A flow test checks they agree, which unit tests of each part cannot.
- **Status:** covered by `__tests__/flows/friendsAttendeeFlow.test.tsx` (16 tests, 24 Nov), plus the earlier `__tests__/flows/enrollmentFlow.test.ts` and `__tests__/screens/EventDetailsScreen.test.tsx`.
  - Partitions covered: friend, non-friend, self, and pending (both directions).
  - Where R5 is silent, the expected outcome was taken from the code: a second enrol is rejected, unenrolling when not enrolled is rejected, both are rejected when logged out, names are sorted alphabetically, and more than two names are summarised as "A, B +N more".

**R6: Admin event form validation.**
- **Requirement:** saving is refused, with a field error, when the title or description is empty or whitespace-only, or when the start date/time is missing or invalid.
- **Source:** `src/ui/hooks/useAddEditEventViewModel.ts:186-189`
- **Approach:** EP/BVA with inputs such as `"  "`, `2026-02-30`, `24:00` and `23:59`.
- **Justification:** this is classic input validation with valid and invalid classes, and the date/time format has sharp boundaries.
- **Status: covered (25 Nov, GREEN).** Findings 23–25 and 30–34 are fixed in code and ship with the next app build. Red tests were written first, on branch `test/r6-r15-event-form`; the RED details are below.
  - **GREEN:**
    - **Dates:** the form now validates dates and times with explicit patterns plus a day-exists check, in the pure module `src/ui/hooks/eventFormDates.ts`. It reads and writes local time both ways, and an untouched date/time pair keeps the exact instant it was loaded from (see O9).
    - **End and price:** an end time before the start, half an end, invalid prices and negative prices are refused with field errors, and a decimal comma is accepted.
    - **Tests:** every test passes as written, except 5 `it.failing` flips (30–34) and an approved timeout on the round-trip property (all 200 cases now run, about 11 s). New describe blocks check the date the admin sees (finding 25), with a temporary-mutant proof that they catch a UTC date, plus Stryker gap tests. Evidence: [evidence/r6-r15-green.txt](evidence/r6-r15-green.txt).
  - **Validation:** `__tests__/hooks/useAddEditEventViewModel.validation.test.ts` (EP/BVA with `it.each`; effect oracle: `createEvent` called or not, and with what).
    - **Passing:** title and description (empty, space, tab/newline refused; `'a'` and `'  a  '` saved, trimmed); all three errors on an empty form; missing date, time or both; valid boundaries saved as the exact instant (`00:00`, `23:59`, leap day `2028-02-29`); and 8 invalid inputs that the parser already rejects.
    - **Red:** `2026-02-30`, `2026-02-31`, `2026-04-31` and `2027-02-29` roll over into the next month (**finding 23**); `24:00` is saved as midnight of the next day (**finding 24**).
  - **Edit round trip:** `__tests__/hooks/useAddEditEventViewModel.editRoundTrip.test.ts` runs in **Europe/Zurich**, through a custom test environment (`test-utils/jestEnvironmentEuropeZurich.js`; its first test proves the zone switched). It's a fast-check property, 200 runs with a fixed seed, plus examples. **Red: finding 25.**
  - **Characterisation (not R6), recorded with `it.failing`:** findings 30–34 (end date, price).
  - **Runtime caveat:** the tests run on Node (V8). Whether **Hermes** (the app's runtime) parses `2026-02-30T10:00:00` and `T24:00:00` the same way is **unverified**: no Hermes VM is available locally (`hermes-compiler/hermesc` reports "does not support -exec"). To check, log `new Date('2026-02-30T10:00:00').toISOString()` in a dev build on a device. Findings 23–24 are certain for V8; on Hermes they're unconfirmed. The fix (validate the fields explicitly, not through `Date` parsing) removes the dependence either way.
  - Evidence: [evidence/r6-r15-red.txt](evidence/r6-r15-red.txt).

**R7: New-event push fan-out.**
- **Requirement:** inserting an event sends one push to each push token of users who:
  - subscribe to the posting club, and
  - have `newEventsFromSubscriptions` enabled.

  The payload is `{ type: 'newEventsFromSubscriptions', eventId, associationId }`. Nobody else receives it.
- **Source:** `supabase/functions/notify-new-event/index.ts:53-135`
- **Approach:** run the function with `supabase functions serve` against a local Supabase, stub the Expo push URL to capture requests, and partition users (subscribed or not, muted or not, with or without a token).
- **Justification:** the logic is a chain of DB queries. Only a real database shows whether the joins and filters select the right recipients.
- **Status: covered (25 Nov, after the findings 19–21 fix).** The test is `__tests__/db/notifyNewEvent.db.test.ts`: 22 tests (18 from R7, plus E7 and X3–X5 from the fix), all passing, in about 2 s. Before the fix it was partial: R7's run 1 is described below.
  - **Setup:** the local stack runs the real function. `EXPO_PUSH_URL` points it at a capture server in the test, and nothing is sent to Expo. The function is called the way the DB webhook would call it.
  - **Recipients and payload are correct.** P1–P6 pass: one push per token of each subscribed user with notifications on (two devices give two pushes); muted users, users without a token, non-subscribers and other clubs' subscribers get nothing. The payload `data`, the `channelId` and the club name in the title are exact.
  - **E1–E3 pass:** no request is sent for a non-insert, for a club with no subscribers, or when every subscriber is muted.
  - **Defects found:**
    - E4 (more than 100 tokens): **finding 20**.
    - E6 (DB error): **finding 21**.
    - X1 and X2 (callers that aren't the webhook can push): **finding 19**.
    - E5 (Expo error tickets) is recorded as **O8**.
  - **The DB webhook is not defined in the repo.** No migration or config creates it; it exists only in the dashboard, as described in `index.ts:15-22`. Locally, nothing calls the function on insert, so whether the production webhook is configured (and the EarlyDrop in `TODO.md`) stays unverified.
  - Evidence: [evidence/r7-run1.txt](evidence/r7-run1.txt), then [evidence/f19-21-green.txt](evidence/f19-21-green.txt) after the fix.

**R8: RLS: university isolation and write rights.**
- **Requirement:** for an authenticated user:
  - users, clubs and events can be read only within their own university;
  - events and clubs can be written only by an admin of that club or an app admin;
  - attendee and subscription rows can be written only by the user they belong to.
- **Source:** `supabase/migrations/002_rls_policies.sql:36,45,55,74-91`, `supabase/migrations/004_app_admin_policies.sql:28-38`
- **Approach:** a local Supabase with one JWT per role, driven by a decision table of role (student / other club's admin / club admin / app admin) × operation (select / insert / update / delete) × own or other university.
- **Justification:** RLS is enforced inside Postgres. Mocks would only test our assumptions about it, while a decision table makes every role/operation combination explicit.
- **Status:** covered: **96 of 96 cells pass** after findings 11 and 12 were fixed (migration 008, 24 Nov; now in production). Finding 13 (X2) is still open. The history follows.
  - **Where:** `__tests__/db/rlsPolicies.db.test.ts` on the local Supabase, with the decision table in [rls-decision-table.md](rls-decision-table.md).
  - **Result:** 87 of 96 cells behave as R8 requires. The 9 that don't run as `it.failing`:
    - finding 11: any university member can create clubs, and events for any club;
    - finding 12: an app admin can read and delete other universities' clubs and events.
  - **Supplementary blocks:**
    - X2 (finding 13): self-enrolment in another university's event is allowed;
    - push_tokens (findings 14 and 15): confirms drift observations O2 and O1;
    - F1–F3: finding 1 is downgraded;
    - anon (N1–N12): passes.
  - **Run 1:** [evidence/r8-rls-run1.txt](evidence/r8-rls-run1.txt).
  - **Client-side checks:** also tested in `__tests__/model/UserPermissions.test.ts` and `__tests__/flows/adminFlow.test.ts`.

**R9: Unsupported email domain rejected.**
- **Requirement:** a user whose email domain is not in `universities` is signed out on sign-in and shown "Your university is not yet supported…". No profile row is created.
- **Source:** `src/model/user/userRepositorySupabase.ts:48-53`, `src/ui/hooks/useSignInViewModel.ts:55-62`, `supabase/functions/validate-signup/index.ts:35-44`
- **Approach:** EP over domains (supported, unsupported, upper-case variant, subdomain, missing `@`) with mocked Supabase auth.
- **Justification:** acceptance depends only on which class the domain falls into, and the case and subdomain classes are where matching bugs hide.
- **Status:** partial. The client gate is covered; the DB trigger is pending.
  - **`__tests__/model/userRepositorySupabase.domainGate.test.ts`** (24 Nov) drives the sign-in view model through the real `userRepositorySupabase` over the mocked client:
    - partitions D1–D8;
    - property P1 (fast-check, seed 20261124, 200 runs): any case variant of a domain gets the same result as its lower-case form. It holds for the client gate.
  - **D7** (trailing whitespace on a supported domain) found finding 9. It was pinned with `it.failing`, then turned into a normal red test and fixed (24 Nov). It is now green.
  - **D8:** the gate only runs on a user's **first** sign-in, when no `users` row exists yet. An existing profile is returned without a domain check, so removing a university from `universities` does not lock out its existing users.
  - **Earlier coverage:** `__tests__/screens/SignInScreen.test.tsx` covers the unsupported message.
  - **DB trigger (27 Nov):** `__tests__/db/domainTrigger.db.test.ts` (local Supabase, db-tests job). The oracle is whether a `public.users` row is created. The trigger `handle_new_user` (`003_auth_trigger.sql`) matches `split_part(email, '@', 2)` to `universities.email_domain` exactly.
    - **Path A, real sign-up (Auth admin API): all 6 pass.** `EPFL.CH` and `Epfl.Ch` are stored lower-cased by GoTrue and get a profile; `'epfl.ch '` is refused by Auth ("invalid format"); `example.com` and `sub.epfl.ch` get no profile.
    - **Path B, the trigger itself** (an `auth.users` insert as postgres, so no GoTrue normalisation): **`EPFL.CH`, `Epfl.Ch` and `'epfl.ch '` get no profile**, while lower case does. This **confirms finding 1 against the real trigger**. It's still latent, because real sign-ups always go through GoTrue. Kept red.
  - **Status:** partial. Finding 1 is documented, not fixed: real sign-up is unaffected (Path A). The 3 Path B rows are `it.failing` (27 Nov), so they flag when the trigger changes. The fix would be one line in a new migration, `v_domain := lower(trim(split_part(NEW.email, '@', 2)));` in `CREATE OR REPLACE FUNCTION public.handle_new_user` (assuming `universities.email_domain` is stored in lower case). It's **deliberately not applied**, to avoid a production schema change for a path no sign-up can reach.

**R10: Account deletion removes all user data.**
- **Requirement:**
  - `delete-account` removes the caller's rows in `event_attendees`, `user_association_subscriptions`, `association_admins`, `friend_requests` (both directions), `users` and `push_tokens` (by cascade), then the auth user.
  - It refuses a request with no `Authorization` header.
- **Source:** `supabase/functions/delete-account/index.ts:21-67`, `supabase/migrations/add_push_tokens.sql:7`
- **Approach:** on a local Supabase, seed a user into every table, invoke the function, and assert 0 rows remain. Add a negative case without a JWT.
- **Justification:** this is a data-protection requirement about what is left in the database, so the evidence has to come from the real database.
- **Status:** covered: D1–D8 (24 Nov) and S1–S5 (25 Nov) pass at DB level. **Finding 16** (Storage photos not deleted) was fixed on 25 Nov and is fixed in production (the `delete-account` function is deployed).
  - **Where:** `__tests__/db/deleteAccount.db.test.ts` calls the real `delete-account` function on the local stack (`/functions/v1/delete-account`, served by `supabase start`).
  - **Independent oracle:** the test discovers, from `pg_catalog`, every foreign key to `public.users` or `auth.users`:
    - **public:** `users.id`, `event_attendees.user_id`, `user_association_subscriptions.user_id`, `association_admins.user_id`, `user_follows.follower_id`/`following_id`, `friend_requests.requester_id`/`addressee_id`, `push_tokens.user_id`;
    - **auth:** `identities`, `sessions`, `mfa_factors`, `one_time_tokens`, `oauth_authorizations`, `oauth_consents`, `webauthn_challenges`, `webauthn_credentials`.

    All are `ON DELETE CASCADE`. The victim and a bystander are seeded into every public table.
  - **Results (all pass):**
    - D1: the victim deletes itself: 200, 0 rows in every discovered table, the auth user gone, and the old password rejected.
    - D2: the bystander keeps every row not shared with the victim.
    - D3: no header gives 401 from the **function's** own check (`Missing Authorization header`).
    - D4: a garbage JWT gives 401 from the **gateway's** `verify_jwt` (`UNAUTHORIZED_INVALID_JWT_FORMAT`).
    - D5: a body naming another user is ignored.
    - D6: the dead token gives 401 from the function's `getUser()` (`Not authenticated`).
    - D7: a sole club admin's deletion leaves the club and its events with **0 admins**.
    - D8: an injected mid-way failure returns 500 naming the step, and a retry completes the deletion.
  - **Tables the function doesn't list:** `user_follows` and `push_tokens` are not in its own delete list. They are removed by the `ON DELETE CASCADE` from `users`; D1 shows 0 rows.
  - **Atomicity:** recorded as observation **O7** (see §6). D8 shows the deletes are not atomic, but a retry completes them.
  - **Storage:** recorded as **finding 16** (see §6). Profile photos in Storage are not deleted. Not tested, because `storage-api` is excluded locally.
  - **Configuration note:** `config.jsonc` sets no per-function `verify_jwt`, so the default (on) applies locally. Production may differ.
  - **Client side:** `__tests__/screens/SettingsScreen.test.tsx` checks that the client calls the function and signs out.

**R11: Password change re-authenticates.**
- **Requirement:** a password change requires:
  - a new password of at least 6 characters;
  - a matching confirmation;
  - successful re-authentication with the old password before `updateUser` is called.
- **Source:** `src/ui/hooks/useChangePasswordViewModel.ts:31-45`
- **Approach:** BVA on length (5 and 6 characters), with Supabase auth mocked to succeed or fail.
- **Justification:** the length rule has a single sharp boundary. Mocking auth isolates the ordering rule: no update without a successful re-auth.
- **Status:** covered by `__tests__/hooks/useChangePasswordViewModel.test.ts` and `__tests__/screens/ChangePasswordScreen.test.tsx`.

**R12: Malformed notification payloads ignored.**
- **Requirement:** tapping a notification whose data is not a valid `UniEventsNotificationData` causes no navigation.
- **Source:** `src/model/notifications/notificationService.ts:37-46`, `app/_layout.tsx:73-74`
- **Approach:** EP/BVA on payload shape: null, non-objects, arrays, a missing or unknown type, and wrongly typed fields.
- **Justification:** the payload is untrusted external input, so the class boundaries of "valid payload" are what must be pinned down.
- **Status: covered (automated); Q1 pending manual check** (finding 10 fully fixed). The cold-start tap (Q1) can't be automated here; its procedure is in "Q1 manual check" under Open questions.
  - **The guard:** covered by `__tests__/model/notificationPayloadGuard.test.ts`.
  - **The wiring** (24 Nov): `__tests__/screens/RootLayoutNotificationTap.test.tsx` renders the root layout and fires the captured tap listener.
    - Partitions N1–N10 and boundaries B1–B3 are green: eventId wins over associationId, and an empty eventId falls through.
    - L1 is green: both listeners are removed on unmount.
    - One oracle checks every push: a single, safe route segment.
  - **B4–B6** (an id containing `..` or `/`) found finding 10. It was fixed test-first on 24 Nov, and they now assert the encoded route, e.g. `/event-details/..%2Fadmin`.
  - **B7–B8** (dot-only ids `..` and `.`) closed the residual gap: they don't navigate.
  - **Open question:** the cold-start tap, below.

**R13: Backend and geocoder failure handled gracefully.**
- **Requirement:** if a Supabase query or a Nominatim lookup fails (HTTP error, network rejection or timeout), the affected screen shows an error or empty state and the app keeps running.
- **Source:** `src/ui/hooks/useEventDetailsViewModel.ts:56-57`, `src/model/event/eventRepositorySupabase.ts:11-20`, `src/model/map/nominatimLocationRepository.ts:11`, `src/ui/hooks/useAddEditEventViewModel.ts:125-127`, `app/(tabs)/index.tsx:24-45` (Home `load()` and `onRefresh`, finding 2)
- **Approach:** fault injection, with the mocked Supabase client and `fetch` returning errors or rejecting, at each call site.
- **Justification:** these failures are rare and hard to trigger for real. Injecting them is the only repeatable way to exercise the error paths.
- **Status: covered (27 Nov, GREEN):** every call site is tested, and findings 44 and 45 are fixed in code (the red tests pass unchanged). Evidence: [evidence/close-r3-r13-green.txt](evidence/close-r3-r13-green.txt). The RED details follow.
  - **Home `load()`:** fixed and covered (`robustness/homeLoadFailure.test.tsx` H1–H6).
  - **`__tests__/robustness/backendFailures.test.tsx`** runs the **real `eventRepositorySupabase`** over the mocked client:
    - with `{ error }`, `getAllEvents` returns `[]` and `getEvent` returns `null` (pass);
    - **Event details:** a query error shows "Event not found", and a network rejection shows "Failed to load event" (pass);
    - **Calendar:** a query error gives an empty calendar (pass). A **network rejection is left unhandled** (finding 44, red): Jest fails the test with the rejection raised from `useCalendarGridViewModel.loadData`.
  - **Nominatim:** HTTP errors and rejections are covered by "R15 errors leave a usable form" (`nominatimRate.test.ts`). A **fetch that never answers** leaves `isLocationSearching` true after 15 s, so there's no timeout (finding 45, red). A new query still works (pass).
  - **Note:** "no unhandled rejection" is enforced by Jest itself, which fails any test that leaves one (shown in run 1; see the harness note in the evidence).

**R14: Filter 1000 events and render the calendar month within one frame.**
- **Requirement:** with N = 1000 events, each of the following completes in ≤ 16 ms at p95 (one 60 fps frame):
  - the Home search and "For You" filter;
  - the calendar month render path: what `app/(tabs)/calendar.tsx` computes on each render. That's `calculateCalendarDays(currentMonth)` (`:31-33`), `getEventsForDate(selectedDate)` (`:36`), and `hasEnrolledEventsOnDate(date)` for **every grid cell** (`:115`). The last is 35–42 calls, each scanning all events and parsing each start date.
- **Source:** `src/ui/hooks/filterHomeEvents.ts`, extracted unchanged on 25 Nov from the `useMemo` at `app/(tabs)/index.tsx:68-79`, which now calls it; and `src/ui/hooks/useCalendarGridViewModel.ts` (`getEventsForDate`, `hasEnrolledEventsOnDate`, `calculateCalendarDays`), as called by `app/(tabs)/calendar.tsx`.
- **Corrected 25 Nov:** this used to cite `useCalendarGridViewModel.ts:110` (`getGroupedEvents`), the "month grouping". That function is **dead code**: `grep -rn getGroupedEvents app src __tests__` finds only its definition (`:110`) and its return (`:131`), so nothing calls it. Measuring it would be meaningless. It's recorded as a code-review note (dead code), not a finding.
- **Approach:** performance measurement:
  - Generate a seeded data set, warm up, then time 200 repeated runs and report p50 and p95.
  - The filter currently lives inside a component's `useMemo`, so it has to be extracted into a pure function or measured through `renderHook`.
- **Justification:** single timings on a shared CI runner are noisy, so the budget is checked on p95 over many runs rather than on one measurement.
- **Status: covered (25 Nov),** after **finding 35** was found and fixed. Every scenario's p95 is within 16 ms on both machines (CI runner after the fix: AMD EPYC 7763, 2 cores, Node 22.23.5, PR #16 commit 6bed178).
  - **Harness:** `npm run test:perf` (`jest.perf.config.js`, alphabetical sequencer), with `__tests__/perf/r14Budget.perf.test.ts` and `r14FirstRender.perf.test.ts`. It also runs in CI's `test` job.
  - **Data:** seeded (`test-utils/perfData.ts`, seed 20261125): 1000 events over 2026, about 30% in June, 5% with unparseable or null dates, 50 enrolled events, 10 of 40 clubs subscribed.
  - **Method:** 20 warm-up runs, then 200 measured; nearest-rank percentiles (`test-utils/percentiles.ts`, unit-tested).
  - **Results, p95 in ms** (budget 16; device-adjusted 4 is information only; [evidence/r14-perf.txt](evidence/r14-perf.txt)):

    | Scenario | Local M4 Pro, before (RED 191cbb0) | CI ubuntu runner, before | Local, after | CI, after |
    |---|---|---|---|---|
    | Home: All, `''` (1000 shown) | 0.008 | passed | 0.008 | 0.016 |
    | Home: All, `'mu'` (410 shown) | 0.044 | passed | 0.080 | 0.102 |
    | Home: For You, `''` (281 shown) | 0.174 | passed | 0.194 | 0.555 |
    | Home: For You, `'mu'` (106 shown) | 0.118 | passed | 0.110 | 0.215 |
    | Calendar render path (June 2026, 283 events, 35 cells) | **8.804** (over 4) | **18.81 (over 16: finding 35)** | **0.013** | **0.052** |
    | Calendar **first render after a data change** (index rebuild + render path) | – | – | **0.393** | **1.044** |

  - **The Home filter didn't change;** its small differences between runs are timing noise.
  - **Speed-up of the calendar render path:** about 680× locally (8.80 → 0.013 ms). Even the worst case, the first render after a data change including the index rebuild from 1000 events, is 0.393 ms (22× faster than before). Every scenario is now within the device-adjusted 4 ms.
  - **Scaling, calendar path p95:**
    - **before:** N = 250 → 2.19 ms, 500 → 4.22, 1000 → 8.59, 2000 → 17.49 (linear: cells × N);
    - **after:** 0.013, 0.012, 0.016, 0.016 (flat: the per-render work no longer depends on N; building the index is O(N), once per data change).
  - **Threats to validity:**
    - **Not the app's runtime.** Node/V8 with JIT isn't Hermes on a mid-range phone, which is likely several times slower; hence the information-only 4 ms view.
    - **One machine isn't enough:** RED passed on the M4 Pro (8.80 ms) and failed on the 2-vCPU CI runner (18.81 ms). Results are only meaningful with the machine named, and CI is the slower, more phone-like reference.
    - **Computation only:** no React rendering, layout or native bridge.
    - **Timing noise** (GC, CPU frequency, other processes) is limited by the warm-up, p95 over 200 runs and `--runInBand`, but not eliminated.
    - **Synthetic data:** seeded and realistic in mix, but real distributions may differ.
  - **O10** (the calendar hot spot) is now finding 35, fixed in code.

**R15: Nominatim request rate bounded.**
- **Requirement:** location search sends no request for queries shorter than 3 characters, and at most one request per 600 ms typing burst. That keeps it within Nominatim's usage limit of 1 request/s.
- **Source:** `src/ui/hooks/useAddEditEventViewModel.ts:117-131`
- **Approach:** BVA on query length (2 and 3 characters) and debounce time (599 and 600 ms), using Jest fake timers and a `fetch` spy to count calls.
- **Justification:** both rules are thresholds, so the interesting cases sit exactly on them. Fake timers make the timing deterministic.
- **Status: covered (25 Nov, GREEN).** Findings 26–29 are fixed in code and ship with the next app build.
  - **GREEN changes:**
    - the minimum length counts non-whitespace characters only;
    - the 600 ms debounce is kept, with a minimum of 1000 ms between request starts;
    - only the latest request may update the suggestions;
    - the timer is cleared on unmount.
  - **The 650 ms typing test now measures** 9 requests in 10 s, at most 1 per 1000 ms window, minimum gap 1300 ms (RED: 17 requests, 2 per window, 650 ms).
  - **One approved timing edit** in the stale-response test; see finding 27.
  - **RED details:** The test is `__tests__/hooks/useAddEditEventViewModel.nominatimRate.test.ts`: fake timers, and a strict `fetch` spy that answers only Nominatim and fails on any other call.
  - **Passing:** length 2 → 0 and 3 → 1; `'abc'` then `'ab'` → nothing sent, suggestions cleared; 599 ms → 0 and 600 ms → 1; a 5-key burst → 1 request, for the last query, 600 ms after the last key; the request shape (host, encoded `Café & Bar`, `limit=5`, `User-Agent`); errors (rejected or HTTP 503) → no suggestions and not searching.
  - **Red:**
    - whitespace counts toward the 3 characters (**finding 26**);
    - the 1 request/s claim is false (**finding 27**);
    - stale responses win (**finding 28**);
    - no cleanup on unmount (**finding 29**).
  - **Reading of the requirement:** "shorter than 3 characters" is taken as meaningful (non-whitespace) characters.

**R16: i18n complete across 6 locales.**
- **Requirement:** `en`, `fr`, `de`, `it`, `es` and `ja` have identical key sets, and user-visible UI text is taken from i18n keys rather than hardcoded.
- **Source:** `src/i18n.ts:8-22`, `src/locales/*/translation.json`
- **Setup:** i18next with `react-i18next` (`src/i18n.ts`); six locales with **139** deep keys each (the old "128" was out of date) and `{{var}}` interpolation. The language comes from the device (`expo-localization`, falling back to `en`).
  - `changeLanguage()` is exported but has **no caller**, so there's no in-app language picker.
  - `AppLanguage.appLanguageFromTag` has **no caller**.
  - Both are dead-code notes for code review; they aren't tested.
- **Measurable oracle (25 Nov, replacing "inspect"):**
  - (a) every locale has exactly `en`'s deep key set;
  - (b) no empty values; values identical to `en` are reported as information;
  - (c) the same `{{placeholder}}` set per key in every locale;
  - (d) every static `t()`/`i18n.t()` key in `app/` and `src/` exists in `en` (unused keys are information);
  - (e) zero hard-coded user-visible literals in `app/` and `src/ui/` outside a commented allow-list (brand, currency code, format hints, example e-mail, URLs).
- **Approach:** static analysis with the TypeScript compiler API (`test-utils/sourceScan.ts`), in `__tests__/i18n/localeCompleteness.test.ts`.
  - It finds JSX text, user-facing props (`placeholder`, `title`, `label`, `*Label`, …), navigator `options` titles and `Alert.alert` texts.
  - **Limits:** only static literals are seen; text assembled in variables isn't.
- **Justification:** completeness is a property of the source files, not of runtime behaviour, so static checks are cheaper and more complete than UI tests. (c) and (d) catch what key parity misses: a raw `{{name}}` or a raw key shown to users.
- **Status: partial (27 Nov): audit written, findings 36–37 open.**
  - (a)–(d) pass: 0 missing or extra keys, 0 empty values, 0 placeholder mismatches, 0 missing keys. 13 keys are used; 126 of 139 are unused.
  - (e) fails: **194 hard-coded literals in 41 files** (finding 36).
  - **The other five locales are 100% identical to English** (finding 37).
  - Evidence: [evidence/r16-r18-red.txt](evidence/r16-r18-red.txt).

**R17: Dark mode consistent and persisted.**
- **Requirement:**
  - With the theme set to light, dark or system, every screen uses theme tokens, with no literal colours that break in the other theme.
  - The choice persists across restarts.
- **Source:** `src/model/store/themeStore.ts`, `src/ui/theme/useThemeColors.ts:17`
- **Approach:**
  - A unit test for persistence through `AsyncStorage`.
  - Review with screenshots of each screen in both themes.
  - A static search for colour literals.
- **Justification:** visual consistency is judged by people, so inspection is the main method. Persistence is behaviour and can be automated.
- **Setup:**
  - palettes `light`, `dark` and `brand` (`src/ui/theme/colors.ts`);
  - `useIsDark`/`useDynamicColors` (`src/ui/theme/useThemeColors.ts`) combine `useColorScheme()` with the zustand store `useThemeStore` (`src/model/store/themeStore.ts`), persisted in AsyncStorage under `@uni-events_theme` and restored in `app/_layout.tsx:34`;
  - Settings has a light/dark `Switch` only (`app/settings/index.tsx:105`).
- **Measurable oracle (27 Nov):**
  - (a) choosing light, dark or system writes it to storage, and a restart restores it; invalid stored values are ignored;
  - (b) with "system", the theme follows the OS scheme when it changes;
  - (c) all three choices can be made in the UI;
  - (d) WCAG 2.x AA contrast for every text/background pair the app uses, in both palettes: 4.5:1 for normal text, 3:1 for large text (≥ 24 px, or ≥ 18.66 px bold: the red brand titles) and UI components (input borders);
  - (e) zero colour literals outside `src/ui/theme/`, except an allow-list (transparent, shadows, black scrims, the EPFL logo);
  - (f) a manual screenshot review.
- **Tests:**
  - `__tests__/theme/themePersistence.test.tsx`;
  - `__tests__/theme/contrast.test.ts`, with 15 pairs × 2 themes; the helper `test-utils/contrast.ts` is unit-tested in `__tests__/testUtils/contrast.test.ts` (black on white = 21:1);
  - `__tests__/theme/hardcodedColours.test.ts`.
- **Status: partial (27 Nov): audit written, findings 38–41 open.**
  - (a) and (b) pass.
  - (c) fails: there's no "System" option (finding 39).
  - (d): 27 of 30 pairs pass. The price text in light is 2.57:1 (finding 40), and the input borders are 1.58:1 in light and 1.74:1 in dark (finding 41).
  - (e) fails: **76 colour literals in 20 files** (finding 38).
- **Manual check (f), for K:** screenshot **Home, Event details, Calendar and Settings**, each in light and in dark. Look for:
  - unreadable or low-contrast text;
  - white cards, or white text, on a dark background;
  - icons or borders that disappear;
  - status-bar contrast;
  - badges or icon tiles with fixed colours (Settings row icons, the price, the "enrolled" badge).

**R18: Interactive elements have accessibility labels.**
- **Requirement:** every pressable element exposes an `accessibilityLabel`, and an `accessibilityRole` where it isn't implied.
- **Source:** `src/ui/**`, `app/**`
- **Measurable oracle (27 Nov):** in every screen the screen tests render, every interactive element has a non-empty **accessible name** and an **`accessibilityRole`**.
  - **Interactive** means a press handler, a button/link/switch/checkbox/tab role, a `TextInput` or a `Switch`.
  - **The accessible name** is the `accessibilityLabel`, else the element's text content. Icon text is ignored, since on a device an icon has no text.
  - **`TextInput`s** may be named by their placeholder, a weaker pass that is counted; their role is implied.
- **Approach changed (27 Nov): a render-based audit,** not lint. `test-utils/a11yAudit.ts` walks the rendered host tree, and `__tests__/a11y/screensAudit.test.tsx` runs it over 14 screens, with one test per screen and the same setup as the screen tests.
  - **Why:** it checks what's actually rendered, including labels and roles that come from props and shared components.
  - **`eslint-plugin-react-native-a11y` would still add** coverage of files and branches the screen tests never render (admin forms, error states) and a cheap CI check. It's planned for the CI tidy-up PR, not installed.
  - A manual VoiceOver/TalkBack pass stays.
- **Justification:** missing labels can be found mechanically. Whether the labels make sense needs a human using a screen reader.
- **Status: partial (27 Nov): audit written, findings 42–43 open.**
  - Of **109** interactive elements on 14 screens, **17 have no accessible name** and **95 have no role**.
  - 11 `TextInput`s are named only by their placeholder.
  - Only Manage friends passes.
- **Findings 36-43 are documented, not fixed:** out of scope for this coursework given the effort (see the estimates); the checks are `it.failing`, so they flag when fixed.
- **Manual check, for K (5 minutes):** with VoiceOver (iOS) or TalkBack (Android), go sign-in → Home → event details → enrol. Note:
  - every control read out as just "button" or with no name;
  - icon-only buttons (back, password eye, settings gear, social links);
  - switches read without their label;
  - anything you can't reach by swiping;
  - focus order that doesn't follow the screen.

**R19: Reset password from the emailed deep link.**

Added 24 Nov as the TDD worked example (TODO.md, "Forgot Password — Deep Link Fix").

- **Requirement:** the screen reached through `uni-events://reset-password` lets a user who has requested a reset email set a new password. The link carries the recovery tokens.
  - **C1:** the link is valid only when the URL carries an access token, a refresh token and `type=recovery`. Otherwise it is invalid. The state follows the route params: a link opened while the app is already running must switch the screen from invalid to the form.
  - **C2:** an invalid link shows "This reset link is invalid or has expired." and no form.
  - **C3:** the new and confirm fields are validated in this order, with no Supabase call on invalid input:
    - an empty field gives "Enter and confirm your new password.";
    - fewer than 6 characters gives "Password must be at least 6 characters." (boundary 5/6, the same rule as R11);
    - a mismatch gives "Passwords do not match."
  - **C4:** on valid input, the recovery session is established from the link's tokens (`supabase.auth.setSession`), then `supabase.auth.updateUser({ password })` is called.
  - **C5:** if establishing the session fails, the screen shows "This reset link is invalid or has expired. Request a new one." No update is attempted and there is no redirect.
  - **C6:** if the update fails, its error message is shown and there is no redirect.
  - **C7:** on success, the user is redirected to `/(tabs)`.
  - **C8:** both reset-email requests (sign-in "Forgot Password?" and Edit Profile → Password) pass `{ redirectTo: 'uni-events://reset-password' }`.
  - **C9:** a signed-out user opening `reset-password` is not redirected to `/sign-in` by the root auth gate, while other routes still are when signed out.
  - **C10** (added 24 Nov, after green): the invalid-link state offers a "Back to sign in" action that navigates to `/sign-in`; the action is not offered when the link is valid. This is needed because C9 exempts `reset-password` from the auth gate, so a signed-out user who opens a bad link from a cold start would otherwise have no way out.
- **Source:**
  - new: `app/reset-password.tsx`, `src/ui/hooks/useResetPasswordViewModel.ts`, `src/ui/navigation/authGate.ts` (gate logic extracted from `app/_layout.tsx:93-97`)
  - changed: `src/ui/hooks/useSignInViewModel.ts:93`, `src/ui/hooks/useChangePasswordViewModel.ts:65`
- **Assumptions** (from the code and supabase-js 2.107):
  - **A1:** the client uses the implicit flow. No `flowType` is set, and auth-js defaults to `'implicit'` (`node_modules/@supabase/auth-js/dist/main/GoTrueClient.js:24`). So after verifying the email link, Supabase redirects to `uni-events://reset-password#access_token=…&refresh_token=…&expires_in=…&token_type=bearer&type=recovery`.
  - **A2:** `detectSessionInUrl` is `false` (`supabaseClient.ts`), so the app must parse the URL itself and call `setSession({ access_token, refresh_token })`.
  - **A3:** a failed or expired link arrives as `#error=access_denied&error_code=otp_expired&error_description=…`, and is treated as invalid.
  - **A4:** parameters are read from the fragment, with the query string as a fallback. A PKCE link (`?code=…`) is treated as invalid, because it would need a PKCE client and `exchangeCodeForSession`.
  - **A5 (corrected 24 Nov, before green):** the screen reads the link from Expo Router's route params.
    - **Where the link is:** Expo Router puts the URL fragment under `useLocalSearchParams()['#']` and the query values under their own keys (`node_modules/expo-router/build/fork/getStateFromPath-forks.js:374`). The screen turns these into the view model's input, and the view model stays a pure, URL-based unit.
    - **The original assumption was wrong:** it said Router doesn't expose the fragment, so the screen should use `expo-linking`'s `useURL()`.
    - **Why it would have failed:** `useURL()` starts as `null` and only ever reads the launch URL (`node_modules/expo-linking/build/Linking.js:126-137`). So a reset link opened while the app is already running would never reach the screen, which would wrongly show "invalid or expired".
    - **How it was found:** by reading the library source before the green phase. The screen test was corrected in a separate red commit, and test U6 pins the already-running scenario.
  - **A6:** the session is established on submit, not on opening the link. A token that expires in between (the default lifetime is 1 h) surfaces as the C5 error.
  - **A7:** `uni-events://reset-password` must be added to Supabase's allowed Redirect URLs. This is a dashboard step (TODO.md step 2), outside the code and not testable here. **Manual step, still to do:** Supabase Dashboard → Authentication → URL Configuration → Redirect URLs → add `uni-events://reset-password`. Until then, Supabase falls back to the Site URL and the email link won't open the app.
  - **A8:** the root layout's auth gate currently sends every signed-out user to `/sign-in`, which would make the link unreachable from a cold start. C9 covers this through the extracted pure function `getAuthRedirect`, which `_layout.tsx` will call.
- **Approach:** TDD, red then green. EP over link states: valid in the fragment, valid in the query, no URL, no parameters, wrong type, missing refresh token, error redirect, and PKCE code. EP/BVA over the fields: empty, 5 and 6 characters, mismatch, and the order of checks. EP over route × session for the gate. Supabase auth is mocked.
- **Justification:**
  - Writing the tests first fixes the expected behaviour, including the token-parsing assumptions, before any code exists.
  - Link states and fields are clear input classes with a sharp length boundary.
  - Extracting the gate makes C9 testable without a Supabase session.
- **Status:** covered: C1–C10 are all green (24 Nov). C10 was added after the first green and went through its own red/green cycle: U7 was red, then green; U8 guards against the button showing on a valid link.
  - **Tests:** all 42 tests in the 5 R19 files pass:
    - `__tests__/hooks/useResetPasswordViewModel.test.ts`: 17
    - `__tests__/screens/ResetPasswordScreen.test.tsx`: 6
    - `__tests__/hooks/passwordResetRedirect.test.ts`: 2
    - `__tests__/navigation/authGate.test.ts`: 8
    - `__tests__/hooks/useChangePasswordViewModel.test.ts`: 9
  - **History:** the 32 tests that were red before the implementation (red commits, then the A5 correction) are now green.
  - **Outside automated tests:** A7 (the dashboard redirect URL) is a manual configuration step.

## 4. Coverage of the requirement space

**By type**

| Type | Count | IDs |
|---|---|---|
| Functional | 8 | R1–R7, R19 |
| Security | 4 | R8–R11 |
| Robustness | 2 | R12, R13 |
| Measurable quality | 2 | R14, R15 |
| Qualitative | 3 | R16–R18 |

**By level**

| Level | Count | IDs |
|---|---|---|
| Unit | 8 | R1, R2, R4, R6, R12, R14, R15, R16 |
| Integration | 6 | R3, R5, R9, R11, R13, R19 |
| System | 5 | R7, R8, R10, R17, R18 |

**By status**

| Status | Count | IDs |
|---|---|---|
| Covered | 15 | R1, R2 (against the fake), R3, R4, R5, R6, R7, R8, R10, R11, R12 (automated; Q1 manual), R13, R14, R15, R19 |
| Partial | 4 | R9 (finding 1, latent, documented), R16, R17, R18 (36–43, documented) |
| Untested | 0 | – |

The biggest gap is the H-priority security requirements: none of R8, R9 or R10 has database-level evidence today.

## 5. Limitations of this approach

- **Real push delivery.** We can't test APNs/FCM delivery or on-device display. R7 stops at the Expo push API boundary. `TODO.md` also reports that `notify-new-event` drops in production (EarlyDrop), which no test here can reproduce.
- **Supabase in CI.**
  - CI runs against the in-memory fakes only. R7, R8 and R10 need a local Supabase (Docker); until that runs in CI, they are checked locally and their evidence is recorded by hand.
  - The fakes can drift from the Supabase implementations, and a test that passes on a fake proves nothing about the real repository.
- **Timing.**
  - R14 is measured in Node/Jest, both locally and on the GitHub Actions runner, not on a phone.
  - Runner timing is noisy, hence p95 over repeated runs.
  - Even so, the numbers show relative cost and regressions, not real device frame times.
- **Subjective qualities.** For R17 and R18, inspection and linting find defects but can't show the app is pleasant or usable. Usability studies with real users are out of scope.
- **Third-party services.** Nominatim and maps are never called live, to avoid rate limits and flaky tests. A change in Nominatim's response format would go unnoticed.
- **Deliberately not tested:**
  - **Image upload/storage and the native share sheet.** They are platform-bound and hard to automate. Risk: an upload regression goes unseen until manual use.
  - **The password-reset deep link and the "friends enrolling" notification.** Both are unimplemented (`TODO.md`), so there is nothing to test yet. Risk: low now, but they need requirements once they are built.
  - **Withdrawing a sent friend request.** The app has no such feature (finding 8), so there is no requirement and no test. Risk: users can't undo a mistaken request. This is a product gap rather than a testing gap.

## 6. Findings during analysis

These issues were found by reading the code. They are inspection results to reuse in the code review.

1. **Domain matching is inconsistent between client and database.**
   - `getCurrentUser` lowercases the email domain (`userRepositorySupabase.ts:48`), and so does `validate-signup`.
   - The `handle_new_user` trigger compares `split_part(email, '@', 2)` case-sensitively (`003_auth_trigger.sql:21`).
   - So a mixed-case email can be treated differently by the two paths. This affects R9.
   - **Evidence (24 Nov):** R9's case property P1, run against a case-sensitive model of the trigger, fails. fast-check shrinks the counterexample to `epfl.cH` ([evidence/r9-property-vs-case-sensitive-model.txt](evidence/r9-property-vs-case-sensitive-model.txt)). The same property holds for the client gate.
   - **Confirmed against the real trigger (27 Nov, R9 DB test, Path B):** an `auth.users` row with `EPFL.CH`, `Epfl.Ch` or `'epfl.ch '` gets **no** profile, while `epfl.ch` does. Sign-up through Auth is unaffected (Path A), so it stays latent.
   - **Decision (27 Nov): documented, not fixed.** The fix would be one line in a new migration, `v_domain := lower(trim(split_part(NEW.email, '@', 2)));`, and is **deliberately not applied**. The 3 Path B rows are `it.failing` with the comment "finding 1 (latent): …", so they flag if the trigger is ever fixed.
   - **Downgraded to latent (24 Nov, R8 block F1–F3 on the local Supabase).** Creating users through the auth admin API with `…@EPFL.CH` and `…@Epfl.Ch` stores the email as `…@epfl.ch`, because Supabase Auth (GoTrue) lower-cases emails, so `handle_new_user` matched EPFL in all three cases. The trigger is still case-sensitive, but it can only be hit by rows written to `auth.users` without going through Auth. No fix is needed for sign-up; it is recorded for completeness.
2. **The Home screen has no error handling.**
   - `load()` in `app/(tabs)/index.tsx:24` awaits several repository calls with no `try/catch`.
   - A rejected promise there is unhandled, rather than shown as an error state. This affects R13.
   - **Fixed 24 Nov** (R13 Home load, TDD red then green). Failures now show "Failed to load events" with Retry. The refresh spinner always stops. If only the per-user data fails, the events still show.
3. **Hardcoded strings bypass i18n.** All 6 locale files have the same 128 keys, but only 11 UI files use `t()`. Many visible strings are hardcoded English (e.g. `"Search…"`, `"For You"`, `"All Events"` in `app/(tabs)/index.tsx`). This affects R16.
4. **Accessibility labels are almost absent.** There is 1 `accessibilityLabel` (`app/(tabs)/profile.tsx:138`) across 63 `Pressable`/`TouchableOpacity` uses, and 0 `accessibilityRole`. This affects R18.
5. **Literal colours.** There are 58 occurrences of literal white or black colour values (`'#fff'`, `'#000'`, `'#FFFFFF'`, `'white'`, `'black'`) in `src/ui` and `app`. Each is a candidate for a dark-mode inconsistency. This affects R17.
6. **The "declined" state is unreachable.**
   - The schema allows `status = 'declined'` (`005_friend_requests.sql`).
   - `sendFriendRequest` handles a `declined` row in both repositories.
   - But `declineFriendRequest` deletes the row in both the fake and Supabase repositories, so `declined` is never written.
   - The branch is dead code, and the state model in R2 has no `declined` state in practice.
7. **The Supabase friend-request repository accepts 9 invalid actions (a defect against R2).** Found during the R2 state-transition analysis, 24 Nov ([stt-friend-requests.md](stt-friend-requests.md)).
   - **Cause:** `acceptFriendRequest`, `declineFriendRequest` and `removeFriend` in `userRepositorySupabase.ts:228-265` filter with `.eq(...)` and return `{ success: true }` even when 0 rows match.
   - **Effect:** accepting with no incoming pending request, declining with nothing to decline, and removing a non-friend all report success. There are 9 cells (S0-E3/E4/E5, S1-E3/E4/E5, S2-E5, S3-E3/E4).
   - **Why it's a defect:** R2 requires these to be rejected, and the local fake does reject them.
   - **Also:** the logged-out message differs: `'Not authenticated'` in Supabase vs `'No user is currently logged in'` in the fake.
   - **Effect on testing:** tests that pass against the fake don't show the production behaviour (see the fakes-drift limitation).
   - **Confirmed on the local database, 24 Nov.** The same R2 table, run against the real `userRepositorySupabase`, fails in exactly the 9 predicted cells: S0-E3, S1-E3, S3-E3, S0-E4, S1-E4, S3-E4, S0-E5, S1-E5 and S2-E5. No other cell fails.
     - **What failed:** in each one, only the result failed (`{ success: true }`). The rows were unchanged, because the update or delete matched 0 rows through the repository's own `.eq` filters, and the repository reports that as success.
     - **What did not happen:** no RLS denial or database error was hidden.
     - Evidence: [evidence/r2-supabase-run1.txt](evidence/r2-supabase-run1.txt) and the table in [stt-friend-requests.md](stt-friend-requests.md).
8. **There is no way to withdraw a sent friend request (a missing feature).**
   - Once A has sent a request (S1), neither `declineFriendRequest`, which only handles incoming requests, nor `removeFriend`, which only handles accepted friendships, removes it. No other API does.
   - R2 doesn't require withdrawal, so this is not a defect against R2. It is a gap in the feature, recorded for the product backlog.
9. **The sign-in domain gate doesn't trim the domain (a defect against R9).** Found 24 Nov by partition D7.
   - **Cause:** `getCurrentUser` (`userRepositorySupabase.ts:48`) lower-cases but doesn't trim the email domain.
   - **Effect:** an auth email with surrounding whitespace (`alex@epfl.ch `) misses the `universities` row, and a supported user is rejected and signed out.
   - **Severity:** low. The sign-in view model trims the typed email, and Supabase Auth validates email format, so it needs a stored auth email with whitespace.
   - **Fixed 24 Nov**, test-first: D7 was first pinned with `it.failing`, then the red commit made it a normal failing test, then the green commit fixed it. `getCurrentUser` now trims the auth email once, before deriving the domain, the stored profile email and the display-name fallback. D7 passes.
10. **A push-notification payload can steer navigation to unintended routes (path injection; a defect against R12).** Found 24 Nov by boundary cases B4–B6.
   - **Cause:** `app/_layout.tsx:75-80` puts `eventId` and `associationId` into the route unencoded: `router.push(`/event-details/${data.eventId}`)`.
   - **What is pushed today:**
     - `eventId: '../admin'` → `/event-details/../admin`
     - `eventId: '1/attendees'` → `/event-details/1/attendees`
     - `associationId: '../admin'` → `/association/../admin`

     The payload guard only checks that the ids are strings.
   - **Threat model and severity: low to medium.** Exploiting this needs the ability to send a push to the user's Expo push token, which means our own `notify-new-event` function, or anyone who has obtained the token. It doesn't need app access.
     - **Impact:** after tapping, the user is navigated to a different screen inside the app.
     - **Client-side permission checks:** only the admin console's club list is filtered by role (`useSelectAssociationViewModel`). Deeper admin routes don't check permissions on the client, so a crafted path could open one.
     - **Writes:** these still rely on Supabase RLS (R8), which isn't yet verified at the database level.
     - **Not verified:** how Expo Router resolves `..` on a device.
   - **Suggested fix (for a TDD cycle):** `encodeURIComponent` the id, or reject ids that don't match the id format.
   - **Fixed 24 Nov**, test-first (branch `fix/notification-route-encoding`).
     - **Red:** B4–B6 were changed from `it.failing` to normal tests asserting the encoded route.
     - **Green:** `app/_layout.tsx` now wraps both ids in `encodeURIComponent`, giving `/event-details/..%2Fadmin`, `/event-details/1%2Fattendees` and `/association/..%2Fadmin`. Each stays a single route segment.
   - **Residual gap: fixed 24 Nov**, test-first, in the same PR. `encodeURIComponent` leaves `.` and `..` unchanged, so B7 (`eventId: '..'`) and B8 (`eventId: '.'`) were added red; they pushed `/event-details/..` and `/event-details/.`. In green, the layout skips any dot-only id, the same way it already skips an empty id, so these cases no longer navigate.
   - **Finding 10 is fully fixed.**

11. **Any member of a university can create clubs, and create events for any club (a defect against R8).** Found 24 Nov by the R8 decision table ([rls-decision-table.md](rls-decision-table.md)).
   - **Cause:** `associations_write_if_admin` and `events_write_if_association_admin` (`004_app_admin_policies.sql:28-38`) are `FOR ALL` policies. On INSERT, Postgres evaluates only their `WITH CHECK (university_id = get_my_university_id())`, so `is_association_admin`/`is_app_admin` are never checked on insert.
   - **Cells:**
     - associations INSERT own by a student, a club admin and another club's admin (R8 and D2: app admin only);
     - events INSERT own by a student and by another club's admin.
   - **Threat model and severity: medium-high.**
     - **Who:** any signed-in user. They need only the public anon key shipped in the app and their own session, calling the REST API directly; the UI hides these actions, but the API doesn't.
     - **What they gain:** they can create fake clubs in their university and post events under **any** club, impersonating it. Once push delivery works (finding 15), `notify-new-event` sends those events to the club's subscribers.
     - **Limit:** they can't write to other universities.
   - **Fixed in production (fixed on 24 Nov)**, together with finding 12 (TDD on branch `fix/admin-write-policies`).
     - **The fix:** migration `supabase/migrations/008_fix_admin_write_policies.sql` replaces the `FOR ALL` write policies with separate INSERT, UPDATE and DELETE policies, all `TO authenticated`. Every one is pinned to the actor's own university and requires club admin or app admin; creating a club is app-admin only; and an event's club must belong to the event's university.
     - **Verified:** the 9 cells pass. A per-cell comparison with run 1 shows that no other cell, anon case or X1 changed (evidence: [f11-12-red.txt](evidence/f11-12-red.txt) → [f11-12-green.txt](evidence/f11-12-green.txt)).
     - **App regression check:** every club and event write in the app still passes 008. Club create is reached only by app admins (`canAddAssociation`); club edit and delete, and event create, edit and delete, are reached by the club's admin or an app admin; and payloads set `university_id` from the current user.
     - **Drift:** the local fake repositories (`associationRepositoryLocal`, `eventRepositoryLocal`) enforce **no** permissions at all, so tests on the fakes can't catch permission bugs. That is covered by these DB tests.
     - **In production:** migration 008 has been applied to the real project.
12. **An app admin can read and delete other universities' clubs and events (a defect against R8 isolation).** Found 24 Nov by the R8 decision table.
   - **Cause:** the same `FOR ALL` policies have `USING (… OR is_app_admin())`. `USING` governs SELECT and DELETE (and the read side of UPDATE) with no university condition. `WITH CHECK` blocks only the new row of INSERT and UPDATE, so cross-university UPDATE is denied (`42501`), but SELECT and DELETE are not.
   - **Cells:** associations SELECT and DELETE other by the app admin; events SELECT and DELETE other by the app admin.
   - **Fixed in production (fixed on 24 Nov)** by migration 008, together with finding 11 (see above): the write policies no longer grant SELECT, and DELETE is pinned to the own university. Fixed in production: migration 008 is applied.
   - **Threat model and severity: medium.** This needs an `app_admin` account, a small trusted group. But a compromised or mistaken app admin of one university can delete another university's clubs, and through the cascade their events and attendance. That breaks the per-university separation the rest of the schema enforces.
13. **A user can enrol in an event of another university (a defect against R8 isolation).** Found 24 Nov by case X2.
   - **Cause:** `attendees_insert_own` (`002_rls_policies.sql:74-76`) checks only `user_id = auth.uid()`, and the foreign key to `events` is checked without RLS, so an invisible event can be referenced.
   - **Threat model and severity: low.**
     - **Who and what it takes:** the user needs the event's UUID, which isn't readable across universities.
     - **Effect:** an extra attendee row on a foreign event, which inflates counts. The user can still delete their own row.
14. **Push tokens are readable by every user, and anonymously (a defect; drift observation O2 confirmed).** Found 24 Nov by cases P1 and P2.
   - **Cause:** the `push_tokens` policy "Service role reads all tokens" (`006_add_push_tokens.sql`) is `FOR SELECT USING (true)` with no `TO` role, so it applies to `anon` and `authenticated`. The service role bypasses RLS anyway, so the policy isn't needed for the edge function.
   - **Threat model and severity: high.**
     - **Who:** anyone holding the public anon key, which ships in every app bundle.
     - **What they get:** every user's Expo push token, together with its `user_id`.
     - **What they can do with it:** send arbitrary pushes to all users through Expo's push API, unless Expo push security (access tokens) is enabled. That satisfies finding 10's precondition, "can send to the user's push token", for everyone.
     - **Note:** today the table holds no app-written tokens, because of finding 15. So the exposure only becomes real once finding 15 is fixed, and the two must be fixed together.
   - **Fixed in production (fixed on 24 Nov, together with finding 15).** TDD on branch `fix/push-tokens`: a refactor, then red, then green.
     - **The fix:** migration `supabase/migrations/007_fix_push_tokens.sql` drops the policy. The edge function uses the service-role key, which bypasses RLS, so it is unaffected.
     - **Verified:** DB tests P1 and P2 now pass (evidence: [f14-15-red.txt](evidence/f14-15-red.txt) → [f14-15-green.txt](evidence/f14-15-green.txt)).
     - **Fixed in production:** the project owner applied migration 007 to the real Supabase project. These tests never touch it.
15. **The app never stores a push token: the save is rejected and the error is ignored (a defect; drift observation O1 confirmed).** Found 24 Nov by case P3.
   - **Cause:** `app/_layout.tsx:64` upserts `{ token, platform, updated_at }` without `user_id`. RLS (`auth.uid() = user_id`) rejects it with `42501 new row violates row-level security policy for table "push_tokens"`, and the app doesn't check the result.
   - **Severity: high, but functional rather than security.** Push notifications can't reach any user, because `notify-new-event` finds no tokens. This explains TODO.md's "check that `push_tokens` table has rows". It is the same silent-failure pattern as finding 7.
   - **Fixed in production (fixed on 24 Nov)** (TDD, branch `fix/push-tokens`).
     - **Refactor:** the save was extracted to `src/model/notifications/pushTokens.ts` (testability change #4).
     - **`savePushToken`:** now sends `user_id` from the signed-in user, does nothing when signed out, and returns and logs failures (`console.warn`).
     - **When it runs:** `app/_layout.tsx` saves on every signed-in user id: on launch with a session, and after a sign-in or account switch. It no longer runs only once on mount.
     - **Verified:** CI tests T1–T4 and DB test P3 pass.
     - **Fixed in production:** the app change is in production together with migration 007 (finding 14).
   - **Edge case, the same device with a different user.** The token is unique, and RLS stops user B from updating user A's row, so B's save would fail and A's notifications would keep reaching the device.
     - **Fix:** the Settings "Sign Out" first calls `removePushToken()`. That deletes the token saved in this app session for the signed-in user, from memory, with no token or permission call. Then B's save owns the token.
     - **Verified:** CI T4 and T5, and DB test P4.
     - **Accepted residual risk:** if a user never signs out (for example, the app is reinstalled, or the session expires), the token stays with them. The next user's save then fails, now with a logged warning, and they get no pushes on that device until the old row is removed. Closing this would need a `SECURITY DEFINER` RPC to transfer a token, which is left for later.

16. **Account deletion leaves the user's profile photos in Storage (a defect against R10).** Found 24 Nov while preparing the R10 tests.
   - **Cause:** profile photos are uploaded to the `association-images` bucket under `users/<userId>/…` (`userRepositorySupabase.ts:366`, through `src/model/storage/imageUpload.ts`). The `delete-account` function deletes only database rows and the auth user, never Storage objects.
   - **Bucket visibility:** checked in the migrations.
     - `002_rls_policies.sql:115` creates `association-images` with `public = true`.
     - `association_images_read` (line 129) is `FOR SELECT USING (bucket_id = 'association-images')` with no role, so anyone can read it.
     - The app builds links with `getPublicUrl` (`imageUpload.ts:33`).
     - `config.jsonc` defines no buckets, so the migration is the source.
   - **So old photo URLs stay reachable**, without authentication, after the account is deleted, by anyone who has or can guess the URL. The `users.photo_url` that pointed to it is deleted, so the app itself no longer shows it.
   - **Severity: medium.** This is personal data (a face photo) kept after an explicit deletion request. That is a privacy and data-protection issue, though the URL still has to be known.
   - **Test status: red on 25 Nov** (TDD, branch `fix/f16-delete-account-photos`). `storage-api` is now enabled locally and in CI. `__tests__/db/deleteAccountStorage.db.test.ts` uploads photos with the real `uploadImage`, as the user:
     - **S1 fails:** 2 objects remain under `users/<V>/`, and both public URLs still return 200.
     - **S4 fails:** 105 objects remain.
     - **S5 fails:** an injected storage failure isn't noticed; the function returns 200 and deletes the account.
     - **S2 and S3 pass:** they are guards.
     - Evidence: [f16-red.txt](evidence/f16-red.txt).
   - **Fixed in production (fixed on 25 Nov)** (green, TDD).
     - **The fix:** `supabase/functions/delete-account/index.ts` now first lists and removes everything under `association-images/users/<userId>/`, as step 0, with the service client. It pages through `list()`, 100 at a time, and recurses into folders. A guard stops it if a pass makes no progress. On any storage error it returns `500 "Failed deleting profile photos: …"` **before any row is deleted**.
     - **Verified:**
       - S1–S5 now pass. Old public URLs return 400; 105 objects are all removed; an injected storage fault returns 500 and leaves the account intact.
       - R10's D1–D8 still pass.
       - Evidence: [f16-green.txt](evidence/f16-green.txt).
     - **Trade-off of doing storage first:** if a **later** row delete fails, the photos are already gone while the account still exists. That's acceptable: the user asked for deletion, and a retry completes it (see O7).
     - **In production:** the updated `delete-account` function has been deployed.
   - **Limitation, not tested:** the local test can prove the object is removed, but production may serve a CDN-cached copy of a public URL for a while after deletion.
   - **Finding the photos orphaned before the fix.** Accounts deleted before this fix left their photos behind. The owner can list them with this **read-only** query. It is **not run by these tests and not against production by us**; the owner runs it in the dashboard SQL editor:
     ```sql
     -- Folders under association-images/users/ whose user no longer exists (read-only).
     select split_part(o.name, '/', 2) as user_id,
            count(*)                   as objects,
            min(o.created_at)          as oldest,
            max(o.created_at)          as newest
     from storage.objects o
     where o.bucket_id = 'association-images'
       and o.name like 'users/%/%'
       and not exists (
         select 1 from public.users u
         where u.id::text = split_part(o.name, '/', 2)
       )
     group by 1
     order by objects desc;
     ```

17. **Storage write policies let any user write anywhere in the image buckets, and no one can replace or delete their own photo (a defect; medium; fixed in production).** Numbered 25 Nov from the storage-policy probe.
   - **What the probe showed** ([evidence/storage-policies-probe.txt](evidence/storage-policies-probe.txt), local stack, as a plain student A). `storage.objects` has only INSERT (`TO authenticated`, `WITH CHECK (bucket_id = …)`) and SELECT (public) policies for `association-images` and `event-images`, and **no UPDATE or DELETE policies**. As a result:
     - A **can upload into B's profile folder** (`users/<B>/…`);
     - A **can upload into a club folder it doesn't administer** (`<clubId>/logo/…`);
     - A **can upload into another club's event folder** (`event-images/<eventId>/…`);
     - A **can't replace its own photo** (upsert is denied: `403 new row violates row-level security policy`);
     - A **can't delete its own photo.** The API returns **no error and 0 objects**, and the file stays: the same silent-failure pattern as finding 7.
   - **Severity: medium.**
     - Anyone signed in can put arbitrary files at paths that look like another user's or a club's images, in two **public** buckets, and use them as free public file hosting.
     - Users can never remove or replace their own photos, which is a privacy concern alongside finding 16.
     - The app shows only URLs stored in rows the user controls, so a planted file isn't displayed unless someone links it.
   - **Suggested direction (not done):** path-scoped INSERT, UPDATE and DELETE policies: `users/<auth.uid()>/…` for the owner, and `<clubId>/…` for that club's admins.
   - **TDD in progress (25 Nov, branch `fix/f17-storage-policies`). RED.**
     - **The rules being tested** come from the app's real call sites. Club images are `association-images/<clubId>/{logo,banner}/…` (`associationRepositorySupabase.ts:103`). Event images are `event-images/<clubId>/events/…` (`useAddEditEventViewModel.ts:171`), keyed on the **club**, not the event. Profile photos are `association-images/users/<uid>/…` (`userRepositorySupabase.ts:365`).
     - **Who may write.** Only the owner may insert, upsert or delete a profile photo. Club and event folders are writable only by that club's admin or an app admin of the club's own university. Everything else is denied, and a non-uuid club folder is denied without a server error.
     - **The test:** `__tests__/db/storagePolicies.db.test.ts` is a decision table of 7 actors × 9 paths × 3 operations (insert, upsert over an existing file, delete), minus anon on its own profile: **186 cells**. The oracle is effect-based, checked as postgres on `storage.objects`.
     - **Red run:** **66 of 186 cells fail, exactly as predicted.** 42 are inserts that must be denied but succeed (other users' profiles, foreign clubs, other universities, random and non-uuid paths). 24 are upserts and deletes that must be allowed but are denied (own photo, own club). The other 120 cells pass as guards. The file takes about 6 s. Evidence: [evidence/f17-red.txt](evidence/f17-red.txt).
   - **Prep commit before green:** F16 S2 seeded a club image as a plain student, which the fix forbids. Its setup now makes that user the club's admin first. Only the setup changed, and S2 passed before and after the fix.
   - **GREEN (25 Nov).** Migration `supabase/migrations/009_fix_storage_policies.sql`:
     - **Drops** the two bucket-wide INSERT policies.
     - **Adds 9 per-operation policies,** each `TO authenticated`: INSERT, UPDATE (needed for upsert) and DELETE for profile photos, club images and event images. Each is scoped by path through `storage.foldername(name)`.
     - **Adds `public.can_manage_club_files(text)`** (`SECURITY DEFINER`, `STABLE`, `search_path = public`). It checks the folder against the uuid format before casting, so a non-uuid folder is denied with a 403 rather than a cast error. The club must be in the actor's university, and the actor must be its admin or an app admin. `EXECUTE` is revoked from `anon` and `public` and granted to `authenticated`.
     - **Reads** stay public and unchanged.
   - **Result:** all 186 cells pass: the 66 red cells flipped, and the 120 guards are unchanged. `test:db` gives 348/348 twice, with identical results and no leftovers. F16 S1–S5 and R10 D1–D8 pass. Evidence: [evidence/f17-green.txt](evidence/f17-green.txt).
   - **App regression check:**
     - Club logo and banner uploads (edit by the club's admin or an app admin; create by an app admin after the row exists), event images (`<clubId>/events/`) and profile photos (`users/<uid>/`, real `uploadImage` in F16) are all allowed.
     - `delete-account` uses the service role and is unaffected.
     - Only the uncalled `uploadEventImage` path is now denied.
   - **In production:** K applied `009_fix_storage_policies.sql` in the SQL Editor. Files planted before the fix are not removed by it.
   - **Code-review note:** `eventRepositorySupabase.uploadEventImage` (`:75`) writes to `event-images/<eventId>/…` and has no caller. 009 denies that path. It's left in place for now.

18. **A new club's logo and banner are never shown (a defect; low; functional; open, not fixed in the finding 17 PR).** Found 25 Nov while mapping the storage call sites for finding 17.
   - **Cause:** in create mode, `useAddEditAssociationViewModel.ts:160-168` builds the payload with `logo_url: form.logoUrl` and `banner_url: form.bannerUrl` **before** the images are uploaded at `:186-192`. The URLs returned by `uploadAssociationImage` (`:190`, `:192`) are discarded, and no update follows.
   - **Effect:** an app admin picks a logo or banner while creating a club. The files are uploaded, but the club row never points to them, so the images never appear and the files are orphaned. Edit mode is not affected.

19. **Anyone holding the app's public key can make `notify-new-event` push any text to the subscribers of any club, in any university (a defect; security; high; fixed in production).** Found 25 Nov by R7 probes X1 and X2 ([evidence/r7-run1.txt](evidence/r7-run1.txt)).
   - **What happened:**
     - **X1:** a call with only the public anon key and a made-up record (a real club id, a fake event id, and the title "Click this link") returned `200 {"sent":3}`. Every subscriber of the club with notifications on got "New <club> event", with the body `"Click this link" — would you like to enrol?`.
     - **Locally,** even a call with no `Authorization` header (only the `apikey`) got through and pushed.
     - **X2:** a signed-in student of university U1 sent a record naming a club of U2, and the U2 subscriber was pushed (`200 {"sent":1}`).
   - **Layer:**
     - **No layer stops it.** The gateway's `verify_jwt` accepts any valid JWT, and the anon key is one.
     - **The function never checks its caller.** It uses the service-role client (`index.ts:69`), and it trusts the payload's `association_id`, `id` and `title` (`:66`) without reading the event from the database.
     - RLS doesn't apply, because no client write happens.
   - **This doesn't depend on the repo being public.** The anon key ships inside the app bundle, so anyone who installs the app can extract it.
   - **Severity: high.** Arbitrary text reaches real users' lock screens under a club's name, which is phishing at scale. A tap opens the event screen for the id the attacker chose. That's limited since finding 10 (ids are encoded), but the notification text itself is the attack. It also spends the project's Expo quota.
   - **What a fix needs (not done):**
     - **A shared secret** that only the DB webhook sends, for example a custom header configured on the webhook and stored as a function secret. The function rejects calls without it, before doing anything else.
     - **Re-read the event from the database by `record.id`,** with the service role. Use the stored `association_id` and `title`, and don't trust the payload. If the event doesn't exist, send nothing.
     - **Optionally,** set `verify_jwt` to accept only the service role, so it doesn't rely on the gateway alone.
   - Tests: X1 and X2 in `__tests__/db/notifyNewEvent.db.test.ts`.
   - **TDD in progress (25 Nov, branch `fix/f19-21-notify-new-event`). RED.**
     - **The fix will require:** only `Authorization: Bearer <service_role key>`, which is what the real webhook sends, compared in constant time; anything else gets 401 before any DB read, and a missing key on the server gets 500 (fail closed). The event is re-read from the database by `record.id`, and only its stored title and club are used; an unknown event gets 200 and no push.
     - **Tests:** `it.failing` is removed from X1 and X2, which now expect 401 and 0 requests. New tests: X3 (no `Authorization` header → 401), X4 (the webhook key with a made-up event id → 200, no push), and X5 (the webhook key with the real event id but a forged title and club → the stored values go to the real club's subscribers only).
     - **Red run:** all 5 fail as predicted. Every one answered 200 and pushed: X1 3 recipients, X2 the U2 subscriber, X3 3, X4 3, and X5 pushed the forged title to club Z's subscriber. Evidence: [evidence/f19-21-red.txt](evidence/f19-21-red.txt).
   - **GREEN (25 Nov).** Only `supabase/functions/notify-new-event/index.ts` changed.
     - **Caller check first,** before the body is parsed or anything is read:
       - a missing `SUPABASE_SERVICE_ROLE_KEY` → `500` (fails closed);
       - the bearer token is compared with the service-role key in constant time (SHA-256 of both, then every byte compared);
       - anything else → `401 {"error":"Unauthorized"}`;
       - the gateway's `verify_jwt` is no longer relied on.
     - **The event is re-read** by `record.id` (`events`, `maybeSingle`). An unknown or malformed id → `200 "Event not found"`, with no push. Only the stored `title` and `association_id` are used.
     - **Results:** X1, X2 and X3 → 401 with 0 requests. X4 → 200 "Event not found". X5 pushed the stored title to K's 3 subscriber tokens and nothing to Z.
     - **Not tested:** the "key missing" path would need the stack restarted with a modified environment, so it's covered by code review only.
     - Evidence: [evidence/f19-21-green.txt](evidence/f19-21-green.txt).
   - **Production check after deploy:**
     1. K creates a test event in a club with **no** subscribers.
     2. K confirms in the function's Logs/Invocations that it returned 200 "No subscribers", not 401.

     That proves the real webhook's key still passes the new check, without pushing anyone.
   - **Production check result (25 Nov, by K): the real webhook got 401.**
     - **Why:** its `Authorization` bearer is **not** identical to the function's `SUPABASE_SERVICE_ROLE_KEY`, which is now marked deprecated because the project uses the new API keys. So the service-role comparison rejects the real webhook, and no pushes are sent.
     - **The follow-up fix (TDD, branch `fix/f19-webhook-secret`):** a dedicated secret. The function will require the header `x-webhook-secret` to equal `NOTIFY_WEBHOOK_SECRET`, compared in constant time. A missing variable gives 500; a missing or wrong header gives 401. `Authorization` is no longer part of the check.
     - **RED:** the test's `webhook()` now sends `x-webhook-secret` as well. New tests:
       - X6: a service-role bearer without the secret → 401.
       - X7: a wrong secret (same length, and short) → 401.
       - X8: the right secret with a bearer that isn't the service-role key, as in production → 200, pushed.
     - **Red run:** exactly X6–X8 fail. X6 and X7 answered 200 and pushed. X8 answered 401, which reproduces the production symptom. Evidence: [evidence/f19-secret-red.txt](evidence/f19-secret-red.txt).
     - **CI harness fix in between:** the capture server's port moved to 31390, and a single preflight failure replaces the per-test errors (`test-plan.md` v1.31a). The red run was confirmed again locally and on CI: exactly X6–X8 fail.
     - **GREEN (25 Nov):** only `notify-new-event/index.ts` changed.
       - **The check now:** the header `x-webhook-secret` must equal `NOTIFY_WEBHOOK_SECRET`, compared with the existing constant-time `sameSecret`. A missing `NOTIFY_WEBHOOK_SECRET` gives 500, and a missing or wrong header gives 401, before anything is read.
       - **`Authorization`** is no longer read. `SUPABASE_SERVICE_ROLE_KEY` is still used for the database client, and is checked after authorisation.
       - Everything else from the F19–21 fix is unchanged (re-reading the event, chunks, error reporting).
       - **Results:** all 25 R7 tests pass. X6 and X7 (both variants) → 401 with 0 requests; X8 → 200 `{sent:3}`; X1–X5 are unchanged. `test:db` 373/373 twice, identical; only X6–X8 flipped. Evidence: [evidence/f19-secret-green.txt](evidence/f19-secret-green.txt).
     - **Production steps for K:**
       1. In the dashboard, under **Edge Functions > Secrets**, set `NOTIFY_WEBHOOK_SECRET` to a long random value (for example `openssl rand -hex 32`). Don't reuse the local test value.
       2. In **Database > Webhooks**, edit the **"notification"** webhook and add the HTTP header `x-webhook-secret: <that value>`. The existing `Authorization` header can stay; it's no longer checked.
       3. Deploy the function from the dashboard.
       4. Re-run the no-subscriber check (below): a test event in a club with no subscribers must give 200 "No subscribers" in Logs/Invocations, not 401.

20. **More than 100 recipients are sent in one Expo request, so nobody gets the notification (a defect against R7; functional; medium; fixed in production).** Found 25 Nov by R7 case E4.
   - **Cause:** `index.ts:124-142` puts every message in a single `fetch`. The comment "Expo chunks them automatically up to 100" is wrong: Expo's push API accepts at most 100 messages per request and rejects the whole request otherwise.
   - **Effect:** with 101 tokens, there is 1 request of 101 messages, which the capture server rejects as Expo would (`400 PUSH_TOO_MANY_NOTIFICATIONS`). The function still answers `200 {"sent":101}`, because the Expo response is only logged (`:144-145`). So for any club with more than 100 subscribed devices, **no one** is notified, and nothing reports it.
   - **Fix direction (not done):** send in chunks of at most 100 and check each response.
   - Test: E4.
   - **TDD RED (25 Nov):**
     - **E4** no longer uses `it.failing`. It also expects `200 {sent:101}`.
     - **New E7:** the capture server fails the 2nd request with HTTP 500. The test expects 2 requests, a non-2xx status naming chunk 2/2, and `sent` = 100.
     - **Red run:** both fail as predicted, with 1 request of 101 and `200 {sent:101}`.
   - **GREEN (25 Nov):**
     - **What changed:** messages are now sent in chunks of at most 100. A chunk counts only if its HTTP status is 2xx and its body has a `data` array as long as the chunk. Every chunk is attempted. `sent` counts accepted chunks only, and any failure answers `502` naming the chunk.
     - **E4:** 2 requests (100 + 1), `200 {sent:101}`.
     - **E7:** `502`, "Expo push failed for chunk 2/2: HTTP 500 …", `sent` 100, `failedChunks` [2].
     - **Per-ticket errors** are still out of scope (O8).

21. **A database error in `notify-new-event` is silently treated as "no subscribers" (a defect; robustness; low to medium; fixed in production).** Found 25 Nov by R7 case E6.
   - **Cause:** the four queries (`index.ts:76-112`) read only `data` and discard `error`.
   - **Effect:** with a local permission error injected on `user_association_subscriptions` (`revoke select` from `service_role`, restored after), the function answered `200 "No subscribers"` and sent nothing. Notifications are lost with no error signal, which is the same silent-success pattern as findings 7 and 17.
   - **Fix direction (not done):** check `error` on each query and return a 5xx.
   - Test: E6.
   - **TDD RED (25 Nov):** E6 no longer uses `it.failing`, and expects a 500 naming the subscriptions step. The red run answered `200 "No subscribers"`, as predicted.
   - **GREEN (25 Nov):** every query (event, club, subscriptions, push tokens, preferences) now checks `error`, and returns `500 "Failed reading <step>: …"` with no Expo request. E6 now answers `500 "Failed reading subscriptions: permission denied for table user_association_subscriptions"` with 0 requests.

22. **The same event can show a different price on its card and on its details page (a defect; functional; low; open, not fixed).** Found 25 Nov while scoping mutation testing ([mutation-analysis.md](mutation-analysis.md)).
   - **Cause:** two price formatters exist.
     - `EventCard` (lists, Home, calendar) uses `formatEventPrice` (`src/model/event/Event.ts:26-30`).
     - The details screen has its own private copy, `formatPrice` (`app/event-details/[id]/index.tsx:24-28`).
     - They treat a missing or zero amount differently.
   - **Effect:** they differ on 8 of 36 inputs (every `price_type` × amounts `null`, 0, 25, 12.5, 0.005, 999999.99 × currency `CHF` or `null`). Both functions were run on the same inputs, with no app change. Free events, and paid or donation events with a non-zero amount, match.

     | Input (`price_type`, `price_amount`, `price_currency`) | Card (`formatEventPrice`) | Details page |
     |---|---|---|
     | paid, `null`, CHF | Free | Paid |
     | paid, `null`, `null` | Free | Paid |
     | paid, 0, CHF | CHF 0.00 | Paid |
     | paid, 0, `null` | CHF 0.00 | Paid |
     | donation, `null`, CHF | Free | Donation |
     | donation, `null`, `null` | Free | Donation |
     | donation, 0, CHF | CHF 0.00 | Donation |
     | donation, 0, `null` | CHF 0.00 | Donation |
   - **Which output is right is a spec question.** R1's current spec matches the card ("Free" when the amount is null). But "Free" for an event whose type is `paid` or `donation` is itself questionable: a paid event with no amount entered isn't necessarily free. The fix should decide the rule first, then use one formatter in both places.
   - **Severity: low.** It's a display inconsistency; no data or access is affected. It only happens for paid or donation events saved without an amount, or with 0.
   - **Fix direction (not done):** decide the null/0 rule for `paid` and `donation` (update R1), then make the details screen use `formatEventPrice`.

**Findings 23–34 (25 Nov, R6/R15, branch `test/r6-r15-event-form`).** RED evidence: [evidence/r6-r15-red.txt](evidence/r6-r15-red.txt). **All are fixed in code (GREEN, 25 Nov) and ship with the next app build.** GREEN evidence: [evidence/r6-r15-green.txt](evidence/r6-r15-green.txt). Source: `src/ui/hooks/useAddEditEventViewModel.ts` unless noted.

23. **Impossible start dates are saved as a different date (a defect against R6; functional; medium; fixed in code, ships with the next app build).**
   - **Cause:** `buildISO` (`:62-66`) only rejects `NaN`, and V8 rolls an out-of-range day over into the next month.
   - **Effect:** `2026-02-30` → saved as 2 March, `2026-02-31` → 3 March, `2026-04-31` → 1 May, `2027-02-29` → 1 March. The event is published on a date the admin never chose, with no error.
   - Tests: "day 30 in February", "day 31 in February", "day 31 in April", "29 February in a non-leap year" (validation file).
   - Hermes behaviour is unverified (see R6).
24. **The start time `24:00` is saved as midnight of the next day (a defect against R6; functional; low to medium; fixed in code, ships with the next app build).** `2026-02-10`/`24:00` → `2026-02-11T00:00Z`. `24:30` and `23:60` are rejected, so only the exact `24:00` boundary slips through. Test: "hour 24:00".
25. **Editing an event and saving it unchanged can move it a day earlier (a defect against R6; functional; high; fixed in code, ships with the next app build).**
   - **Cause:** `isoDate` (`:52-55`) takes the **UTC** date (`toISOString`), but `isoTime` (`:57-60`) takes the **local** time (`toTimeString`), and `buildISO` reads them back as local time.
   - **Effect, in Europe/Zurich:** any event starting (or ending) between local 00:00 and 00:59 in winter, or 00:00 and 01:59 in summer, loads with the previous day's date and is saved 24 hours early when the admin presses Save, even without changing anything. Example: 10 Feb 00:30 local (`2026-02-09T23:30Z`) is saved as `2026-02-08T23:30Z`. fast-check's shrunk counterexample: local 1 Jan 2026 00:00.
   - **Why it was hidden:** `jest.globalSetup.js` pins UTC for every test, where the two halves agree.
   - Tests: "10 Feb 2026 00:30 local … is saved unchanged" and the round-trip property (round-trip file).
   - **Documented, not a requirement:** the DST gap. 29 Mar 2026 02:30 local doesn't exist, and is saved as `2026-03-29T01:30Z` (03:30 CEST). An HH:MM form also can't name the second 02:30 of 25 Oct.
26. **A whitespace-only or space-padded location query is sent to Nominatim (a defect against R15; efficiency; low; fixed in code, ships with the next app build).** `onLocationQueryChange` (`:120`) checks `query.length`, so `'   '` and `'ab '` each send a request. Tests: "three spaces …", "two letters and a trailing space …".
27. **A 600 ms debounce doesn't keep the app within 1 request/s (a defect in R15's own justification; efficiency; low to medium; fixed in code, ships with the next app build).**
   - A user typing one character every 650 ms (slightly slower than the debounce) triggers a request every 650 ms.
   - **Measured over 10 s:** 17 requests, a maximum of **2 in a 1000 ms window**, a minimum gap of **650 ms**.
   - **Risk:** Nominatim's usage policy (at most 1 request/s) can be exceeded, and the app's IP or User-Agent can be blocked.
   - **Fix direction:** a minimum interval between requests (at least 1000 ms), not only a debounce.
   - Test: "a user typing one character every 650 ms for 10 s …".
   - **Fixed (GREEN):** the 600 ms debounce is kept, and a request that would start less than 1000 ms after the previous one waits for the gap to end, then searches for the latest query. Measured: at most 1 request per 1000 ms window, minimum gap 1300 ms.
   - **The one non-flip test edit, approved:** the stale-response test (finding 28) used to expect a second request 600 ms after the first (`advance(600)`), which this gap forbids. It now waits `advance(1000)`.
     - Its assertions are unchanged.
     - **Still catches finding 28:** with the request-id guard temporarily removed, it fails (Lauterbrunnen overwrites the suggestions); with the guard restored, it passes. Output in [evidence/r6-r15-green.txt](evidence/r6-r15-green.txt), section 5.
28. **A slow, older location response overwrites newer suggestions (a defect; functional; low to medium; fixed in code, ships with the next app build).**
   - No stale-response guard: whichever response *arrives* last wins.
   - Example: `'Lau'` answered after `'Lausanne'` replaces Lausanne's suggestions with `Lauterbrunnen`, so the list no longer matches the text in the field.
   - Test: "a slow 'Lau' response arriving after 'Lausanne' …".
29. **The location debounce isn't cancelled when the form closes (a defect; robustness; low; fixed in code, ships with the next app build).**
   - `debounceRef`'s timer isn't cleared on unmount.
   - **Effect:** closing the form within 600 ms of typing still sends the request and updates the state of an unmounted component. Run 1: 1 request, 1 timer left pending.
   - Test: "unmounting during the 600 ms wait …".
30. **An end before the start is saved (characterisation, not R6; functional; low; fixed in code, ships with the next app build).** Start 18:00, end 17:00 is saved as is. Test (`it.failing`): "an end before the start is refused".
31. **An end date without an end time is silently dropped (characterisation; functional; low; fixed in code, ships with the next app build).** `buildISO` returns `null` and the event is saved with `end_date: null`, with no error. Test (`it.failing`): "an end date with no end time is refused …".
32. **A non-numeric paid price is saved as `NaN` (characterisation; functional; low to medium; fixed in code, ships with the next app build).** `parseFloat('abc')` (`:213-214`) is stored, giving a broken price in the database and on screen. Test (`it.failing`): "a non-numeric amount ('abc') …".
33. **A negative price is saved (characterisation; functional; low; fixed in code, ships with the next app build).** `'-5'` → `price_amount: -5`. Test (`it.failing`): "a negative amount ('-5') is refused".
34. **A Swiss decimal comma loses the cents (characterisation; functional; low; fixed in code, ships with the next app build).** `parseFloat('1,50')` gives 1, so CHF 1.50 is saved as CHF 1.00. Test (`it.failing`): "a Swiss decimal comma ('1,50') …".

35. **The calendar render path exceeded its frame budget on the CI runner (a defect against R14; performance; medium; fixed in code, ships with the next app build).** Found 25 Nov by CI on PR #16 (RED commit 191cbb0).
   - **What happened:** the calendar render path's p95 was **18.81 ms** at N = 1000 on the GitHub ubuntu runner, over the 16 ms budget. The same test gave 8.80 ms on the M4 Pro.
   - **Cause:** every grid cell (35–42 per render) re-scanned and re-parsed every event (`hasEnrolledEventsOnDate`), and so did `getEventsForDate`. The work was O(cells × N), linear in N (17.49 ms locally at N = 2000).
   - **Fix (GREEN, behaviour-preserving):** `src/ui/hooks/calendarDayIndex.ts` builds an index once per data change (`useMemo` on events and enrolled ids): `parseEventDate`, a local `dayKey`, and `buildDayIndex`, which gives events by local day in their original order, an enrolled set and the enrolled days. `useCalendarGridViewModel.ts:56-72` answers from it: `getEventsForDate` returns a sorted **copy** of the day's bucket, and `hasEnrolledEventsOnDate` is a set lookup.
   - **Evidence that behaviour is unchanged:**
     - every existing test passes **unedited**, including the R4 property (seed 20261125), the Europe/Zurich local-day tests and the perf tests;
     - a new **differential property** (old implementation as the oracle, 200 runs) passes in UTC and in Europe/Zurich;
     - with `dayKey` temporarily switched to UTC days, the Zurich run fails at once.
   - **After (local):** render path p95 **0.013 ms**. The honest worst case, the first render after a data change including the index rebuild, is **0.393 ms**. Scaling is flat. **CI runner after** (AMD EPYC 7763, 2 cores): render path p95 **0.052 ms** (before 18.81), first render 1.044 ms.
   - Tests: "calculateCalendarDays + getEventsForDate + hasEnrolledEventsOnDate × every cell: p95 ≤ 16 ms" (red on CI), "buildDayIndex + … : p95 ≤ 16 ms", and the differential properties.


**Findings 36–43 (27 Nov, R16–R18 audit, branch `test/r16-r18-i18n-theme-a11y`).** Evidence: [evidence/r16-r18-red.txt](evidence/r16-r18-red.txt). All open. The GREEN effort is estimated per finding.

36. **Hard-coded user-visible text bypasses i18n (a defect against R16; functional; medium; open).**
   - **Found:** 194 literals in 41 files. By kind: 79 JSX text; 25 `label` props; 22 navigator titles; 39 `Alert` titles, messages and buttons; 12 placeholders; 17 other props.
   - **Examples:** `app/(tabs)/index.tsx:80-86` `"Search…"`, `"For You"` and `"All Events"`; the Settings rows; the admin forms.
   - 13 of the 194 are in 12 **unused stub screens** under `src/ui/screens/` (a code-review note: delete them).
   - **Effect:** non-English users see English almost everywhere. Only 13 of 139 keys are used.
   - **GREEN effort:** about 180 strings in about 28 live files (screens, components, 3 view-model hooks), plus about 180 new keys in 6 locale files.
   - Test: "zero literals in JSX text, user-facing props, navigator options and Alert.alert …".
37. **The five non-English locales are untranslated copies of English (a defect against R16; functional; medium; open).**
   - **Found:** `fr`, `de`, `it`, `es` and `ja` have 139 of 139 values identical to `en`. `src/i18n.ts` says "All other languages are stubs to be translated".
   - Key parity passes, so only the information output of check (b) shows it.
   - **GREEN effort:** translation work, not code: 5 files × 139 values (plus the keys from 36), ideally by a native speaker.
   - **Proposal:** in GREEN, add an assertion that at most about 20% of values may equal English, with an allow-list for words that are legitimately the same.
38. **Colour literals outside the theme (a defect against R17; functional; low to medium; open).**
   - **Found:** 76 literals in 20 files (25 allowed: transparent, shadows, black scrims, the EPFL logo).
   - **Most common:** `#FFFFFF` (35, mostly text on coloured tiles), the brand red `#E92F31` (6), and the Settings icon tiles (`#7C3AED`, …).
   - **Effect:** these places can't follow the dark palette.
   - **GREEN effort:** 20 files; about 10 new theme tokens (e.g. `onAccent`, icon-tile colours), with the literals replaced.
   - Test: "zero colour literals in app/ and src/ui/ outside src/ui/theme/ …".
39. **The "System" theme can't be chosen in the app (a defect against R17; functional; low to medium; open).**
   - **Found:** Settings has a light/dark `Switch` (`app/settings/index.tsx:105`). Once it's touched, the app can never follow the OS again, although the store supports `'system'` (R17 (a) and (b) pass).
   - **GREEN effort:** 1 screen (a 3-option control) and 3 strings.
   - Test: "Settings offers a "System" theme option …".
40. **Price text fails text contrast in light mode (a defect against R17/R18 accessibility; low to medium; open).**
   - **Found:** `brand.enrolled` `#4CAF50` on the light card `#F6F6F6` is **2.57:1**, against the 4.5:1 needed. It's the event price on every EventCard (14 px semibold). Dark mode passes.
   - **GREEN effort:** 1 token (a darker green in light, e.g. `#2E7D32` ≈ 5:1) and 2 uses.
   - Test: "price text on card (normal) meets AA" (light).
41. **Input borders fail the 3:1 UI-component contrast (a defect against R17/R18 accessibility; low; open).**
   - **Found:** `outlineVariant` on the card is **1.58:1** in light and **1.74:1** in dark, against the 3:1 needed. These are the `TextInput` borders (24 uses), so a field's edge is hard to see.
   - **GREEN effort:** use `outline` (or a new token) for input borders: about 24 uses, or 1 shared style.
   - Test: "input border on card (UI) (ui) meets AA" (light and dark).
42. **Interactive elements with no accessible name (a defect against R18; accessibility; high; open).**
   - **Found:** 17 of 109 elements on 11 of 14 screens. They're mostly **icon-only buttons**: calendar month arrows, password eye toggles, the profile settings gear, social-link icons, the admin "add" button, the photo clear button. There are also **switches with no label** (Settings dark mode, the 2 notification switches).
   - **Effect:** a screen-reader user hears just "button" or nothing.
   - **GREEN effort:** about 17 `accessibilityLabel`s (translated) in about 10 files.
   - Tests: the per-screen R18 audit tests.
43. **Interactive elements with no accessibility role (a defect against R18; accessibility; medium; open).**
   - **Found:** 95 of 109 have no `accessibilityRole` (the rest are `TextInput`s, with an implied role). The largest is the Calendar, with 46 day cells.
   - **Effect:** screen readers don't announce them as buttons or switches.
   - **GREEN effort:** mostly in shared components (`SubmitButton`, `SettingsRow`, `EventCard`, `AssociationCard`, `CalendarCard`, `SubscriptionFilter`, `BackButton`) plus inline `Pressable`s: about 15 files.
   - Tests: the per-screen R18 audit tests.

44. **A failed calendar load is an unhandled promise rejection (a defect against R13; robustness; low to medium; fixed in code, ships with the next app build).** Found 27 Nov.
   - **Fixed (GREEN, 27 Nov):** `useCalendarGridViewModel.loadData` now has a try/catch and a `loadError` state. `app/(tabs)/calendar.tsx` shows the same error banner as Home (`errors.loading_events_generic`, with Retry). The red test passes unchanged.
   - **Cause:** `useCalendarGridViewModel.loadData` has no try/catch and is called un-awaited from `useFocusEffect`. When `getAllEvents` rejects (a network failure: `eventRepositorySupabase.fetchAllEvents` handles `{ error }`, but not a thrown error), the rejection goes unhandled.
   - **Effect:** in development, React Native shows a red error screen. In production the calendar stays empty, with no error message and no retry, and the user can't tell it failed.
   - **Fix size:** a try/catch in `loadData` plus an error state and message on the calendar screen, about 10 lines in 2 files.
   - Test: "a network rejection leaves a working calendar (error or empty state) and NO unhandled rejection" (`robustness/backendFailures.test.tsx`).
45. **A Nominatim request that never answers leaves the location search spinning forever (a defect against R13; robustness; low; fixed in code, ships with the next app build).** Found 27 Nov.
   - **Fixed (GREEN, 27 Nov):** `nominatimLocationRepository.search` uses an `AbortController` with a 10 s timeout. The fetch is raced against the abort, so a fetch that ignores the signal still ends. The timer and the abort listener are cleared in `finally`. The red test and all R15 tests pass unchanged.
   - **Cause:** `nominatimLocationRepository.search` has no timeout (no `AbortController`).
   - **Effect:** a fetch that hangs keeps `isLocationSearching` true indefinitely. Run 1: still true after 15 s. Typing a new query recovers (tested).
   - **Fix size:** an `AbortController` with a timeout of about 10 s in `nominatimLocationRepository.ts`, about 6 lines in 1 file. The existing error path then clears the spinner.
   - Test: "after 15 s with no response, the search is no longer 'searching' (a timeout ends it)".
46. **A student can change their own role, university or email (privilege escalation; a defect against R8; security; high; fixed in production 29 Nov, screenshots 78–80).** Found 29 Nov by the code review (CR-01).
   - **Cause:** `users_update_own_profile` (`002_rls_policies.sql:40-42`) was `FOR UPDATE USING (id = auth.uid())`, with no `WITH CHECK` and no column limits. Any column of one's own row could be changed.
   - **Effect:** one self-update (`PATCH /rest/v1/users?id=eq.<own id>`) set `role = 'app_admin'` and moved the user to another university. `is_app_admin()` then returned true, which grants the club and event write rights of migration 008 in the chosen university.
   - **Why the tests missed it:** the R8 decision table covered `associations`, `events` and `event_attendees`, not `users`.
   - **Red (29 Nov):** `__tests__/db/usersSelfUpdate.db.test.ts`, U1–U9. U3 (role), U4 (university) and U5 (email) failed; the other 7 passed. U6 (id) was already rejected by the implicit check `id = auth.uid()`. Evidence: [evidence/cr01-cr02-red.txt](evidence/cr01-cr02-red.txt). The first probe: `evidence/code-review/rls-users-self-update-probe.txt`.
   - **Fix (green, 29 Nov):** migration `010_fix_users_update_and_friend_accept.sql`.
     - The policy gets `WITH CHECK (id = auth.uid())`.
     - A BEFORE UPDATE trigger (`users_protect_identity_columns`) rejects any change to `id`, `role`, `university_id` or `email` by an API user (`authenticated`, `anon`), with error 42501.
     - **Why a trigger and not a column REVOKE:** the app sends the whole row on a profile save (`useManageProfileViewModel` → `updateUser`), so unchanged values must pass. U8 checks that exact call.
     - The service role and `postgres` can still change these columns (U9).
     - Evidence: [evidence/cr01-cr02-green.txt](evidence/cr01-cr02-green.txt).
   - **Production:** fixed in production 29 Nov (screenshots 78–80). K applied `010` in the SQL Editor and verified the policies, the 2 triggers and that no user is `app_admin` ([log.md](log.md) entry 71).
47. **A user can make a friendship without the other person's consent (a defect against R2 and R5; security; medium; fixed in production 29 Nov, screenshots 78–80).** Found 29 Nov by the code review (CR-02).
   - **Cause:** three routes, all in `005_friend_requests.sql`:
     - `friend_requests_update` (`:26-28`) was `USING (requester OR addressee)` with no `WITH CHECK`, so the **requester** could set their own request to `accepted`;
     - (a) `friend_requests_insert` checked only `requester_id`, so a request could be **inserted** as `accepted`;
     - (b) an update could **swap** `requester_id` and `addressee_id`, making the actor the addressee of the new row.
   - **Effect:** a forced friendship, which defeats R2's lifecycle and R5's friends-only attendee names.
   - **Why the tests missed it:** the app's own accept filters on `addressee_id = me`. The 25-cell R2 state table runs through the repository, so it never sent these requests.
   - **Red (29 Nov):** `__tests__/db/friendRequestPolicies.db.test.ts`, F1–F8. F1 (self-accept), F2 (insert as accepted) and F3 (swap and accept) failed. F4–F8 are every legal write path the app uses, plus the requester's own delete; they passed. The first probe: `evidence/code-review/rls-friend-request-self-accept-probe.txt`.
   - **Fix (green, 29 Nov):** migration `010`.
     - The insert `WITH CHECK` now requires `status = 'pending'`.
     - The update `WITH CHECK` lets only the addressee leave a row `accepted`.
     - A BEFORE UPDATE trigger (`friend_requests_protect_parties`) makes `requester_id` and `addressee_id` immutable for API users.
     - The R2 state-table suite (26 tests, `DIVERGES` unchanged) and F4–F8 still pass.
   - **Production:** fixed in production 29 Nov (screenshots 78–80), by the same SQL Editor step as finding 46.
48. **The Home screen lists events that have already ended (a defect against R3; functional; low to medium; fixed in code, ships with the next app build).** Found 29 Nov by K during the manual simulator run ([log.md](log.md) entry 70).
   - **Cause:** `filterHomeEvents` (`src/ui/hooks/filterHomeEvents.ts`) filtered only on the query and the For You rules; it never compared an event's end with the current time.
   - **Effect:** "All" and "For You" showed past events next to upcoming ones, including enrolled events that were long over, so the list grew with every finished event.
   - **Why the tests missed it:** no requirement covered it. R3 specified only the query and For You rules, and every test fixture used a single fixed date, so "now" never entered any oracle. It was found by manual exploratory testing, not by a planned technique.
   - **Red (30 Nov):** 20 new tests in `__tests__/hooks/filterHomeEvents.test.ts` with "now" pinned (`test-utils/pinnedDate.ts`, Date only). The 8 "hidden" cases failed (ended yesterday and no end time with a past start, each under All and For You, plus 4 mixed-list cases); the 12 "shown" guard cases passed already. Five existing suites had their clock pinned before the seed events, with no assertion changed. `npm test` 8 failed / 729 passed / 737. Evidence: [evidence/f48-red.txt](evidence/f48-red.txt).
   - **Fix (green, 30 Nov):** `filterHomeEvents` gets a last parameter `now: Date = new Date()` and keeps an event only if its end (`end_date`, else `start_date`, parsed with `parseEventDate` from `calendarDayIndex.ts`) is not before `now`. End = now is shown; an unparseable date is shown. The call site in `app/(tabs)/index.tsx` is unchanged; the Calendar is unaffected. `npm test` 737/737, `tsc` clean, R14 Home filter p95 ≤ 0.415 ms (budget 16 ms). Evidence: [evidence/f48-green.txt](evidence/f48-green.txt).
   - **Side effect:** in local-data mode all three seed events (`eventRepositoryLocal.ts`, 2025-11-20 to 2026-05-08) are now in the past, so Home is empty there; they still appear on the Calendar, and Supabase mode is unaffected.

**Observations** (not findings). O1–O5 are in [db-environment.md](db-environment.md#schema-drift-check-24-nov).
- **O6: `test@epfl.ch` was an app admin in production.** Migration `004_app_admin_policies.sql` sets `role = 'app_admin'` for `test@epfl.ch`. In the real project that gave a test account full admin rights. **K demoted it to `student` in production on 24 Nov.** The migration line is unchanged in the repo; it is a no-op locally, where that user doesn't exist.
- **O7: `delete-account` is not atomic** (24 Nov, R10 case D8).
  - **What happens:** its steps run as separate requests, not in one transaction. After an injected failure at step 3, steps 1–2 had already committed, and the account could still sign in ([evidence/r10-d8-partial-state.txt](evidence/r10-d8-partial-state.txt)).
  - **Retry:** a retry with the same token completes the deletion (asserted in D8).
  - **Since the finding 16 fix (25 Nov):** Storage is cleaned first (step 0), so a storage failure leaves the account fully intact (S5). The opposite case remains: if a later row delete fails, the photos are already gone while the account still exists. A retry completes it.
  - **Risk: low.** The user sees the error and can retry, and no other user's data is affected.
- **O8: `notify-new-event` ignores Expo's answer** (25 Nov, R7 case E5).
  - When Expo returns a `DeviceNotRegistered` ticket for a token, the function still answers `200 {"sent":3}`, and the token row stays in `push_tokens`, so it is sent to again on every event.
  - When Expo answers HTTP 500, the function also answers `200 {"sent":3}`.
  - Expo's documentation asks senders to stop sending to `DeviceNotRegistered` tokens. R7 doesn't require it, so this is an observation, not a finding.
  - **Risk: low:** stale tokens accumulate, and delivery failures are invisible.

**Before publication** (to do before the repo or the app is made public):
- **Rotate `NOTIFY_WEBHOOK_SECRET`, and update the "notification" webhook's `x-webhook-secret` header to match, if the value may ever have been exposed** (finding 19). The function's caller check trusts exactly that value. After rotating, run the no-subscriber check under finding 19 again.
- **Rotate the service-role key** (finding 19 history). The function no longer compares it with the webhook's bearer, but it still gives full database access, so it must not have been exposed.

- **O9: DST edge cases in the event form** (25 Nov, R6, Europe/Zurich). These remain after the finding 23–25 fixes, by design:
  - **The spring gap:** on 29 Mar 2026, local 02:00–02:59 doesn't exist. A time typed there (e.g. 02:30) is accepted and saved an hour later (`2026-03-29T01:30Z` = 03:30 CEST), not refused. Documented by the "DST gap" test.
  - **The autumn fold:** on 25 Oct 2026, local 02:00–02:59 happens twice. An HH:MM form can only name the first. An event whose time is in the second one keeps its exact instant as long as the admin leaves that date/time untouched (tested); typing a time there saves the first occurrence.
  - **Risk: low.** It affects 2 hours a year, at night.

- **O10: the calendar render path is the R14 hot spot** (25 Nov, R14). **Became finding 35** when CI measured 18.81 ms; **fixed in code.** The original note follows. `hasEnrolledEventsOnDate` runs once per grid cell (35–42 per render), and each call scans and re-parses every event's date, so the work is cells × N. Measured on an M4 Pro: p95 8.80 ms at N = 1000 (within the 16 ms budget, but over the device-adjusted 4 ms), and 17.49 ms at N = 2000. **Risk: low to medium** on phones with many events. An optimisation (for example, pre-group the parsed events by day once per data change) is not part of this step.

**Open questions** (unverified; these are not findings until checked):
- **Q1 manual check (procedure for K, about 5 minutes):**
  1. Install a build (dev client or TestFlight/APK) and sign in with a test account subscribed to a club.
  2. Kill the app (swipe it away; on Android also clear it from recents).
  3. Send a test push to that device's token with data `{ "type": "newEventsFromSubscriptions", "eventId": "<an existing event id>" }`, e.g. with the Expo push tool or by inserting an event for the subscribed club.
  4. Tap the notification on the lock screen.
  5. **Pass:** the app opens on that event's details. **Fail:** it opens on Home, or on another screen. Record the device, OS version and result here. A fail becomes a numbered finding.
- **Q1: does a tap that cold-starts the app open the right screen?** `app/_layout.tsx` only registers `addNotificationResponseReceivedListener`, and never reads `getLastNotificationResponseAsync()` (or `useLastNotificationResponse`). So a tap that launches the app from a killed state may land on Home instead of the event. This needs a manual device check:
  1. Install a build and sign in with a test account subscribed to a club.
  2. Force-quit the app (swipe it away).
  3. Send a push with `{ type: 'newEventsFromSubscriptions', eventId }` to that device's token. Either insert an event for the subscribed club so `notify-new-event` sends it, or use the Expo push notification tool.
  4. Tap the notification.
  5. Record whether the event-details screen for that id opens (OK) or the app lands on Home (defect, which then becomes a numbered finding).
