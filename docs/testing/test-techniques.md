# Test techniques: catalogue and traceability

**Date:** 29 Nov 2026. **State:** `main` at `4eb9f1d` (PR #18 merged).

**Purpose:** for each testing technique this project uses, this catalogue records:
- where the technique is used;
- which requirements it serves;
- which findings it produced;
- where the evidence is.

**Sources:**
- requirement IDs and statuses: [requirements.md](requirements.md);
- finding numbers: requirements.md section 6 and the working log, `log.md`;
- test counts: [evidence/final/test-counts.txt](evidence/final/test-counts.txt), from the 29 Nov runs;
- PR numbers: `git log --oneline`.

Anything that could not be checked against those sources is marked **unverified**.

## Headline numbers (29–30 Nov, local: Apple M4 Pro, 14 cores, Node v23.9.0)

| Suite | Files | Tests | Result | `it.failing` | Evidence |
|---|---|---|---|---|---|
| Unit and integration (`npm test`) | 58 | 737 | 737 pass | 19 | [f48-green.txt](evidence/f48-green.txt) (30 Nov, after finding 48; [final/test-counts.txt](evidence/final/test-counts.txt) shows 717 on 29 Nov) |
| Performance (`npm run test:perf`) | 2 | 7 | 7 pass | 0 | [final/perf.txt](evidence/final/perf.txt) |
| DB, local Supabase (`npm run test:db`) | 10 | 406 | 406 pass | 12 | [cr01-cr02-green.txt](evidence/cr01-cr02-green.txt) (after PR #19; [final/db-tests.txt](evidence/final/db-tests.txt) shows 385 in 8 files, before it) |
| **Total** | **70** | **1150** | **1150 pass** | **31** | |

**Notes on these numbers:**
- **Coverage (`npm run test:coverage`, `src/` and `app/`):**
  - lines 62.57%, statements 60.4%, branches 52.6%, functions 51.72%;
  - thresholds are 61 / 59 / 51 / 50, all met;
  - the `src/` logic modules alone have 69.68% lines. Source: [final/coverage-summary.txt](evidence/final/coverage-summary.txt) and [final/coverage-by-file.txt](evidence/final/coverage-by-file.txt).
- **Mutation:** the latest whole-scope Stryker run (run 3) scored 94.59%. Source: [final/mutation-summary.txt](evidence/final/mutation-summary.txt).
- **A passing `it.failing` is reported by Jest as "passed".** The 31 known-defect checks are therefore included in the pass counts. Each one fails the moment its defect is fixed.

---

## 1. Equivalence partitioning and boundary values (EP/BVA)

**Definition:** the input domain is split into classes that the specification treats alike, and one value is tested per class, plus the values on and next to each class edge.

**Why it suits this app:**
- Most of the rules are input rules with sharp edges:
  - event form fields: dates, times, prices;
  - e-mail domains;
  - notification payloads;
  - password length;
  - the 3-character minimum and 1000 ms gap before a Nominatim (geocoder) request.
- Off-by-one and normalisation mistakes cluster at those edges.

**Requirements:** R1, R3, R4, R6, R9, R11, R12, R15, R19.

| Test file | Tests |
|---|---|
| `__tests__/model/eventUtils.test.ts` (R1 price formatting) | 12 |
| `__tests__/hooks/filterHomeEvents.test.ts` (R3: filter × query cross-product; finding 48: end time vs now) | 35 |
| `__tests__/hooks/useCalendarGridViewModel.test.ts` (R4: grid BVA) | 13 |
| `__tests__/hooks/useAddEditEventViewModel.validation.test.ts` (R6) | 46 |
| `__tests__/model/userRepositorySupabase.domainGate.test.ts` (R9, D1–D8) | 9 |
| `__tests__/hooks/useChangePasswordViewModel.test.ts` (R11) | 11 |
| `__tests__/model/notificationPayloadGuard.test.ts` (R12: N1–N10) | 23 |
| `__tests__/screens/RootLayoutNotificationTap.test.tsx` (R12: B1–B8, L1) | 19 |
| `__tests__/hooks/useAddEditEventViewModel.nominatimRate.test.ts` (R15) | 17 |
| `__tests__/hooks/useResetPasswordViewModel.test.ts` (R19) | 17 |

**Findings:**
- 9: the domain is not trimmed (partition D7);
- 10: path injection (boundaries B4–B8);
- 23 and 24: impossible dates and `24:00`;
- 26: whitespace-only queries;
- 30–34: R6 characterisation cases.

**Evidence:**
- the R6 red/green runs [evidence/r6-r15-red.txt](evidence/r6-r15-red.txt) / [evidence/r6-r15-green.txt](evidence/r6-r15-green.txt);
- the plan history in [test-plan.md](test-plan.md) (v1.13–v1.14 for finding 10; no separate evidence file was found for findings 9 and 10).

## 2. Decision tables

**Definition:** every combination of the conditions (role × table × operation × university) gets one column with its expected action. Each column is then executed as a test.

**Why it suits this app:** row-level security is a pure function of role, table, operation and ownership. A table makes the 96 combinations explicit, so none is skipped. It also traces each expectation back to its source.

**Requirements:** R8. It also covers finding 17 (storage write policies, which have no R-ID of their own).

| Test file | Tests |
|---|---|
| `__tests__/db/rlsPolicies.db.test.ts` (96 cells plus N1–N12, X1–X2, P1–P4, F1–F3) | 118 |
| `__tests__/db/storagePolicies.db.test.ts` (storage decision table) | 187 |

**Findings:**
- 11: any member can create clubs and events;
- 12: an app admin crosses universities;
- 13: cross-university enrolment, X2, still open;
- 17: storage write policies.

**Evidence:**
- the table: [rls-decision-table.md](rls-decision-table.md);
- runs: [evidence/r8-rls-run1.txt](evidence/r8-rls-run1.txt), [evidence/f11-12-red.txt](evidence/f11-12-red.txt), [evidence/f11-12-green.txt](evidence/f11-12-green.txt), [evidence/storage-policies-probe.txt](evidence/storage-policies-probe.txt), [evidence/f17-red.txt](evidence/f17-red.txt), [evidence/f17-green.txt](evidence/f17-green.txt).

## 3. State-based testing (state-transition testing, STT)

**Definition:** the feature is modelled as states and events. Every (state, event) cell is tested, both valid transitions and invalid ones, which must be rejected.

**Why it suits this app:** a friend request has a real lifecycle (none, sent, received, friends), and invalid actions are easy to forget. The same table can run against both the in-memory fake and the real Supabase repository, which exposes drift between them.

**Requirements:** R2.

| Test file | Tests |
|---|---|
| `__tests__/model/friendRequestStateMachine.test.ts` (25 cells, against the fake) | 26 |
| `__tests__/db/friendRequestStateMachine.supabase.test.ts` (the same table on local Supabase) | 26 |
| `__tests__/model/userRepositoryLocal.friends.test.ts` | 17 |
| `__tests__/hooks/useManageFriendsViewModel.test.ts` | 12 |

**Findings:**
- 7: the Supabase repository accepts 9 invalid actions;
- 6: the `declined` state is unreachable;
- 8: a sent request can't be withdrawn (a missing feature).

**Evidence:**
- the model: [stt-friend-requests.md](stt-friend-requests.md);
- the shared table: `test-utils/friendRequestStt.table.ts`;
- the run: [evidence/r2-supabase-run1.txt](evidence/r2-supabase-run1.txt).

## 4. Property-based testing (fast-check)

**Definition:** a property that must hold for every input is stated, and the tool checks it on many generated inputs. On failure it shrinks the input to a minimal counterexample. A fixed seed makes failures reproducible.

**Why it suits this app:** dates, time zones, filters and domains have input spaces too large to enumerate. The interesting cases are local midnight, DST and letter case, and random generation with shrinking finds them.

**Requirements:** R3, R4, R6, R9. R14 uses it through the differential property in section 5.

| Test file | Property | Seed | Runs | Tests in file |
|---|---|---|---|---|
| `__tests__/hooks/filterHomeEvents.test.ts` | output ⊆ input, no duplicates; All with an empty query = identity | 20261127 | 200 | 15 |
| `__tests__/hooks/useCalendarGridViewModel.test.ts` | the month grid starts on Monday and contains each day once | none (random) | 200 | 13 |
| `__tests__/hooks/useCalendarGridViewModel.property.test.ts` | a day lists exactly the events starting that day, enrolled first | 20261125 | 200 | 1 |
| `__tests__/hooks/useAddEditEventViewModel.editRoundTrip.test.ts` | edit then save unchanged = same instant (Europe/Zurich); 2 properties | 20261125 | 200 each | 12 |
| `__tests__/model/userRepositorySupabase.domainGate.test.ts` | P1: domain letter case doesn't change the outcome | 20261124 | 200 | 9 |

**Findings:** finding 1 (fast-check shrank the counterexample to `epfl.cH`, against a case-sensitive model of the trigger).

**Pins:** the round-trip property pins the finding 25 fix (edit and save moved an event a day earlier).

**Evidence:**
- [evidence/r9-property-vs-case-sensitive-model.txt](evidence/r9-property-vs-case-sensitive-model.txt);
- [evidence/r4-calendar.txt](evidence/r4-calendar.txt);
- [evidence/r6-r15-green.txt](evidence/r6-r15-green.txt).

**Gap:** the R1 row in requirements.md lists PBT, and test-plan.md plans `model/eventPrice.property.test.ts`. That file does not exist, so **R1 has no property test** (verified with `jest --listTests`).

## 5. Differential testing

**Definition:** two implementations that must agree run on the same generated inputs, and any difference in output is a failure. Here the old implementation is the oracle.

**Why it suits this app:** the finding 35 performance fix replaced the calendar's per-cell scan with a day index. A differential property proves the faster code gives exactly the same answers, in UTC and in Europe/Zurich.

**Requirements:** R4 (behaviour preserved) and R14 (the fix it guards).

| Test file | Tests |
|---|---|
| `__tests__/hooks/useCalendarGridViewModel.differential.test.ts` (UTC) | 4 |
| `__tests__/hooks/useCalendarGridViewModel.differential.zurich.test.ts` (Europe/Zurich) | 2 |

**Setup:** the generator and oracle are in `test-utils/calendarDifferential.ts`, with `DIFF_SEED = 20261125` and 200 runs.

**Findings:** none. Its job was to show that the finding 35 fix changes no behaviour.

**Evidence:**
- [mutation-analysis.md](mutation-analysis.md), run 4;
- requirements.md, finding 35.

## 6. Mutation testing (Stryker 10.1.1)

**Definition:** small deliberate faults (mutants) are injected into the code. A mutant is killed when some test fails because of it, and the mutation score is killed / all mutants.

**Why it suits this app:** coverage only shows that a line ran. Mutation testing shows whether a test would notice the line being wrong, so it is the adequacy measure for the pure-logic layer.

**Requirements:** R1, R2, R3, R4, R6, R11, R12, R14, R15, R19. These are the files in the `stryker.config.json` mutate scope.

**Results:**

| Run | Score | Mutants (killed / timeout / survived / no cov) |
|---|---|---|
| Run 1 | 74.87% | 382 (277 / 9 / 76 / 20) |
| Run 2 | 95.03% | 382 (352 / 11 / 16 / 3) |
| Run 3, the latest whole-scope run | **94.59%** | 591 (547 / 12 / 29 / 3) |

**Scoped runs after run 3:**
- `filterHomeEvents.ts`: 100% (25 mutants);
- run 4, the finding 35 code: 98.28% (58 mutants).

**Classification of run 1's 96 survivors:**
- (a) 77 were real test gaps, all killed in run 2;
- (b) 10 were equivalent mutants;
- (b/c) 8 were unreachable because of finding 6;
- (c) 1 was not worth killing.

**Findings:**
- 22: price shown differently on the card and the details page, found while scoping mutation testing;
- 6: corroborated; its `declined` branch gives 8 unreachable mutants.

**Evidence:**
- [mutation-analysis.md](mutation-analysis.md);
- [evidence/stryker-run1.txt](evidence/stryker-run1.txt), [evidence/stryker-run2.txt](evidence/stryker-run2.txt), [evidence/stryker-run3.txt](evidence/stryker-run3.txt);
- [evidence/final/mutation-summary.txt](evidence/final/mutation-summary.txt).

**Not re-run after PR #18,** which touched `useCalendarGridViewModel.ts`, for finding 44.

## 7. Fault injection and fakes

**Definition:**
- Fault injection makes a dependency fail on purpose (an error result, a rejection, a timeout, a failing step) and checks that the app copes.
- Fakes are lightweight working replacements that make such tests deterministic, for example in-memory repositories.

**Why it suits this app:**
- The app depends on Supabase, Nominatim and Expo push, none of which can be made to fail on demand.
- The repository interfaces with `*RepositoryLocal` fakes, together with the strict fetch guard, let every call site be tested offline.

**Requirements:** R2, R5, R7, R9, R10, R11, R13, R15, R19.

**Tools and test files:**

| Tool | Where | Tests |
|---|---|---|
| In-memory repositories (`src/model/**/*RepositoryLocal.ts`) | the 5 flow tests (`flows/*`: adminFlow 16, enrollmentFlow 7, friendsAttendeeFlow 16, fullUserJourney 31, subscriptionFlow 9); the screen tests; the fakes' own tests (`model/*RepositoryLocal*.test.ts`: 23, 17, 17, 24) | 79 (flows) and 81 (fake unit tests) |
| `test-utils/strictFetch.ts`: fails on any unexpected network call and scripts responses | `hooks/useAddEditEventViewModel.nominatimRate.test.ts` (17), `.validation.test.ts` (46), `.editRoundTrip.test.ts` (12), `robustness/backendFailures.test.tsx` (7) | 82 |
| Fake push server: a capture server on `0.0.0.0:54390` that replaces Expo and is reached through `EXPO_PUSH_URL` | `db/notifyNewEvent.db.test.ts` | 25 |
| Backend failures: Supabase `{ error }` results and rejected queries; a Nominatim request that never answers | `robustness/backendFailures.test.tsx` (7), `robustness/homeLoadFailure.test.tsx` (6) | 13 |
| A failing middle step in account deletion (D8) | `db/deleteAccount.db.test.ts` | 9 |

**Findings:**
- 2: Home has no error handling;
- 19: anyone can push to any club, found by the probes on the capture server;
- 20: more than 100 recipients in one Expo request;
- 21: a DB error is read as "no subscribers";
- 44: unhandled rejection on the calendar;
- 45: Nominatim has no timeout.

**Observations:**
- O7: account deletion is not atomic;
- O8: Expo's answer is ignored.

**Evidence:**
- [evidence/r7-run1.txt](evidence/r7-run1.txt);
- [evidence/f19-21-red.txt](evidence/f19-21-red.txt), [evidence/f19-21-green.txt](evidence/f19-21-green.txt);
- [evidence/r10-d8-partial-state.txt](evidence/r10-d8-partial-state.txt);
- [evidence/close-r3-r13-red.txt](evidence/close-r3-r13-red.txt), [evidence/close-r3-r13-green.txt](evidence/close-r3-r13-green.txt).

**Limitation:** the fakes can drift from production, as finding 7 shows. The DB suites (section 12) exist to catch that drift.

## 8. Fake timers

**Definition:** the test controls the clock (`jest.useFakeTimers()` with `advanceTimersByTimeAsync`), so time-based behaviour is checked to the millisecond, without real waiting. This covers debounces, rate limits and timeouts.

**Why it suits this app:** the location search has a debounce, a 1000 ms minimum gap and, since finding 45, a 10 s timeout. With real time those tests would be slow and flaky.

**Requirements:** R4, R13, R15.

| Test file | Tests |
|---|---|
| `__tests__/hooks/useAddEditEventViewModel.nominatimRate.test.ts` (rate, debounce, stale responses, unmount) | 17 |
| `__tests__/robustness/backendFailures.test.tsx` (Nominatim timeout, 15 s) | 7 |
| `__tests__/hooks/useCalendarGridViewModel.test.ts` | 13 |
| `__tests__/screens/CalendarScreen.test.tsx` (a fixed "now") | 13 |

**Findings:**
- 27: a 600 ms debounce doesn't keep the app within 1 request/s;
- 28: a stale response overwrites newer suggestions;
- 29: the debounce isn't cancelled on unmount;
- 45: no timeout.

**Evidence:** [evidence/r6-r15-red.txt](evidence/r6-r15-red.txt), [evidence/r6-r15-green.txt](evidence/r6-r15-green.txt), [evidence/close-r3-r13-green.txt](evidence/close-r3-r13-green.txt).

## 9. Performance testing with percentiles

**Definition:**
- **Method:** each scenario is timed over 200 runs after 20 warm-up runs, and the distribution is reported (min, p50, p95, p99, max, nearest-rank). The budget is checked on p95, not on the mean.
- **Why percentiles:** a mean hides the slow frames users notice.

**Why it suits this app:**
- R14's budget is one 60 fps frame (16 ms) for the Home filter and the calendar render path with 1000 events.
- **Two machines:** the test ran on two machines, and CI exposed a regression that the fast local machine hid.

**Requirements:** R14.

| Test file | Tests |
|---|---|
| `__tests__/perf/r14Budget.perf.test.ts` | 6 |
| `__tests__/perf/r14FirstRender.perf.test.ts` | 1 |
| `__tests__/testUtils/percentiles.test.ts` (the helper itself) | 10 |

**Final local run, 29 Nov (ms, 1000 events, budget 16 ms at p95):**

| Scenario | p50 | p95 | p99 |
|---|---|---|---|
| Home filter: All, empty query | 0.007 | 0.009 | 0.015 |
| Home filter: All, query `mu` | 0.034 | 0.042 | 0.048 |
| Home filter: For You, empty query | 0.164 | 0.186 | 0.198 |
| Home filter: For You, query `mu` | 0.099 | 0.131 | 0.154 |
| Calendar render path (busiest month, 35 cells) | 0.009 | 0.012 | 0.020 |
| Calendar first render after a data change | 0.383 | 0.429 | 0.559 |

**Findings:** 35. The calendar render path took 18.81 ms at p95 on the CI runner (AMD EPYC 7763, 2 cores). It is fixed in code.

**Evidence:**
- [evidence/final/perf.txt](evidence/final/perf.txt);
- [evidence/r14-perf.txt](evidence/r14-perf.txt), with the CI before/after numbers.

## 10. Static analysis by AST scan

**Definition:** the source is parsed into a syntax tree with the TypeScript compiler API, and properties of the code itself are asserted. Examples are "no hard-coded user-visible text" and "no colour literals outside the theme". The checks find syntax, not text matches.

**Why it suits this app:** i18n coverage and theme consistency are properties of every file in `app/` and `src/ui/`, not of any single behaviour. A scan measures them exactly and gives a countable oracle.

**Requirements:** R16, R17.

| Test file | Tests |
|---|---|
| `__tests__/i18n/localeCompleteness.test.ts` (key parity, empty values, placeholders, used keys, hard-coded literals) | 9 |
| `__tests__/theme/hardcodedColours.test.ts` | 1 |

**Helper:** `test-utils/sourceScan.ts`.

**Findings:**
- 36: 194 hard-coded literals in 41 files;
- 37: the five non-English locales are copies of English;
- 38: 76 colour literals in 20 files.

**Evidence:** [evidence/r16-r18-red.txt](evidence/r16-r18-red.txt).

**Limitation:** only static literals are seen. Section 16 showed that the count overstates the visible impact of finding 38.

## 11. Contrast and accessibility audit

**Definition:**
- **Contrast:** the WCAG 2.x contrast ratio is computed for every text/background and UI-component pair, in both palettes. The thresholds are 4.5:1 for normal text and 3:1 for large text and UI components.
- **Render audit:** every interactive element on each rendered screen is checked for an accessible name and a role.

**Why it suits this app:** R17 (dark mode) and R18 (accessibility labels) are qualitative requirements. These audits give them measurable oracles that run in CI.

**Requirements:** R17, R18.

| Test file | Tests |
|---|---|
| `__tests__/theme/contrast.test.ts` (15 pairs × 2 themes) | 30 |
| `__tests__/testUtils/contrast.test.ts` (the helper, against known values) | 4 |
| `__tests__/a11y/screensAudit.test.tsx` (14 screens) | 14 |
| `__tests__/theme/themePersistence.test.tsx` (R17 unit tests, persistence and the "System" option; listed here because it is part of the R17 audit) | 8 |

**Helpers:** `test-utils/contrast.ts` and `test-utils/a11yAudit.ts`.

**Findings:**
- 39: no "System" theme option;
- 40: price text is 2.57:1 in light mode;
- 41: input borders are 1.58:1 and 1.74:1;
- 42: elements with no accessible name;
- 43: elements with no role.

**Evidence:** [evidence/r16-r18-red.txt](evidence/r16-r18-red.txt).

## 12. DB and RLS tests (local Supabase)

**Definition:** tests run against a real Postgres database with its row-level security, triggers, auth, storage and edge functions, all on a local Supabase stack at 127.0.0.1. They never touch the production project.

**Why it suits this app:**
- Most of the security rules live in SQL policies and edge functions, which mocks cannot exercise.
- These tests also check the app's real repositories against the database, catching drift between the fakes and production.

**Requirements:** R2, R7, R8, R9, R10. They also cover findings 16 and 17.

| Test file | Tests |
|---|---|
| `__tests__/db/smoke.test.ts` | 3 |
| `__tests__/db/friendRequestStateMachine.supabase.test.ts` (R2) | 26 |
| `__tests__/db/notifyNewEvent.db.test.ts` (R7) | 25 |
| `__tests__/db/rlsPolicies.db.test.ts` (R8) | 118 |
| `__tests__/db/domainTrigger.db.test.ts` (R9) | 12 |
| `__tests__/db/deleteAccount.db.test.ts` (R10) | 9 |
| `__tests__/db/deleteAccountStorage.db.test.ts` (finding 16) | 5 |
| `__tests__/db/storagePolicies.db.test.ts` (finding 17) | 187 |
| **Total** | **385** |

**Findings:**
- 1: confirmed on the real trigger;
- 7: confirmed on the real repository;
- 11, 12, 13, 14 and 15;
- 16: profile photos are left in Storage;
- 17;
- 19, 20 and 21.

**Evidence:**
- [db-environment.md](db-environment.md);
- [evidence/final/db-tests.txt](evidence/final/db-tests.txt).

**29 Nov run:** the first run failed because the edge-runtime container was down, an environment fault. After starting that container, all 385 tests pass.

## 13. TDD red-green

**Definition:**
- **Red:** a test for the required behaviour is committed first and shown to fail for the expected reason.
- **Green:** the smallest change that makes it pass is committed next.
- **Refactor:** an optional clean-up follows, with the tests still green.

**Why it suits this app:**
- **Proof of bite:** the red commit shows that the test detects the defect.
- **Proof of fix:** the green commit shows that the change fixes it.
- **Reviewable:** each pair is one PR with saved red and green evidence.

**Requirements:**
- **Features:** R19, the reset-password feature, built test-first.
- **Fixes:** R6, R7, R8, R9, R10, R12, R13, R14, R15.

**Red/green pairs (from the merge commits in `git log --oneline` and the plan history in test-plan.md):**

| PR | Branch | What |
|---|---|---|
| #2 | `feature/reset-password` | R19, cycles 1 and 2 (C1–C10) |
| #3 | `fix/home-load-errors` | finding 2 |
| #4 | `fix/domain-trim` | finding 9 |
| #5 | `fix/notification-route-encoding` | finding 10 |
| #6 | `fix/push-tokens` | findings 14 and 15 |
| #7 | `fix/admin-write-policies` | findings 11 and 12 |
| #9 | `fix/f16-delete-account-photos` | finding 16 |
| #10 | `fix/f17-storage-policies` | finding 17 |
| #12 | `fix/f19-21-notify-new-event` | findings 19–21 |
| #13 | `fix/f19-webhook-secret` | finding 19, the secret |
| #15 | `test/r6-r15-event-form` | findings 23–34 |
| #16 | `test/r14-r4-perf-calendar` | finding 35 |
| #18 | `test/close-r3-r9-r12-r13` | findings 44 and 45 |

**PR #1** was the deliberately failing CI demonstration, closed without merging ([ci.md](ci.md)).

**Test files written red first:**

| Test file | Tests |
|---|---|
| `hooks/useResetPasswordViewModel.test.ts` | 17 |
| `screens/ResetPasswordScreen.test.tsx` | 8 |
| `hooks/passwordResetRedirect.test.ts` | 2 |
| `navigation/authGate.test.ts` | 8 |
| `robustness/homeLoadFailure.test.tsx` | 6 |
| `model/pushTokens.test.ts` | 4 |
| `db/deleteAccountStorage.db.test.ts` | 5 |
| `hooks/useAddEditEventViewModel.validation.test.ts` | 46 |
| `hooks/useAddEditEventViewModel.nominatimRate.test.ts` | 17 |
| `robustness/backendFailures.test.tsx` | 7 |

**Evidence:**
- the `*-red.txt` / `*-green.txt` pairs in [evidence/](evidence/): f11-12, f14-15, f16, f17, f19-21, f19-secret, r6-r15, close-r3-r13;
- the CI screenshots for R19 in `evidence/screenshots/ci-and-prod/` (06–12).

## 14. `it.failing` for known defects

**Definition:** a test that asserts the *required* behaviour is marked `it.failing`. It passes while the defect exists, and it turns red as soon as the defect is fixed, which forces the marker to be removed.

**Why it suits this app:** documented but unfixed defects stay executable and visible in CI without blocking `main`. Each one carries its finding number.

**Requirements:** R2, R9, R16, R17, R18.

**Current: 31 tests (counted from the source sets):**

| File | `it.failing` | Finding |
|---|---|---|
| `__tests__/a11y/screensAudit.test.tsx` | 13 of 14 screens | 42–43 |
| `__tests__/theme/contrast.test.ts` | 3 pairs | 40 and 41 |
| `__tests__/theme/hardcodedColours.test.ts` | 1 | 38 |
| `__tests__/theme/themePersistence.test.tsx` | 1 | 39 |
| `__tests__/i18n/localeCompleteness.test.ts` | 1 | 36 |
| `__tests__/db/friendRequestStateMachine.supabase.test.ts` | 9 cells | 7 |
| `__tests__/db/domainTrigger.db.test.ts` | 3 Path B rows | 1 |

**Related, not `it.failing`:** R8 case X2 (finding 13) in `rlsPolicies.db.test.ts` uses an inverted assertion inside an `it.each` row.

**Historical:** these were `it.failing` and became normal red tests for their TDD fix.

| Finding | Test |
|---|---|
| 9 | D7 |
| 11 and 12 | 9 R8 cells |
| 14 and 15 | P1–P3 |
| 19–21 | E4, E6, X1, X2 |
| 30–34 | R6 characterisation |

**Evidence:**
- [evidence/final/test-counts.txt](evidence/final/test-counts.txt);
- PR #17's red run (19 failed), then commit `db1ae90`, which marked them.

## 15. Time-zone-controlled environment

This is included as a supporting technique because several sections above depend on it.

- **What:** `test-utils/jestEnvironmentEuropeZurich.js` runs selected files with `TZ=Europe/Zurich`. The global setup forces UTC elsewhere.
- **Why:** this exposes local-day and DST defects that a UTC-only CI would hide.
- **Files:**
  - `hooks/useCalendarGridViewModel.zurich.test.ts` (3)
  - `hooks/useCalendarGridViewModel.differential.zurich.test.ts` (2)
  - `hooks/useAddEditEventViewModel.editRoundTrip.test.ts` (12)
- **Requirements:** R4, R6.
- **Findings:** 25 was fixed and pinned here; O9 records the DST gap and fold edge cases.

## 16. Manual simulator testing

**Definition:** a person runs the built app and inspects it against a checklist, recording each result with a screenshot.

**Why it suits this app:** some properties are only judged by looking at the running app: whether dark mode looks consistent, and whether a finding is visible to users. Others need a real device, such as a push tap that cold-starts the app. Automated tests can't judge these.

**Requirements:** R3, R6, R12, R16, R17, R18.

**What was run:** an iOS Simulator (iPhone 16e) against the production backend, with demo data, on 29 Nov. That gave 20 screenshots.

**Results:**
- **Finding 22 seen:** "Free" on the card but "Donation" on the details page (screenshots 05 and 07).
- **Finding 25 fix confirmed:** 08, 09 and 16.
- **R3:** For You lists enrolled events first (03, 19); search works (04).
- **Finding 39 seen:** 10 and 14.
- **Finding 36 seen:** the sign-in placeholder (20).
- **Dark mode:** largely consistent, except the calendar chips (16). Finding 38 has less visible impact than its count suggests.

**Not done:**
- the Accessibility Inspector check for finding 42 (R18);
- open question Q1, the cold-start notification tap (R12). It needs a development build with push.

**Evidence:**
- `evidence/screenshots/app/01–20`;
- `log.md` entry 70;
- the R12 Q1 procedure in requirements.md.

**Status:** `log.md` and `evidence/screenshots/` are untracked in the working tree on 29 Nov. Their commit status is **unverified**.

---

## Traceability matrix: requirement × technique

**Marks:**
- ● = used;
- ◐ = past use only (an earlier `it.failing`, flipped for the fix) or a related variant (an inverted assertion);
- ○ = planned or listed but not done;
- empty = not used.

**Columns:**
- **EP/BVA**: equivalence partitioning and boundary values
- **DT**: decision tables
- **STT**: state-transition testing
- **PBT**: property-based testing
- **Diff**: differential testing
- **Mut**: mutation testing
- **FI**: fault injection and fakes
- **FT**: fake timers
- **Perf**: performance with percentiles
- **AST**: static analysis by AST scan
- **A11y**: contrast and accessibility audit
- **DB**: DB and RLS tests
- **TDD**: TDD red-green
- **KF**: `it.failing` for known defects
- **TZ**: time-zone-controlled environment
- **Man**: manual simulator testing

**Status** is copied from requirements.md section 1.

| Req | Title | EP/BVA | DT | STT | PBT | Diff | Mut | FI | FT | Perf | AST | A11y | DB | TDD | KF | TZ | Man | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| R1 | Event price formatting | ● | | | ○ | | ● | | | | | | | | | | | Covered |
| R2 | Friend-request lifecycle | | | ● | | | ● | ● | | | | | ● | | ● | | | Covered (fake); Supabase 16/25 + 9 `it.failing` (finding 7) |
| R3 | Home search and "For You" filter | ● | | | ● | | ● | | | | | | | | | | ● | Covered |
| R4 | Calendar grid and events per day | ● | | | ● | ● | ● | | ● | | | | | | | ● | ● | Covered |
| R5 | Enrolment, friends-only attendee names | | | | | | | ● | | | | | | | | | | Covered |
| R6 | Admin event form validation | ● | | | ● | | ● | ● | | | | | | ● | ◐ | ● | ● | Covered |
| R7 | New-event push fan-out | | | | | | | ● | | | | | ● | ● | ◐ | | | Covered |
| R8 | RLS isolation and write rights | | ● | | | | | | | | | | ● | ● | ◐ | | | Covered (finding 13 open) |
| R9 | Unsupported email domain rejected | ● | | | ● | | | ● | | | | | ● | ● | ● | | | **Partial** (finding 1 latent, documented) |
| R10 | Account deletion removes all data | | | | | | | ● | | | | | ● | ● | | | | Covered |
| R11 | Password change re-authenticates | ● | | | | | ● | ● | | | | | | | | | | Covered |
| R12 | Malformed notification payloads ignored | ● | | | | | ● | | | | | | | ● | | | ○ | Covered (Q1 manual pending) |
| R13 | Backend/geocoder failure handled | | | | | | | ● | ● | | | | | ● | | | | Covered |
| R14 | Render path ≤ 16 ms p95 at 1000 events | | | | | ● | ● | | | ● | | | | ● | | | | Covered |
| R15 | Nominatim request rate bounded | ● | | | | | ● | ● | ● | | | | | ● | | | | Covered |
| R16 | i18n complete across 6 locales | | | | | | | | | | ● | | | | ● | | ● | **Partial** (findings 36–37 open) |
| R17 | Dark mode consistent and persisted | | | | | | | | | | ● | ● | | | ● | | ● | **Partial** (findings 38–41 open) |
| R18 | Accessibility labels | | | | | | | | | | | ● | | | ● | | ○ | **Partial** (findings 42–43 open) |
| R19 | Reset password from deep link | ● | | | | | ● | ● | | | | | | ● | | | | Covered |

**Totals:** 15 Covered and 4 Partial (R9, R16, R17, R18), matching the counts in requirements.md.

**Notes on the matrix:**
- **Mut for R2:** `userRepositoryLocal.ts:198-304`, the fake that the R2 table runs against.
- **Mut for R11:** `useChangePasswordViewModel.ts:33`.
- **Mut for R12:** the `notificationService.ts` guard.
- **Mut for R19:** `authGate.ts` and `useResetPasswordViewModel.ts:64`.
- **R9 Mut is left blank:** run 1 mutated `useSignInViewModel.ts:45`, but which requirement that line serves is **unverified**.
- **R1 PBT ○:** a property test is listed in requirements.md and test-plan.md, but no file exists (section 4).
- **R1 fault injection:** listed in the R1 row of requirements.md; **unverified** in `eventUtils.test.ts`, so it is not marked.

## Findings index (number → technique that produced or confirmed it)

| # | Short title | Technique | Status (requirements.md section 6) |
|---|---|---|---|
| 1 | Trigger compares the domain case-sensitively | PBT (model), DB | latent, documented, fix deliberately not applied (PR #18) |
| 2 | Home has no error handling | analysis, FI, TDD | fixed (PR #3) |
| 3–5 | Hard-coded strings / missing a11y labels / literal colours (early static inspection) | inspection | early observations; later measured by the audits as 36, 42–43 and 38 (that mapping is an inference, **unverified** in the docs) |
| 6 | `declined` state unreachable | STT analysis; Mut corroborates | open (dead code) |
| 7 | Supabase friend repository accepts 9 invalid actions | STT, DB | open (`it.failing` ×9) |
| 8 | No way to withdraw a sent request | STT | backlog (missing feature) |
| 9 | Sign-in domain gate doesn't trim | EP (D7), TDD | fixed (PR #4) |
| 10 | Notification payload path injection | BVA (B4–B8), TDD | fixed (PR #5) |
| 11, 12 | Over-broad write policies; admin crosses universities | DT, DB, TDD | fixed in production (PR #7) |
| 13 | Cross-university enrolment | DT, DB (X2) | open |
| 14, 15 | Push tokens readable; token never stored | DB (P1–P3), TDD | fixed in production (PR #6) |
| 16 | Profile photos left in Storage after deletion | DB, TDD | fixed in production (PR #9) |
| 17 | Storage write policies | DT, DB, TDD | fixed in production (PR #10) |
| 18 | New club logo/banner never shown | inspection (storage call-site mapping) | open |
| 19 | Public key can push any text | FI (capture server), DB, TDD | fixed in production (PRs #12, #13) |
| 20 | More than 100 recipients in one Expo request | FI, DB, TDD | fixed in production (PR #12) |
| 21 | DB error read as "no subscribers" | FI, DB, TDD | fixed in production (PR #12) |
| 22 | Card and details show different prices | Mut scoping; seen manually | open |
| 23–25 | Impossible dates; `24:00`; edit moves an event a day | EP/BVA, PBT + TZ (25), TDD | fixed in code (PR #15) |
| 26–29 | Whitespace queries; debounce vs 1 req/s; stale responses; no unmount cleanup | BVA, FT, FI, TDD | fixed in code (PR #15) |
| 30–34 | R6 characterisation (end before start, dropped end, NaN, negative, decimal comma) | EP/BVA, `it.failing` → TDD | fixed in code (PR #15) |
| 35 | Calendar over budget on CI | Perf (two machines), Diff, TDD | fixed in code (PR #16) |
| 36, 37 | Hard-coded text; untranslated locales | AST | open (PR #17) |
| 38 | Colour literals outside the theme | AST | open (PR #17) |
| 39 | No "System" theme option | unit + manual | open (PR #17) |
| 40, 41 | Contrast failures | contrast audit | open (PR #17) |
| 42, 43 | Missing accessible names and roles | a11y render audit | open (PR #17) |
| 44 | Calendar load: unhandled rejection | FI, TDD | fixed in code (PR #18) |
| 45 | Nominatim has no timeout | FI, FT, TDD | fixed in code (PR #18) |
