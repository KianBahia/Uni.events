# Test plan

**Version:** v1, 2026-11-24. Derived from [requirements.md](requirements.md) (R1–R18). Related: [coverage-baseline.md](coverage-baseline.md), [ci.md](ci.md).

**Period:** Tue 24 to Sun 29 Nov 2026. The plan is updated as work proceeds; see section 6.

## 1. Strategy

### Approach: test-driven
- **New behaviour or a bug fix starts with a failing test.** The test is written first and committed while it is red. Then comes the smallest change that makes it green, then refactoring with the tests kept green.
- **The red commit is kept in history** as evidence. CI runs on PRs and `main` only, so a red commit on a branch does not break `main`.
- **Existing untested behaviour** (most of R1–R18) gets characterisation tests. A test that fails against current code is a defect, and it is fixed TDD-style.

### Test levels

| Level | Targets | Requirements |
|---|---|---|
| Unit | Pure functions, repositories (fakes), and view-model hooks via `renderHook` | R1, R2, R4, R6, R12, R14, R15, R16 |
| Integration | A screen, its view model and the fake repositories together; external calls mocked at the module boundary | R3, R5, R9, R11, R13 |
| System | Real Postgres, RLS and edge functions on a local Supabase; manual inspection of the running app | R7, R8, R10, R17, R18 |

### Test environment
- **Test runner:** Jest 29 (`jest-expo` preset) and React Native Testing Library 13.
- **Data:** in-memory fake repositories, the default via `src/model/db/repositoryFactory.ts`.
- **Mocks:**
  - Native and external modules are mocked in `__mocks__/`: Supabase client, expo-notifications, expo-router, AsyncStorage, maps, image picker and file system.
  - `fetch` is mocked per test for Nominatim.
- **Time and timezone:**
  - Jest fake timers handle debounce and the frozen clock.
  - The timezone is pinned to UTC for every run (`jest.globalSetup.js`).
- **Database-level tests:**
  - These run on a local Supabase (Docker + Supabase CLI, `supabase start`, migrations applied) and live in `__tests__/db/`.
  - They are excluded from the default Jest run and started with a separate local script.
  - **Set up 24 Nov** (ahead of the Thu 26 slot): Supabase CLI 3.4.0 and Docker Desktop. All 6 migrations and `supabase/seed.sql` apply. The runner is `npm run test:db` (`jest.db.config.js`, Node environment), with a localhost-only guard, and a 3-test smoke test proves the schema, the trigger and RLS. Not in CI yet. See [db-environment.md](db-environment.md), which also lists observations O1–O4 from the schema drift check, to be confirmed in the R7 and R8 steps.
- **CI:** GitHub Actions ([ci.md](ci.md)) runs `npm ci`, then `tsc --noEmit`, then `npm run test:coverage -- --ci`, with the coverage threshold enforced.

### Tools per technique

| Technique | Tool | Status |
|---|---|---|
| Equivalence partitioning / boundary values, state-transition testing, flow tests | Jest + RNTL, `it.each` tables | In use |
| Property-based testing | fast-check 4.11.0 | **In use** (since 24 Nov, R9 P1) |
| Mutation testing | Stryker (`@stryker-mutator/jest-runner`) | To install (Fri 27) |
| Performance | Repeated-timing harness: `performance.now()`, 20 warm-up runs, then 200 timed runs, p50/p95 reported | To write (Sat 28) |
| Static analysis | `tsc --noEmit` (in CI); ESLint with `eslint-plugin-react-native-a11y` and a no-hardcoded-JSX-string rule | `tsc` in use; ESLint to add (Sat 28) |
| Fault injection | Mocked Supabase client and `fetch` returning errors, rejecting or timing out | In use (mocks exist) |

### Instrumentation and testability changes
Some code must change before it can be tested well. Each change below is made behind a passing test: the test is written against current behaviour first, the code is restructured, and the same test stays green. Both changes feed the LO2.3 write-up.

1. **R7: injectable Expo push URL.**
   - **Problem:** `notify-new-event` hardcodes `EXPO_PUSH_URL` (`supabase/functions/notify-new-event/index.ts`), so the DB-level test can't capture outgoing pushes.
   - **Change:** read it from an environment variable that defaults to the current URL. The test then points it at a local capture server.
2. **R14: extract the Home filter into a pure function.**
   - **Problem:** the search and "For You" logic lives inside a component `useMemo` (`app/(tabs)/index.tsx:48-58`), so it can't be timed in isolation.
   - **Change:** move it into a pure function in `src/`. Lock its behaviour with R3's tests before moving it.
3. **R19 (C9): extract the auth-gate decision from the root layout.** **Done 24 Nov (R19 green):** `_layout.tsx` now calls `getAuthRedirect`, and all 8 cells pass.
   - **Problem:** the redirect logic in `app/_layout.tsx:93-97` returns early under `USE_LOCAL_DATA`, the mode every test runs in. So no test can observe it, including whether a signed-out user can reach `reset-password`.
   - **Change:** move the decision into a pure function, `getAuthRedirect(segments, hasSession)` in `src/ui/navigation/authGate.ts`, and have `_layout.tsx` call it.
   - Its 8 route × session cells are tested directly. The 2 cells that describe today's behaviour (a signed-out user on tabs or another route is sent to `/sign-in`) already pass against the stub. They show the existing behaviour is preserved when the layout switches to the function.
4. **Findings 14/15: extract the push-token save from the root layout.** **Done 24 Nov** (refactor commit on `fix/push-tokens`, before red).
   - **Problem:** the save was inline in `app/_layout.tsx` and only ran when `USE_LOCAL_DATA` was false, so neither CI nor the DB tests could reach it.
   - **Change:** moved, unchanged, into `src/model/notifications/pushTokens.ts` (`savePushToken`, plus a `removePushToken` stub). `npm test` stayed at 490/490 with no new tests. The red tests then drive this module directly: T1–T5 in CI, P3–P4 on the local database.

## 2. Plan

Priority order: H, then M, then L. Status values: Planned / In progress / Done / Deferred.

**Where:**
- **CI:** runs in GitHub Actions on every push and PR.
- **Local:** needs local Supabase and is run by hand, with results recorded.
- **Manual:** human inspection.

| ID | Pri | Planned tests | Technique | Level | Where | Adequacy criterion | Day | Status |
|---|---|---|---|---|---|---|---|---|
| R2 | H | States: none, pending_sent, pending_received, friends. Events: send, accept, decline, remove, reverse send. Invalid: self-request, accept/decline with no pending request, remove a non-friend, any action while logged out | STT | Unit | CI | Every state × event pair in the STT table has a test (4 × 5 = 20, plus 5 invalid = 25) | Tue 24 | **Done** (24 Nov): 25/25 cells pass against the fake; model in [stt-friend-requests.md](stt-friend-requests.md) |
| R5 | H | Enrol → attendee count +1; enrol twice → still one row; unenrol → removed; event page lists friend attendees only, excluding self, sorted; non-friend attendee not named | Flow (E2E over fakes) | Integration | CI | Each clause of R5 asserted in at least one flow; friend / non-friend / self partitions covered | Tue 24 | **Done** (24 Nov): 16 tests. All 4 clauses are asserted at repository, view-model and screen level; all partitions, including pending in both directions; 0 act warnings |
| R13 | H | Mocked Supabase error and rejection for `getEvent` (error state), `getAllEvents` (empty list), and Home `load()` (**TDD bug fix**: red test first, then try/catch); Nominatim 500, network reject and timeout → no suggestions, no crash | Fault injection | Integration | CI | Every external call site listed in R13 has an error case and a rejection case; no unhandled rejection in the Jest output | Wed 25 | Planned |
| R9 | H | Domains: supported, unsupported, upper-case supported (`EPFL.CH`), subdomain (`x.epfl.ch`), missing `@`; assert sign-out + message, and no `users` insert, on reject | EP | Integration | CI | Every domain partition has a case; the case-sensitivity finding (requirements §6.1) is checked against the trigger once local Supabase is up | Wed 25 | **Client gate done** (24 Nov): D1–D8 and property P1 pass. Finding 9 (missing trim) was found by D7 and fixed test-first (v1.11). The trigger's case-sensitivity is pending at DB level (Thu 26), with model evidence attached |
| R8 | H | **Scoping decision:** tables `events`, `associations` and `event_attendees` only. Roles: student, admin of another club, club admin, app admin. Operations: select, insert, update, delete. University: own / other | Decision table | System | Local | Every cell of role × operation × university for the 3 tables has a test (4 × 4 × 2 × 3 = 96, generated with `it.each`) | Thu 26 | **Done** (24 Nov, ahead of schedule): 87/96 at first; **96/96 after findings 11 and 12 were fixed locally (migration 008, v1.22)**. Supplementary blocks: X2 (finding 13); push_tokens (findings 14 and 15, which confirm O2 and O1); F1–F3 (finding 1 downgraded); anon all pass. O5 recorded. Decision table: [rls-decision-table.md](rls-decision-table.md) |
| R10 | H | Seed one user in `event_attendees`, `user_association_subscriptions`, `association_admins`, `friend_requests` (both directions) and `push_tokens`; invoke `delete-account`; assert 0 rows in each and no auth user. Negative: no `Authorization` header → 401, nothing deleted | Before/after state check | System | Local | Every table the user can appear in is checked, plus the auth user and the no-JWT case | Thu 26 | **Done** (25 Nov): D1–D8 and S1–S5 pass against the real function. Finding 16 (Storage photos) fixed locally (production pending). Atomicity recorded as O7 |
| R2 (Supabase) | H | Re-run the identical STT table (`test-utils/friendRequestStt.table.ts`) against `userRepositorySupabase` on the local Supabase, signing in as A and B. Expected: 9 red cells (requirements finding 7), then fixed TDD-style: red commit, then fix | STT, TDD | System | Local | All 25 cells pass against Supabase, with each of the 9 fixes preceded by its red test | Thu 26 | **Run** (24 Nov, ahead of schedule): 16/25 pass. The 9 cells predicted by finding 7 fail, all confirmed and none new, and are pinned as `it.failing`. The TDD fix of finding 7 is still to do |
| R1 | M | EP/BVA: free with amount, paid with null, 0, 0.005, 999999.99, no currency → CHF. PBT: format regex for any finite amount ≥ 0. Stryker on `Event.ts` | EP/BVA, PBT, mutation | Unit | CI (Stryker local) | Every partition and boundary has a case; the property holds for 1000 generated inputs; mutation score ≥ 70% on `Event.ts` | Fri 27 | Planned |
| R3 | M | Filter (All, For You) × query (empty, title hit, category hit, case variant, no hit); For You ordering: enrolled before subscribed-not-enrolled; unsubscribed club excluded | EP | Integration | CI | Every filter × query cell has a case, plus one ordering case | Fri 27 | Planned |
| R6 | M | Title/description: empty, whitespace-only, valid. Start date: missing, `2026-02-30`, `2026-13-01`, valid. Time: `24:00`, `23:59`, `00:00`. Save not called on any invalid input | EP/BVA | Unit | CI | Every partition and boundary has a case | Fri 27 | Planned |
| R7 | M | Users: subscribed + prefs on + token (receives), subscribed + muted, subscribed without token, not subscribed. Assert recipients and payload `{type, eventId, associationId}`. Needs the injectable URL (§1) | EP | System | Local | Every recipient partition has a case; payload fields asserted | Fri 27 | Planned |
| R11 | M | Add the missing exactly-6-character boundary; existing cases cover <6, mismatch, wrong old password, and success | BVA | Integration | CI | Boundaries 5 and 6 both tested; update never called without a successful re-auth | Fri 27 | Partly done |
| R12 | M | Render the root layout, fire the mocked notification-response listener with a valid payload (navigates) and with null, an unknown type and a non-object (no `router.push`) | EP | Integration | CI | One valid and at least three invalid partitions through the real listener | Wed 25 | **Done** (24 Nov): 17 tests. The wiring is covered, with one oracle applied to every push. B4–B8 found finding 10 (path injection), which is fully fixed test-first in v1.13 and v1.14. The cold start is open question Q1 (manual check) |
| R14 | M | Seeded 1000-event fixture; time the extracted Home filter (all 4 filter × query modes) and calendar `getGroupedEvents` | Performance (repeated timing) | Unit | CI + local | p95 ≤ 16 ms over 200 runs, on both CI and local | Sat 28 | Planned |
| R15 | M | Query length 2 → 0 fetches, 3 → 1; typing burst with fake timers at 599 ms → 0 fetches, 600 ms → 1; 5 keystrokes in one burst → 1 fetch | BVA | Unit | CI | Both thresholds tested on each side; fetch count asserted exactly | Sat 28 | Planned |
| R4 | L | PBT over (year 1970–2100, month 0–11): length % 7 = 0, first cell is Monday, all days of the month present once. BVA: Feb 2028 (leap), a month starting on Monday, a month starting on Sunday. Day list: exact-day events only, enrolled first | PBT, BVA | Unit | CI | Properties hold for 1000 runs; every listed boundary has a case | Sat 28 | Planned |
| R16 | L | All 6 locale files have identical key sets; lint for hardcoded JSX strings, with the count recorded | Static analysis | Unit (static) | CI | Key parity enforced in CI; hardcoded-string count recorded as baseline (not fixed in this period) | Sun 29 | Planned |
| R17 | L | Unit: preference persists to and is restored from AsyncStorage, and invalid stored values are ignored. Manual: screenshots of 8 main screens in light and dark; static count of colour literals | Inspection + unit | System | CI (unit) + Manual | Persistence cases pass; every main screen inspected in both themes against a checklist | Sun 29 | Planned |
| R18 | L | `eslint-plugin-react-native-a11y` over `app/` and `src/ui/`; record the violation count | Static analysis + inspection | System | CI (lint) + Manual | Lint runs in CI with a recorded baseline; manual screen-reader pass of sign-in → enrol flow **if a device is available** | Sun 29 | Planned |

### Planned new requirement (TDD worked example)

| ID | Pri | Planned tests | Technique | Level | Where | Adequacy criterion | Day | Status |
|---|---|---|---|---|---|---|---|---|
| R19 | H | Reset-password screen (`TODO.md`): reads the recovery token from the deep link; new and confirm fields (empty, mismatch, < 6, exactly 6); calls `updateUser` on valid input; error message on failure; redirects to tabs on success | TDD (red → green → refactor), EP/BVA | Integration | CI | Every clause has a test committed red before the implementation; all green after | Wed 25 | **Done** (24 Nov), C1–C10. Cycle 1: 32 red tests, then green (42 R19 tests), then a refactor (v1.5). Cycle 2: C10 red (U7), then green (v1.7). Manual step A7 (dashboard redirect URL) remains |

R19 was added to `requirements.md` on 24 Nov. It has clauses C1–C9, including C8 (`redirectTo` in both reset-email calls) and C9 (the auth gate), plus the token-handling assumptions A1–A8.

### Process tasks (not requirements)

| Task | Day | Done when |
|---|---|---|
| Fix the `act(...)` warnings in the test run (45–48 per full run on 24 Nov; the count varies between runs, which itself points to timing-dependent async loads) | Sat 28 | 0 "not wrapped in act" warnings in a full run |
| Add ESLint (with the a11y plugin) to CI as a step after the type check | Sat 28 | The CI step runs; a baseline of violations is recorded rather than failing the build |
| Code review against a checklist built from the inspection findings (8 as of 24 Nov; [requirements.md §6](requirements.md#6-findings-during-analysis)) | Sun 29 | Each finding is marked fixed, tested, or accepted with a reason |

## 3. Traceability matrix

All paths are under `__tests__/` unless stated.

| ID | Existing tests (24 Nov) | Planned new tests |
|---|---|---|
| R1 | `model/eventUtils.test.ts`, `components/EventCard.test.tsx` | `model/eventPrice.property.test.ts`; Stryker config |
| R2 | `model/userRepositoryLocal.test.ts`, `hooks/useManageFriendsViewModel.test.ts`, **`model/friendRequestStateMachine.test.ts`** (done, 25 cells; table in `test-utils/friendRequestStt.table.ts`), **`db/friendRequestStateMachine.supabase.test.ts`** (same table, real repository on local Supabase: 16/25, 9 `it.failing` for finding 7) | TDD fix of finding 7 (the 9 cells flip) |
| R3 | `screens/HomeScreen.test.tsx` | `screens/HomeFilter.test.tsx` |
| R4 | `screens/CalendarScreen.test.tsx` | `hooks/useCalendarGridViewModel.property.test.ts` |
| R5 | `flows/enrollmentFlow.test.ts`, `screens/EventDetailsScreen.test.tsx`, **`flows/friendsAttendeeFlow.test.tsx`** (done, 16 tests) | — |
| R6 | — | `hooks/useAddEditEventViewModel.validation.test.ts` |
| R7 | — | `db/notifyNewEvent.db.test.ts` |
| R8 | `model/UserPermissions.test.ts`, `flows/adminFlow.test.ts` (client side); **`db/rlsPolicies.db.test.ts`** (done 24 Nov: 96 cells plus N1–N12, X1–X2, P1–P3, F1–F3; decision table `docs/testing/rls-decision-table.md`) | TDD fixes for findings 11–15 (policy migrations; the app's token save) |
| R9 | `screens/SignInScreen.test.tsx`; **`model/userRepositorySupabase.domainGate.test.ts`** (done 24 Nov: D1–D8, P1; D7 drove the finding 9 fix); evidence `docs/testing/evidence/r9-property-vs-case-sensitive-model.txt` | DB trigger check on local Supabase (Thu 26) |
| R10 | `screens/SettingsScreen.test.tsx` (client side only), **`db/deleteAccount.db.test.ts`** (done 24 Nov: D1–D8, FK-discovery oracle) | — |
| R11 | `hooks/useChangePasswordViewModel.test.ts`, `screens/ChangePasswordScreen.test.tsx` | extend `hooks/useChangePasswordViewModel.test.ts` |
| R12 | `model/notificationPayloadGuard.test.ts`, **`screens/RootLayoutNotificationTap.test.tsx`** (done 24 Nov: N1–N10, B1–B8, L1; B4–B8 drove the finding 10 fix) | manual device check for open question Q1 (cold-start tap) |
| R13 | `screens/EventDetailsScreen.test.tsx`; **`robustness/homeLoadFailure.test.tsx`** (Home `load()`, red 24 Nov) | `robustness/backendFailures.test.tsx` (other call sites) |
| R14 | — | `perf/filterAndGroup.perf.test.ts` |
| R15 | — | `hooks/locationSearchRate.test.ts` |
| R16 | — | `static/i18nKeyParity.test.ts`; ESLint rule |
| R17 | `screens/SettingsScreen.test.tsx` | `model/themeStore.test.ts`; `docs/testing/inspection/dark-mode.md` |
| R18 | — | ESLint a11y; `docs/testing/inspection/accessibility.md` |
| R19 | `hooks/useChangePasswordViewModel.test.ts` (reset-email assertion updated to C8) | **red, written 24 Nov:** `hooks/useResetPasswordViewModel.test.ts`, `screens/ResetPasswordScreen.test.tsx`, `hooks/passwordResetRedirect.test.ts`, `navigation/authGate.test.ts` |

## 4. Targets

These are initial values, to be evaluated against results on Sun 29.

| Target | Today | Initial target | Why this number |
|---|---|---|---|
| Line coverage, overall | 48.65% | ≥ 60% | The planned tests reach about 200 currently unexecuted lines, mostly in untested hooks (R6/R15 alone: 83 lines). 60% is reachable in 6 days without testing for coverage's sake. |
| Branch coverage, overall | 39.05% | ≥ 48% | Branches grow more slowly than lines because UI branches (loading, empty, theme) remain. +9 points matches the EP/BVA work planned on branch-heavy code. |
| Line / branch coverage, `src/model` | 43.95% / 36.86% | ≥ 70% / ≥ 60% | The model layer holds the logic most requirements trace to. It is low only because the Supabase repositories are near 0%; R9 and R13 exercise them through the mocked client. |
| Mutation score, `src/model` logic | not measured | ≥ 70% | Scope: `src/model` excluding `*Supabase.ts`, `db/supabaseClient.ts` and type/enum files (those are covered at DB level or have no logic). 70% is a common first bar; equivalent mutants make 100% unrealistic. |
| R14 timing | not measured | p95 ≤ 16 ms over 200 runs | One frame at 60 fps. p95 rather than mean, because runner timing is noisy and the tail is what users notice. |
| Flakiness | not measured | 0 failures in 20 consecutive full local runs, plus every CI run this week | Date and timezone flakiness was already found once (Calendar). 20 runs gives reasonable confidence at low cost (about 6 s per run). |

When coverage rises, `coverageThreshold` in `package.json` is ratcheted to the new floor, as done on 24 Nov.

## 5. Entry and exit criteria

**Entry, for any requirement's tests:**
- the requirement is in `requirements.md`;
- `main` is green in CI;
- the tools the technique needs are installed;
- for System-level tests, the local Supabase is running with all migrations applied.

**Exit, for one requirement:**
1. The planned tests are written and committed. For new behaviour or bug fixes, the red commit comes before the green one.
2. The adequacy criterion in section 2 is met.
3. CI is green, or the local run's result is recorded for Local tests.
4. The traceability matrix and Status column are updated.
5. Any defect found is fixed with a regression test, or recorded with its risk.

**Exit, for the plan (by Sun 29 Nov):**
- Every H requirement, plus R19, meets its adequacy criterion.
- Every M requirement is Done, or Deferred with a recorded reason and risk.
- Every L requirement has at least its static or inspection part done.
- The coverage threshold has been ratcheted to the final floor, and the targets in section 4 are reported as met or missed, with the reason.
- The flakiness target has been met.
- Section 7 has been updated with what actually happened.

## 6. Plan history

| Version | Date | Change | Ref |
|---|---|---|---|
| v0 | before 24 Nov | No test plan. Tests were written alongside features, and coverage counted only imported files. Tag `st-baseline`. | `f865188` |
| — | Tue 24 Nov | Two Calendar tests failed outside June 2026. The clock was frozen and the timezone pinned to UTC. | `4885631` |
| — | Tue 24 Nov | Coverage made honest: 67.87% → 48.56% lines once all `src/` and `app/` files were counted. A global threshold was added as a ratchet. | `33f0eca` |
| — | Tue 24 Nov | CI added: `npm ci`, then `tsc`, then tests with coverage. The new type check exposed 2 app defects: a notification handler missing required fields, and an unsafe payload cast. Both were fixed, along with the `npm ci` peer conflict. | `9fd9061`, `3657f3c`, `e6839ba` |
| — | Tue 24 Nov | Actions moved to Node 24. CI evidence recorded: a green run, and a deliberately failing PR #1 whose fault was caught by 8 tests at 3 levels. | `c6619d0`, `65a2ff5` |
| — | Tue 24 Nov | Partition and boundary tests for the payload guard; the branch threshold was ratcheted from 38 to 39. | `de6a25c` |
| v1 | Tue 24 Nov | Requirements analysis (R1–R18), and this test plan. | `6708965`, this file |
| v1.1 | Tue 24 Nov | R2 done. State-transition model of friend requests ([stt-friend-requests.md](stt-friend-requests.md)), with 25 cells tested 1:1 from a shared table. All pass against the fake. Comparing with Supabase found a defect against R2: 9 invalid actions report success (requirements finding 7). A missing withdraw feature was also found (finding 8). Added a Thu 26 item to re-run the table against Supabase. No threshold change: coverage rose to 48.76% lines / 39.51% branches, but no floor moved. | this change |
| v1.2 | Tue 24 Nov | R5 done: 16 integration tests in `flows/friendsAttendeeFlow.test.tsx`. Each test is driven through the repository, the view model and the event screen (enrol/unenrol by pressing the button). They cover partitions friend, non-friend, self and pending (both directions). Where R5 is silent, the expected outcome was taken from the code and marked in the test names: double-enrol rejection, unenrol when not enrolled, logged out, alphabetical order, the "+N more" summary. No defects found. Threshold ratcheted to 49 / 46 / 40 / 43 (lines / statements / branches / functions). The act-warning count was found to vary between runs (45–48). | this change |
| v1.3 | Tue 24 Nov | **R19 red** (TDD worked example). R19 written with clauses C1–C9 and assumptions A1–A8. Tests written before the implementation: 32 new tests in 4 files, plus 1 updated assertion. Stubs make tsc pass, so all 31 failures are assertion failures. C9 (the auth gate) added as a third testability change. Brought forward from Wed 25. | this change (red commit) |
| v1.3a | Tue 24 Nov | **R19 red corrected** before green, found by checking the library source. Assumption A5 was wrong: Expo Router does expose the URL fragment (as `params['#']`), and the `useURL()` the screen test pinned misses reset links opened while the app is already running. The screen test now supplies the link through router params, A5 is rewritten with the reason, and new red test U6 covers a link opened while the app is running. R19 now has 32 failing tests. | this change (red commit) |
| v1.4 | Tue 24 Nov | **R19 green.** Implemented the reset view model (manual link parsing, the C3 validation order, `setSession` then `updateUser`, error handling, redirect), the screen (link from route params; i18n keys added to all 6 locales, parity 138 keys; theme tokens as on the change-password screen), `redirectTo` in both reset-email calls, `getAuthRedirect`, and the root layout calling it (testability change #3 done). All 42 R19 tests pass with no test or mock changed, and 0 act warnings in the R19 files. Threshold ratcheted to 51 / 49 / 43 / 44. Manual step left: A7, the dashboard redirect URL. | this change (green commit) |
| v1.5 | Tue 24 Nov | **R19 refactor**, behaviour-preserving, with no test file changed. Extracted `src/ui/components/PasswordField.tsx` (optional label and show/hide toggle; other `TextInput` props passed through), now used by both the change-password and reset-password screens. Added `MIN_PASSWORD_LENGTH` (`src/model/user/passwordPolicy.ts`), used by the sign-up, change-password and reset checks. The rendered `TextInput` props of both screens were dumped before and after and are identical. 454/454 pass, with 0 act warnings in the R19 and change-password files. Lines threshold ratcheted from 51 to 52. | this change (refactor commit) |
| v1.6 | Tue 24 Nov | **R19 C10 red.** C10 was added to R19: an invalid link offers "Back to sign in", which navigates to `/sign-in`. It closes the dead end created by C9's gate exemption. Two new screen tests: U7 (invalid link, press → `/sign-in`) fails on an assertion (`Unable to find an element with text: Back to sign in`). U8 (valid link, button not offered) passes in red, as expected, because the button doesn't exist yet; it becomes meaningful at green, where it stops the button leaking into the valid state. R19 moved back to Partial. | this change (red commit) |
| v1.7 | Tue 24 Nov | **R19 C10 green.** The invalid-link state now has a "Back to sign in" button that calls `router.replace(Routes.SIGN_IN)`, using the route constant rather than a hardcoded string. A `reset_password.back_to_sign_in` key was added to all 6 locales (parity 139 keys). U7 passes, and U8 still passes, so the button does not appear on a valid link. 456/456 pass, with no test or mock changed and 0 act warnings in the R19 files. Coverage 52.05 / 49.72 / 43.48 / 44.78; no floor rose, so no ratchet. R19 is fully covered (C1–C10). |  this change (green commit) |
| v1.8 | Tue 24 Nov | **R13 Home load red** (TDD bug fix, branch `fix/home-load-errors`). Six fault-injection tests in `robustness/homeLoadFailure.test.tsx`. H1, H2 and H5 fail on "Unable to find an element with text: Failed to load events". H3 fails on `refreshing` (expected false, received true). H4's visible assertion (events render) already passes; it fails only because Jest reports the leaked rejection. H6, the control, passes. An `unhandledRejection` probe was tried and removed: `process.on` does not fire inside Jest's sandbox, so keeping it would have been a vacuous assertion. Jest's own detection of unhandled rejections covers that case instead. | this change (red commit) |
| v1.9 | Tue 24 Nov | **R13 Home load green.** `app/(tabs)/index.tsx`: `load()` catches failures of `getAllEvents`/`getCurrentUser` and shows an error banner ("Failed to load events" with Retry, `accessibilityRole="button"`, existing i18n keys). The per-user calls are handled separately, so the events still show. `onRefresh` uses `finally`, so the spinner always stops. H1–H6 pass, with no test or mock changed and 0 act warnings in the new file. Side effect: the existing `HomeScreen.test.tsx` shows about 3 more act warnings (13 → 16–17), from the extra `setLoadError(false)` state update in tests that don't await the load. That belongs to the Sat 28 act-warnings task. 462/462 pass. Statements threshold ratcheted from 49 to 50. Finding 2 fixed. | this change (green commit) |
| v1.10 | Tue 24 Nov | **R9 domain gate.** fast-check 4.11.0 installed. New `model/userRepositorySupabase.domainGate.test.ts` drives the sign-in view model through the real Supabase repository over the mocked client, which gained `auth.getUser`. It covers partitions D1–D8 (supported, unsupported, upper-case, subdomain, missing @, empty, trailing whitespace, profile already exists) and property P1 (case variants, generated from `fc.domain()` plus two fixed domains; seed 20261124, 200 runs). P1 holds for the client gate. Against a case-sensitive model of the SQL trigger it fails, shrinking to `epfl.cH` (evidence saved). D7 found finding 9 (domain not trimmed) and is pinned with `it.failing`. 471/471 pass: the previous 462 are unchanged, plus 9 new. Thresholds ratcheted to 53 / 50 / 44 / 45. | this change |
| v1.11 | Tue 24 Nov | **Finding 9 fixed** (R9, TDD, branch `fix/domain-trim`). Red: D7 changed from `it.failing` to a normal test; it failed with `signOut` called (a supported user rejected). Green: `getCurrentUser` trims the auth email once before deriving the domain, the stored email and the display-name fallback, so a whitespace-only email now takes the existing reject branch. D7 passes, the other partitions are unchanged, and 471/471 pass. Coverage 53.34 / 50.93 / 44.83 / 45.24; no floor rose. | this change (green commit) |
| v1.12 | Tue 24 Nov | **R12 wiring.** New `screens/RootLayoutNotificationTap.test.tsx` renders the root layout, using `USE_LOCAL_DATA`, a mocked `getExpoPushToken`, and a test-local renderable `Stack`. It fires the captured tap listener with partitions N1–N10, boundaries B1–B6 and lifecycle L1. Every push is checked by one single-segment oracle. B4–B6 found finding 10 (ids put into the route unencoded: `/event-details/../admin`, `/event-details/1/attendees`, `/association/../admin`); the severity is rated with the precondition that the attacker can send to the user's push token, and the cases are pinned with `it.failing`. Cold-start tap handling recorded as open question Q1, with manual device-check steps. No shared mock changed. 488/488 pass (the previous 471 unchanged, plus 17). Thresholds ratcheted to 55 / 52 / 45 / 46. | this change |
| v1.13 | Tue 24 Nov | **Finding 10 fixed** (R12, TDD, branch `fix/notification-route-encoding`). Red: B4–B6 changed from `it.failing` to normal tests asserting one push to the exact encoded route, plus the single-segment oracle; they failed with e.g. `Received: "/event-details/../admin"`. Green: `app/_layout.tsx` wraps both ids in `encodeURIComponent`. 17/17 and 488/488 pass, with no test changes in green; no floor rose. Residual gap found while checking the oracle: `encodeURIComponent('..')` is `'..'`, so a bare `..` id still escapes. Proposed as B7 for a follow-up cycle. | this change (green commit) |
| v1.14 | Tue 24 Nov | **Finding 10 fully fixed** (dot-only ids, same PR). Red: B7 (`eventId: '..'`) and B8 (`'.'`) added, expecting no navigation; they failed with one push each, `/event-details/..` and `/event-details/.`. Green: `_layout.tsx` adds `isRoutableId`, which rejects an empty or dot-only id, so the code falls through as it already did for an empty id. No test changes. 19/19 and 490/490 pass. Branches threshold ratcheted from 45 to 46. | this change (green commit) |
| v1.15 | Tue 24 Nov | **Local DB test environment.** `supabase init` (config.jsonc, plus its `.gitignore` for `.temp`, `.branches` and `.env.*`). `supabase/.temp/` untracked, as it held the real project ref and org identifiers but no secrets. `add_push_tokens.sql` renamed to `006_…` so the CLI applies it. Idempotent `seed.sql` (epfl.ch). `supabase start` and `db reset`: 6 migrations plus the seed, no errors. A separate runner (`npm run test:db`, `jest.db.config.js`, Node environment; ignored by `npm test`) and `tsconfig.db.json` (Node types kept out of the app). The helper reads the local URL and keys from `supabase status` and refuses any non-localhost host. Smoke test: 3/3. The drift check found nothing missing, plus observations O1–O4 (push-token upsert without `user_id`, a world-readable `push_tokens` policy, notification preferences never synced, a seed overlap). CI: not yet, local only (Docker start-up cost; one smoke suite). `npm test` still 490/490, coverage unchanged. | this change |
| v1.16 | Tue 24 Nov | **R2 state table on the real Supabase repository** (local stack). New `db/friendRequestStateMachine.supabase.test.ts` drives the unchanged `userRepositorySupabase`, swapping its client per actor with `jest.mock`; no app seam was needed. Each cell uses fresh users, a service-client setup, and checks the result and the end state from both sides. Run 1 (no cells marked as expected failures) is saved to `evidence/r2-supabase-run1.txt`. It failed exactly the 9 cells predicted by finding 7, all on the result assertion (a 0-row update or delete reported as success; rows unchanged; no RLS or DB error hidden). No new divergences. Those 9 are pinned as `it.failing`. Two consecutive runs were identical (29/29) and left no test users or rows. | this change |
| v1.17 | Tue 24 Nov | **R8 RLS decision table** on the local Supabase. `rls-decision-table.md` was written first, with R8 as the oracle and decisions D1–D7 where R8 is silent. `db/rlsPolicies.db.test.ts` has 96 cells plus anon (N1–N12), self-enrolment (X1–X2), push_tokens (P1–P3) and the trigger's email case (F1–F3). Every cell asserts the real effect through the service client and records the API response. Run 1 (nothing marked) is saved to `evidence/r8-rls-run1.txt`: 13 divergences, all effect mismatches. **New findings:** 11 (insert policies ignore admin status, medium-high), 12 (the app admin reads and deletes other universities' data, medium), 13 (enrolment in other-university events, low), 14 (push tokens world-readable, which confirms O2; high), 15 (the token save always rejected and ignored, which confirms O1; high, functional). Finding 1 downgraded: Auth lower-cases emails before the trigger. O5 recorded (attendee rows readable university-wide). The helper now accepts a domain. Two runs identical (146/146), no leftovers. | this change |
| v1.18 | Tue 24 Nov | **Findings 14/15 RED** (branch `fix/push-tokens`), after the refactor commit (testability change #4). CI: `model/pushTokens.test.ts` T1–T4 (the save carries `user_id`; skipped when signed out; the error is surfaced and logged; sign-out removal of the in-memory token, then forgotten) and `SettingsScreen.test.tsx` T5 (sign-out removes the token **before** `signOut`, with no argument). DB: P1–P3 are no longer `it.failing`; P3 now drives the real `savePushToken`; new P4 covers the same device with a new user after sign-out. All fail on assertions: CI 5 (490 others pass), DB P1–P4 (143 others pass). Evidence: `evidence/f14-15-red.txt`. | this change (red commit) |
| v1.19 | Tue 24 Nov | **Findings 14/15 GREEN** (branch `fix/push-tokens`). Migration `007_fix_push_tokens.sql` drops the world-readable `push_tokens` policy (`notify-new-event` uses the service role, so it is unaffected). `pushTokens.ts`: the save carries `user_id`, is skipped when signed out, and surfaces and logs errors; `removePushToken()` deletes the in-memory token, then forgets it. `_layout.tsx`: the save is keyed on the signed-in user id. Settings: Sign Out removes the token before `signOut`. `supabase db reset` applied 7 migrations. `test:db` 147/147 twice, same results, no leftovers (`evidence/f14-15-green.txt`); P1–P4 now pass. `npm test` 495/495, with no test or mock changed in green. Thresholds ratcheted: statements 52 → 53, functions 46 → 47. Production pending: migration 007 plus the app build. Residual risk recorded (a token stays with a user who never signs out). | this change (green commit) |
| v1.20 | Tue 24 Nov | **DB tests in CI.** New job `db-tests` in `ci.yml`: Supabase CLI 3.4.0 (`supabase/setup-cli`) and `supabase start` excluding the services the tests don't use (realtime, storage-api, imgproxy, mailpit, postgres-meta, studio, edge-runtime, logflare, vector, supavisor), then `npm ci` and `npm run test:db`, with `supabase stop` always. No secrets. Verified locally with the same exclusions: all 7 migrations and the seed apply; `test:db` 147/147 (the existing `it.failing` marks keep it green). The evaluation's stretch goal is done. | this change |
| v1.21 | Tue 24 Nov | **Findings 11/12 RED** (branch `fix/admin-write-policies`). Removed `it.failing` from exactly the 9 cells of findings 11 (associations INSERT own by S, CA, OA; events INSERT own by S, OA) and 12 (associations and events SELECT and DELETE other by AA); X2 (finding 13) stays `it.failing`. `test:db`: those 9 fail on the effect assertion (`Expected: false`, `Received: true`) and the other 138 pass (`evidence/f11-12-red.txt`). Expected CI: `db-tests` ✕, `test` ✓. | this change (red commit) |
| v1.22 | Tue 24 Nov | **Findings 11/12 GREEN.** Migration `008_fix_admin_write_policies.sql` replaces the `FOR ALL` write policies on `associations` and `events` with per-operation INSERT, UPDATE and DELETE policies (`TO authenticated`; own university; club admin or app admin; club create app-admin only; an event's club in the same university; no SELECT). `supabase db reset` applied 8 migrations. `test:db` 147/147 twice, same results, no leftovers (`evidence/f11-12-green.txt`). A per-cell effect comparison with R8 run 1 shows only the 9 cells changed; the other 87, anon and X1 are unchanged, and X2 (finding 13) still diverges. App regression check: every club and event write call site still allowed. The fakes enforce no permissions (drift noted). `npm test` 495/495, `tsc`, `typecheck:db` clean. Production pending: migration 008. | this change (green commit) |
| v1.23 | Tue 24 Nov | **R10 account deletion** (branch `test/r10-delete-account`). `db/deleteAccount.db.test.ts` calls the real `delete-account` function (served by `supabase start`; edge-runtime no longer excluded in CI). The oracle is independent of the function's own list: every foreign key to `public.users` or `auth.users`, from `pg_catalog`. D1–D8 all pass on the first run. D3 is rejected by the function (no header), D4 by the gateway's `verify_jwt` (garbage JWT), D6 by the function's `getUser()` (dead token). D7 leaves a club with 0 admins. D8 (local fault-injection trigger, removed afterwards) shows non-atomic deletes; the partial state is in `evidence/r10-d8-partial-state.txt`, recorded as **O7** (low; retry completes). Profile photos in the public `association-images` bucket aren't deleted: **finding 16** (medium; untested because `storage-api` is excluded). R10 stays partial. `pg` dev dependency for `sql()`, chosen over `supabase db query`, which names the remote project in its output. `test:db` 156/156 twice, no leftovers, the trigger gone. | this change |
| v1.24 | Wed 25 Nov | **Finding 16 RED** (branch `fix/f16-delete-account-photos`). `storage-api` is enabled locally and in CI (removed from `-x`). New `db/deleteAccountStorage.db.test.ts`, with headers written for the fixed behaviour. S1 (2 photos uploaded with the real `uploadImage`; removed, URLs stop serving) fails: 2 left, URLs 200. S4 (105 objects, more than one `list()` page) fails: 105 left. S5 (an injected storage fault leaves the account intact, the photo step named) fails: 200 and the account deleted. S2 and S3 pass as guards. Evidence: `evidence/f16-red.txt`. Also: a storage write-policy probe (candidate finding, `evidence/storage-policies-probe.txt`), O6 recorded, and a read-only orphan-photo query added to finding 16. | this change (red commit) |
| v1.25 | Wed 25 Nov | **Finding 16 GREEN.** `delete-account` removes everything under `association-images/users/<userId>/` first (step 0: paged `list()` of 100 plus `remove()`, recursing into folders, with a no-progress guard), and returns `500 "Failed deleting profile photos"` before touching any row. S1–S5 pass (URLs now 400; 105 objects removed; a storage fault leaves the account intact), and R10 D1–D8 still pass. `test:db` 161/161 twice, same results, no leftovers (rows, objects, triggers); `evidence/f16-green.txt` (UUIDs redacted). The storage-first trade-off is recorded in O7. The storage-policy candidate is numbered **finding 17** (medium, open). R10 is now covered. Production pending: deploy the function. | this change (green commit) |
| v1.26 | Wed 25 Nov | **Finding 17 RED** (branch `fix/f17-storage-policies`). New `db/storagePolicies.db.test.ts`: a storage write-policy decision table of 7 actors × 9 paths × 3 operations (insert, upsert, delete) = 186 cells. Paths come from the app's real call sites, and the headers are written for the fixed behaviour. The oracle is effect-based (`storage.objects` as postgres; the API response recorded, not asserted). **66 cells fail as predicted:** 42 foreign inserts allowed, and 24 own upserts or deletes denied. 120 guards pass. Other suites unchanged (`test:db` 66 failed, 282 passed, 348 total). No leftovers. Evidence: `evidence/f17-red.txt` (UUIDs redacted). Also recorded: **finding 18** (a new club's logo and banner are never linked; low) and a dead-code note on `uploadEventImage`. | this change (red commit) |
| v1.27 | Wed 25 Nov | **Finding 17 GREEN.** A prep commit first changed only F16 S2's setup: it now uploads the club image as that club's admin, since a plain student no longer may. Migration `009_fix_storage_policies.sql` replaces the two bucket-wide INSERT policies with 9 per-operation, path-scoped policies, each `TO authenticated`: own `users/<uid>/`; `<clubId>/{logo,banner}/` and `event-images/<clubId>/events/` for the club's admin or an app admin of the same university. It also adds `can_manage_club_files(text)`, with a uuid check before the cast and `EXECUTE` for authenticated only. Reads are unchanged. All 186 cells pass (66 flipped, 120 guards unchanged). `test:db` gives 348/348 twice, identical, with no leftovers. F16 S1–S5 and R10 D1–D8 pass. The app regression check is OK; only the dead `uploadEventImage` path is denied. Evidence: `evidence/f17-green.txt`. Production pending: K applies 009 in the SQL Editor. | this change (green commit) |
| v1.28 | Wed 25 Nov | **R7 new-event push fan-out** (branch `test/r7-push-fanout`). A refactor commit first lets `notify-new-event` read `EXPO_PUSH_URL` (default unchanged), passed through `config.jsonc` `edge_runtime.secrets` (a plain `supabase start` still works); CI sets it on the start step. New `db/notifyNewEvent.db.test.ts` (18 tests, about 2 s): a capture server on `0.0.0.0:54390` replaces Expo, reached by the function through `host.docker.internal`, and a guard refuses to run unless the served function points there (verified with the variable unset). P1–P6 and E1–E3 pass; E5 is recorded as O8. Run 1 failed exactly E4, E6, X1 and X2, now `it.failing` as **findings 20** (more than 100 recipients in one Expo request, so nobody is notified; medium), **21** (DB errors read as "no subscribers"; low to medium) and **19** (the anon key, or any user's JWT, can push arbitrary text to any club's subscribers; high). `test:db` 366/366, no leftovers, the privilege restored. Evidence: `evidence/r7-run1.txt`. The DB webhook isn't defined in the repo (dashboard only). R7 is now partial. | this change |
| v1.29 | Wed 25 Nov | **Findings 19–21 RED** (branch `fix/f19-21-notify-new-event`). In `db/notifyNewEvent.db.test.ts`, `it.failing` is removed from E4, E6, X1 and X2. Headers are written for the fixed behaviour: only the webhook's service-role bearer token, the event re-read from the DB, Expo chunks of 100 each checked, and DB errors reported as 500 naming the step. New tests: E7 (a failing 2nd chunk → non-2xx naming chunk 2/2, `sent` 100) and X3–X5 (no header → 401; a made-up event id → no push; a forged title or club → DB values only). The capture server gains a `failSecond` mode. **8 fail as predicted** (E4, E7, E6, X1–X5; every one answered 200 and the probes pushed). The other 14 R7 tests and the other 6 suites pass (`test:db` 8 failed, 362 passed, 370 total). No leftovers. Evidence: `evidence/f19-21-red.txt`. | this change (red commit) |
| _…_ | | _Next entries added as the plan changes._ | |

## 7. Evaluation of the plan

### Strengths
- **Traceable and risk-ordered.** Every requirement has a technique chosen to fit it, an adequacy criterion and a planned day, and the H items come first.
- **Varied techniques**, each matched to the requirement: state transitions for friend requests, a decision table for RLS, properties for the calendar, fault injection for failures, and percentiles for timing.
- **Criteria beyond coverage.** Partition and transition completeness, mutation score and percentiles are used, not just line coverage.
- **Enforced, not just promised.** CI blocks on type errors, failing tests and coverage below the threshold, and the threshold only moves up.
- **TDD evidence is planned early** (Wed 25), so it survives a schedule slip.

### Weaknesses, mitigations and accepted risks

| Weakness | Mitigation, or accepted risk |
|---|---|
| DB-level tests (R7, R8, R10) run locally only, not in CI, so a later migration could break RLS unnoticed | **Mitigation:** results recorded per run. **Stretch:** if local DB tests work by Thu 26, add a separate CI job that runs `supabase start` and `__tests__/db` (GitHub runners have Docker). **Done 24 Nov:** the CI job `db-tests` runs `npm run test:db` against a local stack on the runner. |
| R8 is scoped to `events`, `associations` and `event_attendees` | **Accepted risk:** the policies on `users`, `user_association_subscriptions`, `friend_requests`, `association_admins` and storage stay unchecked at DB level. They were chosen as lower risk because they are owner-only. Revisit if time allows. |
| The fake repositories can drift from the Supabase repositories, so a test can pass on the fake while the real one is wrong. The "declined" drift was already found, and the R2 table found 9 cells where Supabase reports success but the fake rejects (finding 7). | **Mitigation:** R9 and R13 test the Supabase repositories directly through the mocked client, and the code review on Sun 29 compares fake and real for R2's transitions. **Accepted:** full contract tests are out of scope. |
| Performance (R14) is measured in Node, not on a device, and the CI runner is noisy | **Mitigation:** p95 over 200 runs, measured both locally and on CI. **Accepted:** the numbers are relative regression signals, not device frame times. |
| The qualitative requirements (R16–R18) rely on inspection and linting | **Mitigation:** checklists and recorded counts make the inspection repeatable. **Accepted:** usability itself isn't tested, and the screen-reader pass depends on device access. |
| Six days is a tight schedule, with about 3 requirements a day | **Mitigation:** priority order; R19 and the Home fix are early; L items need only their static parts to exit. **Accepted:** some M items may end as Deferred. |
| Supabase/Docker setup risk: neither is installed yet, and the first `supabase start` and migration apply may fail. The migrations were written for the dashboard SQL editor, and `add_push_tokens.sql` doesn't follow the numbered naming. | **Mitigation:** setup comes first on Thu 26, with a fallback to a separate hosted test project (never production) if Docker isn't working by Thu evening. **Resolved 24 Nov:** the local stack runs, the 6 migrations apply after the `006_` rename, and the smoke test passes ([db-environment.md](db-environment.md)). |
| Stryker with the `jest-expo` preset may be slow or fail to start | **Mitigation:** run it on `src/model` only, outside CI. **Fallback:** record manual fault injection (as in PR #1) for `Event.ts` and `User.ts` if Stryker can't run. |
| Two testability changes (R7 URL, R14 extraction) modify code | **Mitigation:** each is done behind a passing test (§1), so behaviour is shown to be unchanged. |

### Re-planning triggers
- Local Supabase isn't running by Thu 26 evening: switch to the hosted test project, and move R7 to Sat.
- Any H requirement is still not Done one day after its planned day.
- A defect is found in an H area (security or data loss): fix it first, and push lower-priority work back.
- Stryker can't run by Fri 27 midday: use the fallback above, and change the mutation target to a recorded manual result.
- The coverage threshold fails in CI, or a flaky test appears: stop feature tests and fix the cause first.
- Each re-plan is recorded as a new row in section 6.
