# Software Testing coursework: working log (Uni.Events / onCampus)

Running notes for writing the portfolio. Each entry says what we did, why, the evidence (commits, files, numbers) and which learning outcomes it supports. Newest entries at the bottom.

- **System under test:** Uni.Events (repo `KianBahia/Uni.events`, formerly onCampus), a solo React Native / Expo app with a Supabase backend. Local path: `~/Stuff/Coding/OnCampus/onCampus`.
- **Deadline:** Tue 1 Dec 2026, 12:00.
- **Workflow:** Claude in the project thread writes prompts. Claude Code writes the plan in plan mode, Claude in the thread reviews it, then Claude Code implements it. K runs every git commit and push personally, with no AI attribution in commits.

## Useful facts for the portfolio intro

- About 10,400 lines of TypeScript and SQL. Expo 56, React Native 0.85, React 19, TypeScript 6, Expo Router, Zustand, TanStack Query, NativeWind, i18next (6 locales).
- Backend: Supabase Postgres with row-level security (6 migrations), auth, and 3 edge functions (`validate-signup`, `notify-new-event`, `delete-account`).
- Architecture made for testing: repository interfaces with Supabase implementations and in-memory `*RepositoryLocal` fakes; view-model hooks (`src/ui/hooks`) separated from screens; 10 hand-written module mocks in `__mocks__`; `testID`s on components.
- Test stack: Jest 29, `jest-expo`, React Native Testing Library. 356 tests in 29 files (model, hooks, components, screens, and 4 flow tests: enrolment, subscription, admin, full user journey).
- The app is a solo rewrite of EPFL Life, an earlier 6-person Kotlin/Android team project (SwEnt, EPFL, 2025). EPFL Life was considered as the system under test and rejected. See entry 0.

---

## Entry 0: Choosing the system under test (24 Nov)

**What:** Audited both candidate apps against the 5 learning outcomes.

**Why onCampus over EPFL Life:**
- Solo work, so ownership is unambiguous for the auditor. EPFL Life had 6 people and 642 commits.
- Fast, runnable tests: the whole Jest suite runs in about 16 s with no emulator. EPFL Life's 432 of 444 tests need an Android emulator, the Firebase emulator and the team's secrets.
- Tools for mutation testing (Stryker), property-based testing (fast-check), coverage thresholds and a fast CI are cheap to add to a Jest/TypeScript project.
- The starting point already had measurable gaps (coverage below 80%, failing tests, no CI), which gives material for LO4.

**Trade-off accepted:** EPFL Life already had a full GitHub Actions pipeline (lint, format, unit tests, emulator tests, JaCoCo, SonarCloud). onCampus had no CI, so we build it, using the EPFL Life pipeline as a design reference.

**Audit reports:** "onCampus vs Software Testing coursework" and "EPFL Life vs Software Testing coursework" (Claude Docs in the project).

**LOs:** intro, 4.1 (context)

---

## Entry 1: Baseline tag (24 Nov)

**What:** Committed the outstanding work (`f865188` "Update password change flow, sign-in, and account deletion"), then tagged it `st-baseline` and pushed the tag.

**Why:** Gives the auditor a fixed "before" point. Everything after `st-baseline` is coursework work.

**Baseline state at `st-baseline` (measured on 24 Nov with the original Jest config):**
- 356 tests, 354 passing, **2 failing** (CalendarScreen, see entry 2).
- Coverage (only files imported by tests): lines 67.6%, statements 63.3%, branches 54.7%, functions 61.7%.
- No CI, no ESLint or Prettier, no coverage script or threshold.
- Supabase implementations essentially untested: `userRepositorySupabase.ts` 0.7%, `associationRepositorySupabase.ts` 2.9%, `eventRepositorySupabase.ts` 3.6%, `imageUpload.ts` 0%. RLS policies and edge functions have no tests.

**LOs:** 3.3, 4.1, 4.3

---

## Entry 2: Fixed date- and timezone-dependent Calendar tests (24 Nov), commit `4885631`

**Problem found:** 2 tests in `__tests__/screens/CalendarScreen.test.tsx` failed on 24 Nov 2026. They press "previous month" from the **real** current date and expect the seeded event *Balélec Festival* (`2026-05-08T18:00:00Z`, `src/model/event/eventRepositoryLocal.ts`). They only passed when the real date was in June 2026, when they were written. The suite was silently time-bombed.

**Second, hidden problem:** the fixture is at 18:00 UTC, so on a machine in UTC+6 or later it falls on 9 May and the test would fail there too. That is a timezone dependency.

**Fix:**
- Froze the clock in that file: `const FIXED_NOW = new Date('2026-06-15T12:00:00Z')`, `jest.useFakeTimers({ now: FIXED_NOW })` in `beforeEach`, `jest.useRealTimers()` in `afterEach`. Month expectations are computed from `FIXED_NOW` instead of `new Date()`. No assertions removed or weakened, and no app code changed.
- Pinned the whole test run to UTC with a new `jest.globalSetup.js` (`process.env.TZ = 'UTC'`), registered in `package.json` (that line ended up in commit `33f0eca`).
- **Lesson worth mentioning:** setting `process.env.TZ` in `jest.setup.ts` did **not** work, because each Jest worker gets its own copy of `process.env` after the timezone is already fixed. `globalSetup` runs in the parent process before workers start, so they inherit UTC. Verified under `TZ=Asia/Tokyo` and parallel and `--runInBand` runs.

**Evidence:**

| Check | Result |
|---|---|
| FIXED_NOW = 2026-06-01, 06-15, 06-30 | 13/13 each |
| Shell TZ=Asia/Tokyo and TZ=America/New_York | 13/13 each |
| Full suite | 356/356, 29 suites |
| Independent re-run by Claude in the thread under TZ=Asia/Tokyo | 356/356 |

**Remaining limitation:** a fixed date outside June 2026 cannot reach the May fixture with one "previous month" press. That comes from the test's design, not from the real clock.

**LOs:** 4.1 (gap found), 5.1 (review finding: flaky, time-dependent tests), 2.3 (fake clock as instrumentation), 3.4

---

## Entry 3: Honest, enforced coverage (24 Nov), commit `33f0eca`

**Problem found:** Jest had no `collectCoverageFrom`, so it only counted files that some test imports. 51 source files with no tests at all were invisible, which inflated the coverage figure.

**Changes:**
- `npm run test:coverage` (`jest --watchAll=false --coverage`).
- `collectCoverageFrom`: `src/**/*.{ts,tsx}` and `app/**/*.{ts,tsx}`, excluding `*.d.ts`, `__mocks__`, `__tests__`, `src/locales`, and 7 files that contain only TypeScript `interface`/`type` exports (no runtime code to cover).
- Reporters: text, text-summary, html, json-summary, lcov.
- Global `coverageThreshold` set to the new totals rounded **down**, so coverage can only go up (a ratchet).
- `coverage/` added to `.gitignore`.
- Evidence doc in the repo: `docs/testing/coverage-baseline.md`.

**Results:**

| Metric | Before (54 files counted) | After (105 files) | Threshold |
|---|---|---|---|
| Lines | 67.87% | **48.56%** (862/1775) | 48 |
| Statements | 63.55% | 45.62% | 45 |
| Branches | 55.33% | **38.63%** (493/1276) | 38 |
| Functions | 62.35% | 42.38% | 42 |

- Covered lines are identical in both runs. Only the denominator changed. **Key point for LO4: the original 68% was misleading, and the honest figure is 49%.**
- 52 files are at 0%. The worst by uncovered lines: `useAddEditEventViewModel.ts` (83), `useAddEditAssociationViewModel.ts` (68), `app/_layout.tsx` (45), `usePublicProfileViewModel.ts` (40), `app/event-details/[id]/attendees.tsx` (32), `AddEditEventScreen.tsx` (30), `app/profile/[userId].tsx` (26), `useManageEventsViewModel.ts` (26), `AssociationAdminScreen.tsx` (23), `AddEditAssociationScreen.tsx` (19). The admin flows are the biggest blind spot.
- Threshold proven enforced: temporarily raising lines to 49 failed with `Jest: "global" coverage threshold for lines (49%) not met: 48.56%`.
- 3 files show 0/0 statements but were kept, because they hold enums or re-exports: `AssociationImageType.ts`, `SubscriptionFilter.ts`, `src/ui/theme/index.ts`.

**Portfolio angles:** line coverage alone is a weak adequacy criterion (3.2). Branch coverage is lower (39%), which motivates mutation testing later. The threshold is a target-setting mechanism (4.2).

**LOs:** 3.2, 3.3, 3.4, 4.1, 4.2, 4.3

---

## Entry 4: Repo renamed on GitHub (24 Nov)

GitHub reported the repo moved to `KianBahia/Uni.events`. Ran `git remote set-url origin https://github.com/KianBahia/Uni.events.git`. Use this URL in the portfolio, and make sure the auditor can read it.

---

## Entry 5: Pre-CI checks exposed install and type errors; fixed them, then added CI (24 Nov)

**Approach:** before writing the pipeline, Claude Code was told to run the would-be CI steps locally and stop if any failed. Both pre-checks failed, so problems were found before CI went live.

**Pre-check 1: `npm ci` failed (ERESOLVE peer conflict).**
- Cause: `react-dom@19.2.7` (an optional peer pulled in by expo-router through vaul and @radix-ui) requires `react@^19.2.7`, but Expo SDK 56 pins `react@19.2.3`. The lockfile itself was in sync (`npm ci --dry-run --legacy-peer-deps` passed).
- Options considered: `.npmrc` with `legacy-peer-deps=true` (turns off peer checks for every package and would hide future conflicts), the flag only in CI (local installs stay broken), or an npm `overrides` entry.
- **Chosen:** `"overrides": { "react-dom": "19.2.3" }`. It fixes only the one mismatch and keeps react and react-dom on the same version. Plain `npm ci` now passes. A remaining warning about an optional react-native-worklets version does not fail the install.

**Pre-check 2: `npx tsc --noEmit` reported 1030 errors.** The project had never been type-checked as a whole.

| Source | Count | Fix |
|---|---|---|
| Tests, mocks, jest.setup (no Jest types) | ~1010 | Added `@types/jest@^29`, plus `"types": ["jest"]` in tsconfig (TypeScript 6 no longer auto-loads @types) |
| `supabase/functions/*` (Deno edge functions) | 16 | Excluded `supabase/functions` in tsconfig. They are Deno code, not part of the Expo app. **Gap: the edge functions now have no type check and no tests (LO4).** |
| `notificationService.ts:7` | 1 | **Real defect:** the expo-notifications 56 handler requires `shouldShowBanner` and `shouldShowList` (`shouldShowAlert` is deprecated). Added both, otherwise notification display could be wrong on current SDKs. |
| `app/_layout.tsx:73` | 1 | **Real defect:** unsafe cast of notification payload (`Record<string, unknown>` to `UniEventsNotificationData`). Replaced with a runtime type guard `isUniEventsNotificationData`. Behaviour change: tapping a notification only navigates if the payload is valid. |
| Tests: `fullUserJourney.test.ts:235`, `subscriptionFlow.test.ts:89`, `associationRepositoryLocal.test.ts:144,151` | ~7 | Read `.data` on a `{success,data} or {success:false,error}` union without narrowing. Narrowed with `if (!result.success) throw result.error;`. That also let us drop existing `!` non-null assertions. No assertions changed. |

No tsconfig strictness was loosened. Result: **0 type errors**, 356/356 tests pass.

**CI pipeline** (`.github/workflows/ci.yml`), GitHub Actions, one job on ubuntu-latest:
1. Triggers: push to main, pull requests to main, manual (`workflow_dispatch`).
2. Concurrency group per branch with cancel-in-progress. 15-minute timeout. Read-only `contents` permission.
3. Steps in fail-fast order (cheapest checks first): checkout, then Node 22 with npm cache, then `npm ci` (clean install from the lockfile), then `npx tsc --noEmit`, then `npm run test:coverage -- --ci` (fails on any failing test **or** coverage below the threshold).
4. Always (even on failure): upload `coverage/` as an artifact (14 days), and write a coverage table to the run's job summary. Prints "No coverage produced" if earlier steps failed.
- Also added `README.md` with a CI badge and test commands, and `docs/testing/ci.md` (steps, order, failure conditions, an Evidence section for links).
- Design reference: the EPFL Life pipeline (it also ran lint, format, unit, emulator, JaCoCo and Sonar). This one is deliberately lighter and needs no secrets.

**Notes:**
- Coverage dipped slightly because the new type guard is untested: statements 45.51% vs threshold 45, branches 38.27% vs 38. The margin is thin. A test for the type guard is an easy win.
- Local verification ran on Node 23.9, while CI uses Node 22. The first CI run confirms it.
- The VS Code warning "Tailwind CSS is unable to load your config file: Can't resolve 'nativewind/preset'" appeared because `npm ci` deletes and reinstalls `node_modules`. The package is present afterwards, and reloading the window clears it. It is not a project problem.

**Commits (K):** `9fd9061` dependencies and config, `3657f3c` type-error fixes, `e6839ba` CI.

**First CI run (CI #1, commit `e6839ba`, push to main): Success in 1m 6s** (job `test` took 1m 1s). It confirmed the pipeline passes on Node 22. The job summary showed coverage of lines 48.48% (863/1780), statements 45.51% (955/2098), branches 38.27% (493/1288) and functions 42.31% (270/638). The `coverage` artifact (769 KB) was uploaded. One annotation warned that `actions/checkout@v4`, `setup-node@v4` and `upload-artifact@v4` target the deprecated Node 20 runtime and were forced onto Node 24. To fix: bump them to v5. Screenshots taken.

**LOs:** 5.1 (static analysis as review: 2 real defects found), 5.2, 5.3, 2.3 (type guard as runtime check), 4.1 (Deno functions unchecked)

---

## Entry 6: Deliberately failing CI run (24 Nov), PR #1

**What:** On branch `ci-demo/failing-test`, injected a realistic regression: `formatEventPrice` in `src/model/event/Event.ts:29` changed from `toFixed(2)` to `toFixed(1)`, so prices show "CHF 15.0" instead of "CHF 15.00". Commit `35087fa`. Opened PR #1 into `main` ("Demo: introduce price-formatting regression (expected to fail CI)").

**Result: CI run #2 (pull_request) failed after 54 s.** The steps up to the type check passed (install 17 s, tsc 5 s). The "Run tests with coverage" step failed (22 s). Coverage upload and summary still ran (`if: always()`), as designed. The PR showed "All checks have failed: CI / test (pull_request)".

**Which tests caught it: 8 failed, 348 passed (3 of 29 suites).** The single one-character defect was detected at three test levels:

| Level | Suite | Failing tests |
|---|---|---|
| Unit | `__tests__/model/eventUtils.test.ts` | 5: default CHF currency, specified currency, two decimal places, donation with amount, works on an Event object |
| Component | `__tests__/components/EventCard.test.tsx` | 1: shows formatted price for paid events |
| System / flow | `__tests__/flows/fullUserJourney.test.ts` | 2: Step 5b (price formatted), COMPLETE JOURNEY. Expected "CHF 15.00", received "CHF 15.0" |

**Observations for the portfolio:**
- The defect was caught, and the failure messages pinpoint it (expected vs received, file and line).
- Redundancy: 8 tests failing for one defect shows overlapping checks across levels. That is good for detection, but a cost for diagnosis and maintenance (LO2.2, 3.4).
- **Noise found:** the CI log contains 47 React "An update to HookContainer inside a test was not wrapped in act(...)" warnings (for example `useManageFriendsViewModel.ts:38`). These tests pass, but async state updates are not awaited properly. That risks flaky tests and hides real errors in the log. Logged as a test-quality issue for the code review (LO5.1) and gaps (LO4.1).
- Branch protection: not enabled, so the PR still offered "Merge pull request" while red. On the free plan, requiring checks on a private repo may not be available. Discuss as a limitation of the pipeline (LO5.2, 4.1).

**Evidence:** screenshots of the PR in progress, the failed PR checks and the failed run steps. The full log was saved from the run.

**Fix:** `git revert HEAD` on the same branch (commit `302fb02`) and pushed. **CI run on PR #1 then passed in about 1 minute.** The PR's commit list shows ✕ on `35087fa` and ✓ on `302fb02`, so red then green on the same PR. The PR was **closed without merging**, so `main` was never affected. Link: https://github.com/KianBahia/Uni.events/pull/1 (the repo is private for now; make it public or give the auditor access before submission).

**Run URLs:**
- Green on main (CI #1): https://github.com/KianBahia/Uni.events/actions/runs/45312094784
- Red on PR #1: https://github.com/KianBahia/Uni.events/actions/runs/45313438549
- Green after the revert: https://github.com/KianBahia/Uni.events/actions/runs/45313902396

**Screenshots** are saved in `software testing/evidence/`:
- `01-ci1-green-main-coverage.png`: first green run on main, with the coverage table
- `02-ci1-annotations-artifact.png`: Node 20 warning and the coverage artifact
- `03-pr1-checks-failed.png`: PR #1 "All checks have failed"
- `04-ci2-failed-steps.png`: run steps, failing at "Run tests with coverage"
- `04b-ci2-failed-log.txt`: full failing log (8 failed, 348 passed)
- `05-pr1-red-then-green.png`: the same PR with ✕ then ✓, "All checks have passed"

Secrets check before going public: searched all git history for `.env`, service accounts, keys and Supabase `service_role` or JWT strings. Nothing found. `.env` was never committed.

**LOs:** 5.3, 5.4, 3.3, 3.4, 2.2

---

## Entry 7: CI tidy-up, evidence in the repo, and type-guard tests (24 Nov)

**A. Node 24 actions.** `checkout`, `setup-node` and `upload-artifact` bumped from v4 to **v7** in `ci.yml`. Checked rather than assumed: listed each action's tags with `git ls-remote` and read each tag's `action.yml` (`runs.using`). `upload-artifact` v5 was still on node20, so v7 was needed. All inputs the workflow uses still exist in v7. setup-node v7's only breaking change concerns `registry-url`, which is unused. The warning disappearing will show on the next CI run.

**B. Evidence in the repo.** The 6 evidence files were copied to `docs/testing/evidence/`, and the log was checked for secrets first. `docs/testing/ci.md` Evidence section now covers green on main, then red on PR #1, then green after the revert, with run links, commit links, a failures-by-level table and relative links to the screenshots (all 7 links checked). The steps table was updated to say v7.

**C. Tests for `isUniEventsNotificationData`** (new file `__tests__/model/notificationPayloadGuard.test.ts`). **Technique: equivalence partitioning and boundary values**, written as `it.each` tables, with the partitions listed in a header comment. 23 cases across 4 valid and 7 invalid partitions:
- Valid: each accepted type (`newEventsFromSubscriptions`, `friendsEnrolling`) with ids; minimal (type only, a boundary); `eventId` explicitly undefined; extra unknown fields.
- Invalid: non-objects (null, undefined, string, number, boolean, and array, a tricky case because `typeof [] === 'object'`); empty `{}`; missing type or numeric type; unknown type string, empty string `''` (boundary) and a case variant `'FriendsEnrolling'`; numeric `eventId` or `associationId`; `eventId: null` (rejected, because the interface allows only string or undefined; checked against the sender `notify-new-event`, which always sends string ids).
- **Result: all 23 pass, and no defect was found in the guard.** Total tests: **379** (356 + 23). 0 type errors.

**Coverage ratchet:**

| Metric | Before | After | Threshold |
|---|---|---|---|
| Lines | 48.48% | 48.65% | 48 |
| Statements | 45.51% | 45.71% | 45 |
| Branches | 38.27% | 39.05% | **38 to 39** |
| Functions | 42.31% | 42.47% | 42 |

Observation for LO3.2 and LO4: 23 well-partitioned tests on a small function moved branch coverage by under 1 point. Global percentages are dominated by the large untested admin and Supabase files, so effort should target those to move the totals.

**LOs:** 3.1 (EP and BVA), 3.2, 3.3, 4.2 (ratchet), 5.2, 5.4 (evidence)

---

## Entry 8: Requirements analysis (24 Nov), `docs/testing/requirements.md`

**What:** wrote the requirements analysis that all later testing traces to. Claude Code read `app/`, `src/`, `supabase/migrations/`, `supabase/functions/` and `TODO.md`, and every requirement cites a source file and line. Reviewed in two rounds. Changes requested at review:
- the PR #1 change was labelled as manual fault injection, not mutation testing;
- a compact table plus a details block per requirement;
- a risk-based Priority column (impact × likelihood) that sets the test-plan order;
- a CI timing-noise note for R14;
- a "Findings during analysis" section.

**Structure:**
- System under test: scope, 3 actors (student, club admin, app admin), external dependencies.
- 18 requirements, each with ID, type, level, priority, approach, status, and details (requirement, source, approach, justification).
- Coverage of the requirement space.
- Limitations.
- Findings.

**The 18 requirements** (Pri: H/M/L):
- Functional: R1 price formatting (M), R2 friend-request lifecycle (H), R3 Home search / For You filter (M), R4 calendar grid (L), R5 enrolment and friends-only attendee names (H), R6 admin event form validation (M), R7 new-event push fan-out (M)
- Security: R8 RLS university isolation and write rights (H), R9 unsupported email domain rejected (H), R10 account deletion removes all data (H), R11 password change re-authenticates (M)
- Robustness: R12 malformed notification payloads ignored (M), R13 backend/geocoder failure handled gracefully (H)
- Measurable quality: R14 filter/group 1000 events ≤ 16 ms at p95 (M), R15 Nominatim request rate bounded: no request under 3 chars, at most one per 600 ms burst (M)
- Qualitative: R16 i18n complete across 6 locales (L), R17 dark mode consistent and persisted (L), R18 accessibility labels (L)

**Counts:**

| By type | | By level | | By status | |
|---|---|---|---|---|---|
| Functional | 7 | Unit | 8 | Covered | 2 (R1, R11) |
| Security | 4 | Integration | 5 | Partial | 9 |
| Robustness | 2 | System | 5 | Untested | 7 (R6, R7, R8, R14, R15, R16, R18) |
| Measurable | 2 | | | | |
| Qualitative | 3 | | | | |

**Approaches used (for LO1.3):** EP/BVA (R1, R3, R6, R9, R11, R12, R15), property-based (R1, R4), state-transition (R2), end-to-end flows over fakes (R5), integration against a local Supabase with a role × operation decision table (R7, R8, R10), fault injection (R13), repeated timing with percentiles (R14), static analysis and inspection (R16 to R18). Each has a written justification (LO1.4).

**Biggest gap:** none of the 3 H-priority security requirements (R8, R9, R10) has database-level evidence.

**Limitations recorded:** no real push delivery (stops at the Expo API; TODO reports EarlyDrop in production); CI runs fakes only, so Supabase tests are local-only and fakes may drift; timing measured in Node, not on a device; subjective qualities can't be proven by inspection; third-party APIs are never called live; image upload, the share sheet and unimplemented features are deliberately untested.

**Findings during analysis (inspection, reuse in the LO5.1 code review):**
1. Domain matching is inconsistent. The client and `validate-signup` lowercase the domain, but the `handle_new_user` trigger (`003_auth_trigger.sql:21`) uses `split_part(NEW.email,'@',2)` case-sensitively. *Verified by Claude in the thread.*
2. Home `load()` (`app/(tabs)/index.tsx:24`) has no try/catch, so a rejected promise is unhandled. *Verified.*
3. Only 11 UI files use `t()`, and many strings are hardcoded ("Search…", "For You", "All Events"), even though the 6 locales have the same 128 keys.
4. 1 `accessibilityLabel` across 63 pressables, and 0 `accessibilityRole`. *Count verified.*
5. 58 literal white or black colours in `src/ui` and `app`, which risk dark-mode inconsistency.
6. The "declined" friend-request state is unreachable, because decline deletes the row, so `sendFriendRequest`'s declined branch is dead code.

**LOs:** 1.1, 1.2, 1.3, 1.4, plus 5.1 (inspection findings) and 4.1 (gaps)

---

## Entry 9: Test plan v1 (24 Nov), `docs/testing/test-plan.md`

**What:** the test plan derived from R1 to R18. Reviewed in two rounds. Changes requested at review:
- the TDD reset-password example (R19) moved from Sat to **Wed 25**, so it can't be squeezed out;
- the Home `load()` bug made an explicit red-then-green TDD fix on Wed 25;
- an "Instrumentation and testability changes" subsection added (injectable Expo push URL for R7, Home filter extraction for R14, each done behind a passing test);
- process tasks scheduled (act() warnings and ESLint in CI on Sat 28, code review on Sun 29);
- running the DB tests in CI added as a stretch goal;
- R8's reduced scope stated as a scoping decision with its risk.

**Sections:**
1. Strategy: TDD with red commits kept as evidence, test levels, environment, tools per technique, testability changes.
2. Plan table: 18 rows ordered H, then M, then L. Each row gives concrete tests, technique, level, where it runs (CI / Local / Manual), an adequacy criterion and a day. Plus R19 (TDD example) and the process tasks.
3. Traceability matrix: existing and planned test files per requirement.
4. Targets with motivation.
5. Entry and exit criteria, per requirement and for the whole plan.
6. Plan history: v0 at st-baseline, then every change on 24 Nov with commit hashes, v1, and placeholders for Wed.
7. Evaluation: strengths, a weaknesses table with mitigation or accepted risk, and re-planning triggers.

**Examples of adequacy criteria (good for LO3.2):** R2: every state × event pair in the STT table (4×5 + logged-out). R8: every cell of role × operation × university × table (4×4×2×3 = 96, generated with `it.each`). R1: every partition and boundary, the property holds for 1000 inputs, and mutation score ≥ 70% on `Event.ts`. R14: p95 ≤ 16 ms over 200 runs. R13: every external call site has an error case and a rejection case, with no unhandled rejection.

**Initial targets (LO4.2):**

| Target | Today | Target | Why |
|---|---|---|---|
| Lines, overall | 48.65% | ≥ 60% | about 200 reachable lines in untested hooks |
| Branches, overall | 39.05% | ≥ 48% | grow more slowly than lines |
| `src/model` lines / branches | 43.95% / 36.86% | ≥ 70% / ≥ 60% | the logic layer; low only because the Supabase repos are near 0% |
| Mutation score, `src/model` logic | not measured | ≥ 70% | a common first bar; equivalent mutants rule out 100% |
| R14 | not measured | p95 ≤ 16 ms | one 60 fps frame; p95 because of runner noise |
| Flakiness | not measured | 0 failures in 20 runs + all CI runs | date/TZ flakiness already found once |

**Schedule:** Tue 24: R2, R5. Wed 25: R19 TDD, Home `load()` TDD fix (R13), R9, R12, fast-check. Thu 26: Docker and Supabase setup, R8, R10. Fri 27: R7, R1 + Stryker, R3, R6, R11. Sat 28: R14, R15, R4, act() warnings, ESLint. Sun 29: R16 to R18, flakiness runs, ratchet, code review, evaluation.

**Unrealistic items flagged by the planner:**
- R8: 96 checks on the same day as the first Docker install.
- Fri 27 is overloaded.
- Stryker may not run with `jest-expo` (fallback: manual fault injection).
- The `src/model` 70% target depends on mocking the Supabase client, so it is the target most likely to be missed.
- R18's screen-reader pass needs a device.
- R14 depends on R3's tests.
- Red TDD commits must stay local or off open PRs so that "every CI run green" holds.

**Other facts:** 46 act() warnings counted (not 47). The delete-account function returns 401 without a token. Docker and the Supabase CLI are not yet installed: **K installs Docker Desktop and the Supabase CLI (`brew install supabase/tap/supabase`) before Thu.** Chose local Supabase via Docker over a hosted test project, because it is disposable, needs no network and can also run in CI.

**LOs:** 2.1, 2.2, 3.2 (adequacy criteria), 4.2 (targets)

---

## Entry 10: R2, state-transition testing of friend requests (24 Nov)

**Technique:** state-transition testing (STT), with a model written first in `docs/testing/stt-friend-requests.md`:
- states S0 none, S1 A→B pending, S2 B→A pending, S3 friends, each seen from both users' sides;
- events E1 A sends, E2 B sends, E3 A accepts, E4 A declines, E5 A removes;
- invalid events I1 send to self and I2 to I5 any action while logged out, each applied from a state where the same action would otherwise succeed, so the guard is proven;
- a mermaid state diagram of the valid transitions;
- a full state × event table with code line references, whether R2 and the code agree, and a Supabase comparison column.

**Test oracle = requirement R2, not the code.** 18 cells match an explicit clause of R2. In 7 cells R2 is silent (repeat send, send while friends, decline with nothing to decline), so the expected outcome was taken from the code with a written justification.

**Tests:**
- `__tests__/model/friendRequestStateMachine.test.ts` runs `it.each` over the shared table module `test-utils/friendRequestStt.table.ts`. The module sits outside `__tests__` because Jest would run it as a suite, and it is reusable against Supabase.
- Each test gets a fresh fake (`jest.resetModules`), builds the start state through the public API, applies the event, then asserts the result (exact error message) and the state from both users' sides.
- A guard test checks there are 25 unique cells.
- **Result: 25/25 pass against the fake. Adequacy criterion met (every state × event pair has a test).** Total suite: 405 tests. tsc: 0 errors.

**Defect found by comparing the fake with Supabase (finding 7):**
- In `userRepositorySupabase.ts:228-265`, accept, decline and remove filter with `.eq(...)` and return `{success:true}` even when 0 rows match. So **9 invalid actions report success** in production (S0-E3/E4/E5, S1-E3/E4/E5, S2-E5, S3-E3/E4), while R2 requires rejection and the fake rejects them.
- The logged-out message also differs ('Not authenticated' vs 'No user is currently logged in').
- Shows the **fake-vs-real drift** risk concretely (LO4.1). **Plan updated:** Thu 26 re-runs the identical table against Supabase (expecting 9 red cells), then fixes them TDD-style.

**Other findings:**
- `declined` is confirmed dead in both implementations (finding 6).
- **Finding 8:** there is no way to withdraw a sent friend request. This is a missing feature, not a defect against R2, and is recorded in the limitations.

**Coverage:** lines 48.65 → 48.76%, statements 45.71 → 45.94%, branches 39.05 → 39.51%, functions 42.47% unchanged. No floor moved, so thresholds stay 48/45/39/42. (Coverage barely moves because the fake was already partly covered. The value here is the systematic adequacy criterion, a point for LO3.2.)

**Docs updated:** requirements.md (R2 status, findings 7 and 8, limitations bullet, status counts now 3 covered / 8 partial / 7 untested) and test-plan.md (R2 Done, a new "R2 (Supabase)" row on Thu 26, traceability, plan history v1.1, evaluation of fake drift).

**LOs:** 3.1 (STT), 3.2 (adequacy), 3.3, 1.4 (oracle = requirement), 4.1 (fake drift), 2.1 (plan evolved because of a finding), 5.1 (defect by inspection and comparison)

---

## Entry 11: R5, enrolment and friends-only attendee names (24 Nov)

**Technique:** integration-level flow tests over the fake repositories, with equivalence partitioning of attendee types. The file is `__tests__/flows/friendsAttendeeFlow.test.tsx` (16 tests). Its header comment maps the tests to the R5 clauses: C1 enrol adds exactly once, C2 unenrol removes, C3 only friends are named, C4 the viewer is excluded.

**What was already covered (not duplicated):** `enrollmentFlow.test.ts` (id added and removed, enrolled user in the attendee list) and `EventDetailsScreen.test.tsx` (button states, a loose "Attending" match).

**New tests, at three layers:**
- **A, repository:** enrol makes the count go 0 → 1; enrolling twice is rejected ('Already enrolled in event: 3') and leaves exactly one entry; unenrol makes the count go 1 → 0; unenrolling when not enrolled is rejected; both are rejected while logged out.
- **B, view model** (`renderHook(useEventDetailsViewModel)`), **partitions of attendee type:** friend (named), non-friend (not named), the viewer themselves (not named), pending request sent and pending request received (not named; the boundary between friend and non-friend), all combined (only the friend is named, count 5). Ordering: names are sorted alphabetically.
- **C, end to end on the screen:** no attendees shows "Be the first to attend". With a friend and a non-friend enrolled, the screen shows "2 Attending · Bella". Pressing "Enrol in event" shows "3 Attending · Bella" (the viewer is counted but not named). Pressing "Enrolled" goes back to "2 Attending · Bella". With 3 friends it shows "Admin User, Bella +1 more".

**Oracle notes:** where R5 is silent (double-enrol rejection, unenrolling when not enrolled, logged out, alphabetical order, the "+N more" summary) the expected outcome was taken from the code, and the test names say so.

**Isolation:** static imports, with cleanup through the fake's public API after each test. A check before each test fails if any enrolment or friendship leaked from an earlier test. (At review we rejected `jest.resetModules` with React, because duplicate React instances cause "Invalid hook call".)

**Result:** 16/16 pass, **no defects**, no app code changed. Suite: 421 tests, tsc 0 errors. Adequacy met: each clause is asserted at the repository, view-model and UI levels, and all 4 attendee partitions are covered, with pending tested in both directions.

**act() warnings:** the new file produces 0. The full suite produces **between 45 and 48 per run, varying from run to run** with or without the new file. That is non-determinism (async loads finishing at unpredictable times), a flakiness signal worth citing for LO4. Noted on the Sat 28 task.

**Coverage ratchet:**

| | Lines | Statements | Branches | Functions |
|---|---|---|---|---|
| Before | 48.76% | 45.94% | 39.51% | 42.47% |
| After | 49.26% | 46.75% | 40.29% | 43.57% |
| Threshold | 48 → **49** | 45 → **46** | 39 → **40** | 42 → **43** |

**Docs:** test-plan.md (R5 Done, traceability, plan history v1.2, act-warning note) and requirements.md (R5 Covered; counts now 4 covered / 7 partial / 7 untested).

**LOs:** 3.1 (flow tests, EP), 3.2 (clause and partition adequacy), 3.3, 4.1 (act-warning non-determinism), 4.2 (ratchet)

---

## Entry 12: R19 reset-password screen, TDD, RED phase (24 Nov, afternoon)

**Context:** the TDD worked example for LO2.1. The feature comes from TODO.md ("Forgot Password, Deep Link Fix"): the reset email previously redirected to localhost and there was no screen. Work is on branch `feature/reset-password` with a PR, so the red commit never breaks `main`.

**R19 spec (added to requirements.md):** the reset-password screen, opened from the `uni-events://reset-password` deep link, has 9 clauses:
- C1: link-state partitions (checking / valid / invalid);
- C2: invalid-link message;
- C3: field validation (empty, then fewer than 6 characters with the 5/6 boundary, then mismatch), with no Supabase calls on invalid input;
- C4: `setSession(tokens)` then `updateUser({password})`, in that order;
- C5: setSession failure gives the invalid/expired message, no update, no redirect;
- C6: updateUser failure shows its message;
- C7: success calls `router.replace('/(tabs)')`;
- C8: both `resetPasswordForEmail` callers pass `{ redirectTo: 'uni-events://reset-password' }`;
- C9 (added at review): a signed-out user on reset-password is **not** redirected to /sign-in by the root layout gate.

**Assumptions recorded (A1 to A8), researched from the code and supabase-js 2.107:**
- A1, A2: implicit flow puts the tokens in the URL fragment, and `detectSessionInUrl:false`, so the app parses the URL and calls setSession.
- A3, A4: an `otp_expired` error fragment counts as invalid; tokens are accepted from the query string as a fallback; a PKCE `?code=` link counts as invalid.
- A5: Expo Router hides the fragment, so `expo-linking` `useURL()` is used.
- A6: the session is established on submit.
- A7: the redirect URL must be added in the Supabase dashboard. This is manual and untestable.
- A8: the layout gate blocked signed-out users.

**Testability change #3 (LO2.3):** the root layout's sign-in gate was extracted into a pure function `shouldRedirectToSignIn(segments, hasSession)` in `src/ui/navigation/authGate.ts`. Before, it was untestable, because the gate is bypassed when `USE_LOCAL_DATA` is set.

**Red tests (all fail on assertions, never on missing modules; tsc 0 errors):**

| File | Failing / total | Technique |
|---|---|---|
| `__tests__/hooks/useResetPasswordViewModel.test.ts` | 17/17 | EP on link states; BVA 5/6 chars; call order via `mock.invocationCallOrder` |
| `__tests__/screens/ResetPasswordScreen.test.tsx` | 5/5 | integration through the screen |
| `__tests__/hooks/passwordResetRedirect.test.ts` | 2/2 | C8 |
| `__tests__/navigation/authGate.test.ts` | 6/8 | EP: route (sign-in / reset-password / tabs / other) × session (yes / no) |
| `__tests__/hooks/useChangePasswordViewModel.test.ts` (existing) | 1/9 | old assertion updated to the new spec |

- **31 failing, 422 passing.** Example failures: `Expected "valid" Received "checking"`; `Unable to find an element with placeholder: New password`; gate `reset-password, signed out: Expected null Received "/sign-in"` (the actual bug).
- 2 gate cells pass against the stub on purpose: they pin the current correct behaviour (signed-out users on tabs or other routes still go to /sign-in) so it survives the refactor. Those are regression guards.
- Each validation test also asserts that `setSession` and `updateUser` were **not** called, so no test can pass against the inert stub.
- An existing test (`useChangePasswordViewModel.test.ts:128`) encoded the old behaviour (no redirect option). It was updated to the new spec, so it is red too. Example of tests evolving with requirements.

**Stubs:** the view model returns inert values, the screen renders null, the gate always returns '/sign-in', and the Supabase mock gained `setSession`.

**Commit (K):** `32f0c5b` "test(R19): add failing tests for reset-password screen (red)" on `feature/reset-password`, pushed. **PR #2** opened into `main`: https://github.com/KianBahia/Uni.events/pull/2

**CI run #9 on PR #2: failed in 1m 32s, as intended.** Install and type check passed, so the stubs compile. "Run tests with coverage" failed with **31 failed, 422 passed (5 of 36 suites)**, exactly matching the local red run. First failure: `R19 C1 › L1 tokens in the fragment -> valid: Expected "valid", Received "checking"`. The PR shows "All checks have failed" with ✕ on `32f0c5b`. Evidence: `evidence/06-pr2-r19-red-checks.png`, `evidence/07-ci9-r19-red-steps.png`, `evidence/07b-ci9-r19-red-log.txt`.

**Red phase correction (v1.3a), before green:** while preparing the green phase, Claude Code found that **assumption A5 was wrong**. Expo Router *does* expose the URL fragment (`useLocalSearchParams()['#']`), and `expo-linking`'s `useURL()` only reads the launch URL. So a reset link tapped **while the app is already running** would never reach the screen and would show "invalid or expired", which is a real bug that the original test design would have locked in.
- Decision (at review): correct the test, not ship around it. `ResetPasswordScreen.test.tsx` now supplies the link through mocked router params. A5 is rewritten in requirements.md (what was wrong, why, how it was found), and C1 now requires reacting to route-param changes.
- **New test U6 (app already running):** render with no params and expect the invalid message, then re-render with valid params and expect the form to appear. Red against the stub.
- Committed separately as `test(R19): correct link source to router params (red)`. Now **32 failing** (6 screen, 17 view model, 2 redirect, 6 gate, 1 change-password), 422 passing.
- **Portfolio point (LO2.2, 1.4):** TDD exposed a wrong design assumption *before* any feature code was written. The spec change is visible as its own commit, with the reason recorded. The gate function is named `getAuthRedirect` in the committed tests (the tests are the spec).

**LOs:** 2.1 (TDD, evolving plan), 2.3 (testability change #3), 1.1 and 1.4 (new requirement with assumptions), 3.1 (EP/BVA), 5.3 and 5.4 (CI red on PR)

---

## Entry 13: R19 GREEN (24 Nov)

**Rule followed:** no test file or mock was modified in the green phase. Claude in the thread verified this with `git diff -- __tests__ __mocks__`, which was empty. All 32 red tests now pass. **Full suite 454/454**, tsc 0 errors, 0 act warnings from the R19 files.

**Implementation:**
- `useResetPasswordViewModel`: a pure `parseRecoveryLink(url)` that hand-parses the fragment and query (avoiding React Native's weak `URLSearchParams`), with fragment values winning. It returns null on an `error` param, `type≠recovery`, missing tokens, or a PKCE `?code=` link. `linkState` is memoised on the url (that is why U6 passes). Validation order: empty, then too short (6), then mismatch. Submit calls setSession then updateUser, shows the error message on failure, and on success calls `router.replace('/(tabs)')`.
- `app/reset-password.tsx` reads the link from `useLocalSearchParams` ('#' plus query) and rebuilds it when the params change. It has an invalid-link state and styling matching change-password.
- C8: both `resetPasswordForEmail` calls pass `redirectTo: RESET_PASSWORD_DEEP_LINK` (a new constant in `src/constants/routes.ts`, following that file's "never hardcode routes" convention).
- C9: `getAuthRedirect(segments, hasSession)`. `app/_layout.tsx` now calls it instead of its inline gate logic. **Testability change #3 done.**
- i18n: a `reset_password` block in all 6 locales (138 keys each, parity holds; non-English values are English copies, following the repo's convention).
- TODO.md: the deep-link item moved to Recently Completed. High Priority is now "Nothing open."

**Manual step for K (assumption A7):** Supabase Dashboard → Authentication → URL Configuration → Redirect URLs → add `uni-events://reset-password`. Untestable from code; recorded in requirements.md and TODO.md. **Done by K on 24 Nov**: the Redirect URLs list now contains `uni-events://reset-password` (Site URL left as `exp://localhost:8081`). Evidence: `evidence/09-supabase-redirect-url.png`.

**Coverage ratchet:**

| | Lines | Statements | Branches | Functions |
|---|---|---|---|---|
| Before (R5) | 49.26% | 46.75% | 40.29% | 43.57% |
| After green | 51.90% | 49.56% | 43.22% | 44.70% |
| Threshold | 49 → **51** | 46 → **49** | 40 → **43** | 43 → **44** |

**Commit (K):** `e3a1d2a feat(R19): implement reset-password screen (green)`. PR #2 now shows ✕ 32f0c5b (red), ✕ b0bd8a8 (red, link-source correction), ✓ e3a1d2a (green); CI / test (pull_request) passed in 1m. Evidence: `evidence/08-pr2-green.png`.

**Still to come in this PR:** a refactor commit (shared `PasswordField` and `MIN_PASSWORD_LENGTH`, tests unchanged), then **C10** (a "Back to sign in" action on an invalid link, a dead end found during green planning) as its own red-then-green cycle.

**LOs:** 2.1 (TDD green with tests as the spec), 2.3, 3.3, 4.2 (ratchet)

---

## Entry 14: R19 REFACTOR (24 Nov)

**Rule followed:** behaviour-preserving, so no test file or mock changed. Verified with `git status` and `git diff -- __tests__ __mocks__` (empty). 454/454, tsc 0, 0 act warnings in the R19 and change-password test files.

**Changes:**
- `src/ui/components/PasswordField.tsx`: a shared component extracted from `app/settings/change-password.tsx`. Its label and eye toggle are optional, and it passes through all other TextInput props (testID, accessibilityLabel, textContentType...). Change-password keeps its labels, placeholder and toggle. Reset-password uses it with no label and no toggle, so the UX is unchanged (a toggle there would be new behaviour and is out of scope for a refactor).
- `src/model/user/passwordPolicy.ts`: `MIN_PASSWORD_LENGTH = 6`, replacing the literal 6 in change-password, reset-password and sign-up (a single source of truth for one rule).
- **Equivalence check:** Claude Code captured both screens' rendered input props before and after the change with a temporary test, then deleted it. They are identical, styles included. This is extra evidence that the refactor preserved behaviour, beyond the suite staying green.

**Coverage ratchet:** lines reached exactly 52.00% (959/1844), so the threshold went 51 → **52**. Thresholds are now 52 / 49 / 43 / 44. (The extraction removed duplicated, partly-uncovered code, so the lines percentage rose without new tests.)

**Commit (K):** `2fe28a5 refactor(R19): share PasswordField and MIN_PASSWORD_LENGTH`. CI ✓ on PR #2 (1m). Evidence: `evidence/10-pr2-refactor-green.png`.

**Review notes (Claude in the thread):** I asked for prop pass-through so that U1–U6 would find the inputs unchanged; it was confirmed by the equivalence check. For C10: use the sign-in route constant rather than '/sign-in', add U8 (button absent on a valid link) for the opposite partition, and report U7's exact failure line.

**LOs:** 2.1 (red → green → refactor completed), 4.2 (ratchet), 5.1 (refactor evidenced by unchanged tests plus a props snapshot)

---

## Entry 15: R19 C10 RED (24 Nov)

**Why C10:** found while planning the green step. The auth gate exempts `reset-password`, so a signed-out user who opens an invalid or expired link from a cold start sees the invalid-link message and has no way out. New clause C10: the invalid-link state offers "Back to sign in", which navigates to /sign-in.

**Tests (ResetPasswordScreen.test.tsx):**
- **U7** (invalid partition): params `{}`, press "Back to sign in", expect `replace('/sign-in')`. **Fails** with `Unable to find an element with text: Back to sign in` (a getByText assertion, not a crash; the rendered tree shows the invalid state with no button).
- **U8** (valid partition): with a valid link, "Back to sign in" must be absent. **Passes in red** by construction (the button doesn't exist yet). It becomes meaningful at green, where it stops the button leaking onto the form. This is a deliberate two-sided clause, recorded in plan history v1.6.

**Result:** 455 passed, 1 failed (U7), tsc 0. requirements.md: R19 is back to Partial (Covered 4, Partial 8). test-plan.md: v1.6.

**Review notes:** I asked for U8 and the exact failure line. The test asserts the literal route; the implementation will use `Routes.SIGN_IN`.

**Commit (K):** `d4342ba test(R19): C10 back-to-sign-in on invalid link (red)`. CI ✕ on PR #2, as intended. Evidence: `evidence/11-pr2-c10-red.png`.

**LOs:** 2.1 (TDD on a newly found requirement), 3.1 (EP: valid and invalid link partitions), 1.x (requirement found during development, fed back into requirements.md)

---

## Entry 16: R19 C10 GREEN (24 Nov)

**Rule followed:** no test, mock or package.json change (verified with git diff). U7 now passes and U8 still passes, so the button appears only in the invalid partition. 456/456, tsc 0, 0 act warnings in the R19 files.

**Implementation:** `app/reset-password.tsx` shows a primary `ActionButton` "Back to sign in" in the invalid-link branch only, calling `router.replace(Routes.SIGN_IN)` (the route constant, not a literal). A `reset_password.back_to_sign_in` key was added to all 6 locales (parity 139 keys each).

**Docs:** R19 is Covered for C1–C10 (Covered 5, Partial 7). test-plan.md v1.7.

**Coverage:** 52.05 / 49.72 / 43.48 / 44.78. No whole-number floor rose, so the thresholds stay at 52 / 49 / 43 / 44.

**A7:** already done by K (entry 13), so Claude Code's reminder is stale.

**Commit (K):** `f08e410 feat(R19): C10 back-to-sign-in (green)`. CI ✓. Evidence: `evidence/12-pr2-c10-green.png`.

**Merged:** PR #2 merged into main as merge commit **5227e4b** (Create a merge commit, so all 6 commits, including the red ones, stay in main's history). Branch `feature/reset-password` deleted. Evidence: `evidence/13-pr2-merged.png`. **R19 closed.**

**R19 TDD story in PR #2:** red (32f0c5b) ✕ → red correction (b0bd8a8) ✕ → green (e3a1d2a) ✓ → refactor (2fe28a5) ✓ → C10 red (d4342ba) ✕ → C10 green (f08e410) ✓ → merge 5227e4b.

**LOs:** 2.1, 3.1, 4.2

---

## Entry 17: R13 Home load() RED (24 Nov)

**Bug (finding 2):** `app/(tabs)/index.tsx` `load()` has no error handling. (a) If getAllEvents or getCurrentUser rejects, the rejection is unhandled and the user sees an empty list with no explanation. (b) In onRefresh, a rejection skips `setRefreshing(false)`, so the spinner is stuck forever. (c) If only the user-dependent calls reject, the already-fetched events must still show.

**Technique:** fault injection. `jest.spyOn(...).mockRejectedValue(new Error('Network request failed'))` on the local fakes, which repositoryFactory exports, so the screen sees the spies. Tests wait for the faulty call, flush once, then assert synchronously, so there are no findBy timeouts.

**Tests (`__tests__/robustness/homeLoadFailure.test.tsx`), red results:**
| Test | Fault | Red result |
|---|---|---|
| H1 | getAllEvents rejects | `Unable to find an element with text: Failed to load events` + Jest's leaked-rejection report |
| H2 | getCurrentUser rejects | same as H1 |
| H3 | refresh while load rejects | `Expected: false, Received: true` (spinner stuck) |
| H4 | getEnrolledEventIds rejects | the visible check passes (events render); fails only on Jest's leaked-rejection report, which is the real bug |
| H5 | reject once, then retry | `Unable to find... Failed to load events` + leak report |
| H6 | control | passes (expected) |

**Probe finding (worth mentioning in the portfolio):** the planned `process.on('unhandledRejection')` probe registered nothing inside Jest's sandbox (0 listeners, 0 events in a debug run). Rather than keep a check that could never fail, it was removed. Jest itself reports leaked rejections as test failures, so the protection remains. This is an example of validating the oracle before trusting it.

Pinned strings reuse existing keys (`errors.loading_events_generic`, `errors.retry`, in all 6 locales). The test file initialises i18n itself, so the screen needs no test-only import. Rest of the suite 456/456, tsc 0. Docs: R13 source and status, plan history v1.8.

**Review notes:** I asked for H3 to swallow onRefresh's rejection so it fails on the assertion rather than crashing; no test-only import in the screen; and the probe to be validated and removed if vacuous.

**Commit (K):** `7bad64d test(R13): Home load failure handling (red)` on branch `fix/home-load-errors`. **PR #3** "fix(R13): Home load failure handling" opened into main; CI ✕ as intended. Evidence: `evidence/14-pr3-r13-red.png`.

**LOs:** 2.1 (TDD bug fix), 3.1 (fault injection), 3.3/4.1 (validating the test oracle)

---

## Entry 18: R13 Home load() GREEN (24 Nov)

**Rule followed:** no test or mock change. H1–H6 pass; full suite 462/462; tsc 0; no leaked-rejection reports.

**Fix (`app/(tabs)/index.tsx`):**
- (a) try/catch around the events + current-user load → `loadError` state → a banner with "Failed to load events" and Retry (existing i18n keys, so no locale changes). A successful load clears the error.
- (b) onRefresh uses `try { await load() } finally { setRefreshing(false) }`, so the spinner always stops.
- (c) the user-dependent calls have their own try/catch; the previous ids are kept and the events still show (degraded, not blank).
- Retry has `accessibilityRole="button"` (I asked for this at review, to avoid a new R18 gap).

**Side effect, recorded honestly:** HomeScreen.test.tsx act warnings rose from 13 to 16–17 (3 runs each). The cause is the extra `setLoadError(false)` update on every successful load, which older tests don't await. Kept the simple code; deferred to the act-warnings cleanup (Sat 28). Plan history v1.9.

**Coverage:** 52.45 / 50.04 / 43.56 / 44.93. Statements floor 49 → **50**. Thresholds now 52 / 50 / 43 / 44.

**Docs:** finding 2 marked fixed. R13 stays Partial (the Supabase and Nominatim call sites are still pending).

**Commit (K):** `17912d3 fix(R13): handle Home load failures (green)`. PR #3 shows ✕ 7bad64d → ✓ 17912d3. Evidence: `evidence/15-pr3-r13-green.png`.

**Merged:** PR #3 merged into main as merge commit **98434ba** (both commits kept), branch deleted. Evidence: `evidence/16-pr3-merged.png`. Finding 2 closed; R13 still Partial (Supabase and Nominatim call sites remain).

**LOs:** 2.1, 3.1, 4.2

---

## Entry 19: R9 domain gate, EP partitions + first property-based test (24 Nov)

**Technique:** equivalence partitioning over the email domain, driven end-to-end (sign-in view model → real `userRepositorySupabase` → mocked client). The fake `universities` lookup is exact and case-sensitive, modelling Postgres `=`. Plus **property-based testing with fast-check** (new dev dependency, 4.11.0).

| ID | Partition | Result |
|---|---|---|
| D1 | supported `alex@epfl.ch` | accepted, profile created |
| D2 | unsupported | signed out, "not yet supported", no profile |
| D3 | `alex@EPFL.CH` | accepted (the client lower-cases) |
| D4 | subdomain `x.epfl.ch` | rejected (exact match; whether subdomains should count is a product question) |
| D5 | missing @ | rejected |
| D6 | empty | rejected before any lookup |
| D7 | trailing space | **`it.failing`**: new **finding 9**, the domain is not trimmed, so a supported user is signed out. Low severity. Failure reason verified (signOut called). |
| D8 | profile exists, unsupported domain | accepted with no check: the gate only runs on first sign-in (I asked for this partition at review) |
| P1 | any case variant ≡ the lower-case form | holds (seed 20261124, 200 runs; the generator includes `fc.domain()` at my request) |

**Property vs the database trigger:** the same property, run against a model of the case-sensitive SQL trigger (finding 1), fails after 13 runs and shrinks `EpFl.CH` → `epfl.cH`. This shows the property can detect the defect; the real trigger is to be checked on local Supabase (Thu 26). Evidence: `docs/testing/evidence/r9-property-vs-case-sensitive-model.txt` (in the repo).

**Safety of the mock change:** `__mocks__/supabaseClient.ts` gained `auth.getUser`; the previous 462 results are unchanged. 471/471, tsc 0.

**Coverage:** 53.31 / 50.90 / 44.74 / 45.24. Thresholds 52→**53**, 50, 43→**44**, 44→**45**.

**Commit (K):** `571542a test(R9): domain gate partitions and case property` pushed to main; CI ✓ (including `npm ci` with fast-check in the lock file).

**LOs:** 3.1 (EP), 3.2 (PBT, a new technique), 3.3/4.1 (showing the property's fault-detection power), 1.x (findings 9 and D8)

---

## Entry 20: Finding 9 fix, RED (24 Nov)

**From `it.failing` to TDD red:** D7 (a trailing space on a supported domain) was committed in entry 19 as `it.failing`. Switching it to a normal `it` on branch `fix/domain-trim` makes it the red test. Failure: `expect(jest.fn()).not.toHaveBeenCalled()`, received 1 call (`signOut`), so the supported user was rejected. 470 passed, 1 failed. Only the test file changed.

**Review note:** the header partition table still said "currently FAILS (F9)". I suggested updating it in the red commit, but the commit went in without that change. It will be fixed in a separate comment-only commit after green, so the green commit itself stays free of test edits.

**Commit (K):** `16a195b test(R9): D7 trailing-space domain must be accepted (red)`. **PR #4** opened, CI ✕ as intended. Evidence: `evidence/17-pr4-f9-red.png`.

**Pattern worth noting in the portfolio:** a defect is found → documented with `it.failing` (CI stays green, the defect is visible) → when we choose to fix it, `.failing` is removed (red) → fix (green). This keeps main green while never asserting buggy behaviour.

---

## Entry 21: Finding 9 fix, GREEN (24 Nov)

**Fix:** `getCurrentUser` trims the stored auth email once (`authUser?.email?.trim()`) before deriving the domain. Side benefits: a clean stored profile email and display name; a whitespace-only email falls into the existing "no email → reject" branch. The other partitions (D3, D5, D6, D8) are unchanged.

**Result:** D7 green, 471/471, no test file changed, tsc 0. Coverage 53.34 / 50.93 / 44.83 / 45.24; no floor rose, so thresholds stay 53 / 50 / 44 / 45. Finding 9 marked fixed; plan history v1.11.

**Commits (K):** `7be04c8 fix(R9): trim email domain before university lookup (green)`, then `7a32b26 test(R9): update D7 partition note after fix` (comment only). Both were pushed together, so GitHub ran CI only on the branch head: 7be04c8 has no status of its own, and 7a32b26 is ✓. Because 7a32b26 differs from 7be04c8 only by a test comment, its ✓ also evidences the green code. Lesson: push after each commit when you want a CI status per commit. Evidence: `evidence/18-pr4-f9-green.png`.

**Merged:** PR #4 merged into main as merge commit **64ace2d** (3 commits kept). Evidence: `evidence/19-pr4-merged.png`. Finding 9 closed.

---

## Entry 22: R12 notification-tap wiring, EP + BVA (24 Nov)

**Scope:** `app/_layout.tsx:69-86`: the response listener, the eventId → `/event-details/<id>` / associationId → `/association/<id>` pushes (eventId wins), and listener cleanup. The guard itself was already covered (entry 7).

**Harness:** renders the real root layout with local data; `getExpoPushToken` is mocked; the captured tap listener is fired inside act. Stack and global.css are stubbed in this file only, so no shared mock changed. 0 act warnings.

**Oracle:** every `router.push` argument must be a single safe segment under the expected prefix (a regex; `.` and `..` are excluded). It is applied to all cases, positive ones included (I asked for this at review).

| Cases | Result |
|---|---|
| N1–N3 valid payloads | correct pushes; eventId wins over associationId |
| N4–N10 invalid shapes (no ids, null, string, number, array, unknown type, numeric id) | no navigation |
| B1–B3 id boundaries (empty, empty + club id falls through, 1 char) | as expected |
| **B4–B6** `'../admin'`, `'1/attendees'`, association `'../admin'` | **`it.failing`**: the raw id is interpolated into the route, so the push goes to `/event-details/../admin` etc. → **finding 10, path injection from an untrusted push payload** |
| L1 unmount | both listeners removed once |

**Finding 10, threat model (as requested at review):** an attacker needs to be able to push to the user's token (via notify-new-event or a leaked token), so it is rated low to medium. Claude Code corrected itself: only the admin console's club list checks the role on the client, so deeper admin routes could open; writes still depend on RLS (R8, not yet verified). Expo Router's resolution of `..` on a real device is unverified. Suggested fix: `encodeURIComponent(id)` or an id-format check, as a later TDD cycle.

**Open question Q1 (not a finding yet):** the layout never calls `getLastNotificationResponseAsync`, so a tap that cold-starts a killed app may land on Home. Manual device-check steps are recorded in requirements.md. Possible Sunday task (Expo Go + screenshot).

**Result:** 17 new tests (3 `it.failing`), 488/488, previous 471 unchanged, tsc 0.

**Coverage:** 55.28 / 52.70 / 45.93 / 46.77. Thresholds 53→**55**, 50→**52**, 44→**45**, 45→**46**.

**Commit (K):** `13f96a3 test(R12): notification tap wiring partitions` on main.

**LOs:** 3.1 (EP/BVA on untrusted input), 1.x (finding 10 and Q1), 4.1 (explicit oracle and threat model; the limits of automated checking stated)

---

## Entry 23: Local Supabase environment ready (24 Nov)

**Why:** Thursday's database-level work (R2 against the real Supabase, R8 RLS decision table, R10 delete-account, and the finding 1 trigger case-sensitivity check) needs a real Postgres with our migrations. A throwaway local stack is used, never production.

**Setup on K's Mac (and the problems hit, useful for the "environment" limitations section):**
- Supabase CLI: an old global npm install was SIGKILLed by macOS, so it was removed. Homebrew refused because Xcode CLT was outdated, so the official release binary (CLI **3.4.0**) was installed into `~/.local/bin`.
- Docker Desktop 4.100.1 (engine 29.9.3, arm64, 7.7 GiB for the VM). The `docker` CLI was not on PATH, so `~/.docker/bin` was added.
- A smoke test in `~/sb-test`: `supabase init` + `supabase start` pulled the images and the stack came up healthy (API :54321, DB :54322, Studio :54323, Mailpit :54324).

**Notes for Thursday:** the CLI 3.x config file is `supabase/config.jsonc`. In the repo, `supabase/migrations/add_push_tokens.sql` lacks a numeric prefix and will be skipped unless renamed. There is no seed.sql, so `universities` rows must be seeded. The local stack binds to 0.0.0.0 with default keys, so stop it when it isn't in use.

---

## Entry 24: Finding 10 fix, RED (24 Nov)

B4–B6 changed from `it.failing.each` to `it.each` on branch `fix/notification-route-encoding`, with their header rows updated now so green needs no test edit (the lesson from entry 20 applied). 485 passed, 3 failed, tsc 0. Failures, e.g. B4: expected `/event-details/..%2Fadmin`, received `/event-details/../admin` (likewise B5 `1%2Fattendees`, B6 `/association/..%2Fadmin`).

**Oracle strengthened by Claude Code:** B4–B6 now also assert exactly one push, to the exact encoded route, not only the safe-segment regex. Reason: a "fix" that simply dropped the navigation would also satisfy the regex. **Trade-off (worth a line in the portfolio):** the test now pins the fix mechanism (`encodeURIComponent`), so the oracle is stronger but more coupled to the implementation. Accepted, because preserving the navigation is part of the requirement.

**Commit (K):** `422c56e test(R12): B4-B6 ids must not change the route (red)`. **PR #5** "fix(R12): encode notification ids in routes", CI ✕ as intended. Evidence: `evidence/20-pr5-f10-red.png`.

---

## Entry 25: Finding 10 fix, GREEN + a remaining boundary gap (24 Nov)

**Fix:** `app/_layout.tsx` wraps both ids in `encodeURIComponent` (with a comment). `../admin` → `/event-details/..%2Fadmin`, `1/attendees` → `/event-details/1%2Fattendees`. B4–B6 green, 488/488, no test change, tsc 0. Coverage unchanged (55.28 / 52.70 / 45.93 / 46.77).

**Gap found by thinking at the boundary:** `encodeURIComponent` leaves `.` and `..` unchanged, so an id that is exactly `..` still escapes (`/event-details/..`). No current test covers it. Recorded as a remaining gap under finding 10 (plan history v1.13). Decision: close it in the same PR as its own red/green cycle (B7, B8), before merging.

**Commit (K):** `5c38839 fix(R12): encode notification ids in routes (green)`, pushed.

---

## Entry 26: Finding 10, dot-only ids RED (24 Nov)

B7 (`eventId: '..'`) and B8 (`'.'`) added to the no-navigation group, with the header rows written for the fixed behaviour. Red: each expected 0 pushes but received 1 (`/event-details/..`, `/event-details/.`). 488 passed, 2 failed, tsc 0. Only the test file changed.

**Commit (K):** `396e80e test(R12): dot-only ids must not navigate (red)`, pushed.

---

## Entry 27: Finding 10 fully fixed, GREEN (24 Nov)

**Guard:** a small `isRoutableId` in `app/_layout.tsx` rejects empty or dot-only ids before navigating. A dot-only eventId now falls through to the associationId (like an empty one), otherwise there is no navigation. Ids are still encoded. B7/B8 green, 19/19 in the file, 490/490, no test change, tsc 0.

**Coverage:** branches 46.01%, so that threshold went 45 → **46**. Thresholds are now 55 / 52 / 46 / 46.

**Status:** finding 10 fully fixed. R12 is covered except open question Q1 (cold start, manual device check).

**Finding 10 story in PR #5:** it.failing (13f96a3, on main) → red B4–B6 (422c56e) ✕ → green encode (5c38839) ✓ → boundary gap found → red B7/B8 ✕ → green guard (d923bd1) ✓ → merge ee4d185.

**Commit (K):** `d923bd1 fix(R12): reject dot-only notification ids (green)`. PR #5 shows ✕ 422c56e → ✓ 5c38839 → ✕ 396e80e → ✓ d923bd1 (each pushed separately, so each has its own status). Evidence: `evidence/21-pr5-f10-green.png`.

**Merged:** PR #5 merged into main as merge commit **ee4d185** (4 commits kept). Evidence: `evidence/22-pr5-merged.png`. **Finding 10 closed.**

---

## Entry 28: Local Supabase test environment + DB test runner (24 Nov)

**What:** `supabase init` (config.jsonc, local ports, Postgres 17); `add_push_tokens.sql` renamed to `006_add_push_tokens.sql` (the CLI skipped unnumbered files); an idempotent `seed.sql` (epfl.ch, `on conflict do nothing`); `supabase/.temp` untracked (it held the real project ref and org id, not secrets; old commits still contain them). `supabase db reset` applied all 6 migrations plus the seed cleanly.

**Runner:** `npm run test:db` (`jest.db.config.js`, node env, runInBand, no coverage), excluded from `npm test`. Separate `tsconfig.db.json` with Node types, so the app's typing is unaffected (`typecheck:db`). The helper reads keys from `supabase status -o env` and **refuses any non-localhost URL** (a guard against ever hitting production), with a friendly error if the stack isn't running. `createTestUser()` makes a fresh auth user per test, with cascade cleanup.

**Smoke tests (3/3):** schema and seed present; the trigger creates a profile row; an anon client sees no `users` rows (RLS on). `npm test` still 490/490 with identical coverage.

**Schema drift check (read-only, code vs migrations):** nothing used by the app or functions is missing from the migrations. **Observations (to confirm with DB tests, then number as findings):**
- **O1:** the push-token upsert in `app/_layout.tsx` omits `user_id` (NOT NULL, and RLS requires it), so every save probably fails silently. Likely explains "No push tokens" in TODO.
- **O2:** the `push_tokens` SELECT policy has `USING (true)` and no role, so any client could read every token. This weakens finding 10's precondition.
- **O3:** the `notif_*` columns are never written (preferences live in AsyncStorage), so the server-side mute filter always sees "on".
- **O4:** 001 already seeds universities, hence the idempotent seed.

**CI:** local only for now (2–3 min Docker start-up, and only a smoke test so far); a separate CI job is planned once the R8/R10 tests exist.

**Commit (K):** `3e8fe80 test(env): local Supabase and DB test runner`.

**LOs:** 2.x (test environment and instrumentation), 4.x (environment limitations), 1.x (O1–O3)

---

## Entry 29: R2 state table against the real Supabase repository, finding 7 confirmed (24 Nov)

**Technique:** the same 25-cell STT table (shared data module) as the fake-repo test, now driving the **real `userRepositorySupabase`** on local Postgres with RLS. The test swaps the signed-in client (A / B / nobody) behind a mocked module getter; `imageUpload` is stubbed (RN-only). No app change was needed. Fresh users per cell; start state inserted via the service client; end state checked from both sides; `friend_requests` rows snapshotted before and after each action.

**Evidence discipline (asked for at review):** run 1 with no cells marked as expected failures was saved verbatim (`docs/testing/evidence/r2-supabase-run1.txt`) before any `it.failing` was added; there is a per-cell table of which assertion failed and why; two identical final runs; no leftover rows.

**Result:** run 1 failed **exactly the 9 cells predicted by finding 7** (by code reading on 23 Nov): accept in S0/S1/S3, decline in S0/S1/S3, remove in S0/S1/S2. **9 confirmed, 0 refuted, 0 new.** In each one only the result assertion failed (`{success: true}` where R2 requires a rejection); the rows were unchanged, so the state views still matched R2. **Mechanism:** the repository's own `.eq` filters match 0 rows and the 0-row update or delete is reported as success. No hidden DB or RLS errors. The logged-out and self cells reject correctly ("Not authenticated").

**Why this matters for the portfolio:** a prediction made by static review was confirmed by dynamic testing against the real stack. It's also a clear example of fake-vs-real drift (the fake rejects, the real one "succeeds"). The same silent 0-row pattern is suspected in O1 (push tokens), to be tested in R7/R8.

**Checks:** test:db 29/29 twice (9 `it.failing`), typecheck:db and tsc 0, npm test 490/490. Docs: stt doc gets a measured Supabase column + divergence table; finding 7 marked confirmed; plan history v1.16.

**Commit (K):** `6b57ade test(R2): state table against local Supabase`.

**LOs:** 3.1 (STT), 3.3/4.1 (prediction vs measurement, fake-vs-real), 1.x (finding 7 confirmed)

---

## Entry 30: R8 RLS decision table on local Postgres, findings 11–15 (24 Nov)

**Technique:** a decision table (`docs/testing/rls-decision-table.md`) written **before** any run, with R8 as the oracle. 4 roles (student, club admin, other-club admin, app admin) × 4 operations × own/other university × 3 tables = **96 cells**, plus anon (N1–N12), self-enrolment (X1–X2), push_tokens (P1–P3) and a finding 1 trigger check (F1–F3). Seven R8-silent decisions (D1–D7) are recorded with their sources. **The oracle checks the real effect via the service client**, because RLS denials are often silent (an empty SELECT, 0-row UPDATE/DELETE). The API response is logged per cell as evidence. Run 1 (nothing marked as failing) is saved: `docs/testing/evidence/r8-rls-run1.txt`.

**Results:** 87/96 as R8 requires; anon 12/12 denied; X1 ✓, X2 ✗; P1–P3 ✗; F1–F3 ✓. Two identical final runs (146/146 across the DB files), no leftovers.

| Finding | Severity | What |
|---|---|---|
| **11** | medium-high | Any signed-in user can INSERT clubs, and events under any club, in their university (the INSERT check only tests university, not admin) → impersonating clubs |
| **12** | medium | An app admin can SELECT/DELETE other universities' clubs and events (the app-admin clause has no university condition); a delete cascades to events and enrolments |
| **13** | low | Self-enrolment in another university's event (the insert check is only `user_id = auth.uid()`; an FK ignores RLS); needs the event id |
| **14** | high | `push_tokens` "service role reads all" policy applies to every role: anyone with the public anon key can read every token and owner (**O2 confirmed**; makes finding 10's precondition universal) |
| **15** | high (functional) | The app's token upsert omits `user_id` → `42501` RLS violation, ignored by the app → **no push token is ever stored**, so no notifications can work (**O1 confirmed**) |

**Other:** O5 (observation): all roles can read same-university attendee rows, so R5's friends-only rule is client-side only. **Finding 1 downgraded to latent:** Supabase Auth lower-cases stored emails, so the case-sensitive trigger never sees mixed case (the fast-check model prediction stays as evidence; the real system is protected one layer up). Prediction vs result: the stated predictions for 11, 13, 14 and 15 were all confirmed; 12 was not predicted.

**Helper:** `createTestUser` takes a domain. npm test 490/490, tsc/typecheck:db 0. Plan history v1.17.

**Commit (K):** `ec16c27 test(R8): RLS decision table and push_tokens policies` on main.

**LOs:** 3.1 (decision table), 3.3/4.1 (effect-based oracle; prediction vs measurement), 1.x (findings 11–15), 4.x (finding 1 downgraded on evidence: honest re-evaluation)

---

## Entry 31: Plan for fixing findings 14/15 and 11/12 (24 Nov)

**Root causes (from reading the migrations):**
- **15:** the app's token upsert sends `{token, platform, updated_at}` with no `user_id`. The column is NOT NULL and the policy `WITH CHECK (auth.uid() = user_id)` → 42501, and the error is ignored → the table stays empty.
- **14:** `006` policy "Service role reads all tokens" `FOR SELECT USING (true)` with no `TO` role, so it applies to anon and authenticated. The service role bypasses RLS anyway, so the policy is unnecessary.
- **11 + 12:** the `004` write policies are single `FOR ALL` policies. `USING (is_association_admin(..) OR is_app_admin())` only constrains existing rows; INSERT is checked only by `WITH CHECK (university_id = mine)` → any student can insert (11). `USING` also grants SELECT/DELETE to app admins with no university condition → cross-university read/delete (12).

**Fix plan:** two branches/PRs. (1) `fix/push-tokens`: new migration `007` dropping the policy plus the app sending `user_id`, skipping when signed out and handling the error; edge case: the device switching user. (2) The write policies split into per-operation policies with own-university AND admin. The DB tests aren't in CI, so their red/green evidence is saved `test:db` output files; the app part of 15 gets a CI Jest test (✕/✓). **Production:** K applies migrations manually via the SQL Editor; Claude never touches it.

**Observation O6:** migration `004` runs `UPDATE users SET role = 'app_admin' WHERE email = 'test@epfl.ch'`, so a test account is app admin in production. K to check that the account doesn't exist with a weak password.

**Submission note:** the repo documents exploitable holes (11, 14) in a live project, so fix them in production before making it public, or give the markers private access.

---

## Entry 32: F14/F15, refactor step (testability change #4) (24 Nov)

The push-token save was inline in `app/_layout.tsx` and only ran when `USE_LOCAL_DATA` was false (never in Jest), so no test could reach it. It was extracted verbatim into `src/model/notifications/pushTokens.ts` (`savePushToken`, plus a no-op `removePushToken` placeholder for the red tests) as its **own behaviour-preserving commit**, before red (I asked for this at review, so the commit sequence reads refactor ✓ → red ✕ → green ✓). npm test 490/490, tsc 0. Coverage dipped slightly (55.21 / 52.67 / 46.01 / 46.71), still above the floors.

Plan review also added T5 (Sign Out must call removePushToken *before* signOut, checked by call order) and "no new permission prompt at sign-out".

**Commit (K):** `0198b1d refactor(F15): extract push-token save into pushTokens.ts (no behaviour change)` on branch `fix/push-tokens`. **PR #6** opened; CI ✓. Evidence: `evidence/23-pr6-refactor.png`.

---

## Entry 33: F14/F15 RED (24 Nov)

Tests and docs only, on `fix/push-tokens`. **CI (5 red):** T1 payload lacks `user_id`; T2 saves while signed out; T3 a 42501 error is reported as success; T4 sign-out doesn't delete or forget the token; T5 (SettingsScreen) Sign Out doesn't call `removePushToken()` before `signOut` (checked by call order, no-argument call, so no permission or token lookup at sign-out). **DB (4 red):** P1/P2 another user and anon can read A's token; P3 the app's real `savePushToken` returns `{success: true}` but stores nothing (the **silent failure** directly evidenced); P4 the device switching user. All failures are assertions; no crashes or timeouts; no leftovers. Evidence: `docs/testing/evidence/f14-15-red.txt` (owners as role labels, no ids). Plan history v1.18; testability change #4 recorded.

**Commit (K):** `c0ddd62 test(F14,F15): push tokens must be private and saved per user (red)`. PR #6 CI ✕ as intended. Evidence: `evidence/24-pr6-red.png`.

---

## Entry 34: F14/F15 GREEN, fixed locally (24 Nov)

**Fix:** migration `007_fix_push_tokens.sql` drops "Service role reads all tokens" (notify-new-event uses the service-role key, which bypasses RLS, so it is unaffected). `pushTokens.ts`: saves with `user_id`, skips when signed out, warns and returns the error on failure, remembers the saved token; `removePushToken()` deletes it for the signed-in user and then forgets it. `_layout.tsx`: the save effect is keyed on the signed-in user (it previously ran once on mount, so a user signing in later never got a token). Settings: Sign Out calls `removePushToken()` (no argument, so no permission prompt) before `signOut`. Verified on disk: no test or mock changed; the settings handler does not call `getExpoPushToken`.

| Test | Red | Green |
|---|---|---|
| P1/P2 other user / anon reads A's token | visible | not visible |
| P3 app save as S | `{success: true}`, nothing stored | stored, owned by S |
| P4 A saves → A signs out → B saves | nothing stored | owned by B |
| T1–T5 (CI) | 5 failing | pass |

test:db 147/147 twice (identical), npm test 495/495, tsc/typecheck:db 0. Coverage 55.79 / 53.18 / 46.27 / 47.18; statements 52→**53**, functions 46→**47**. Evidence: `docs/testing/evidence/f14-15-green.txt`.

**Residual risk (accepted, documented):** if a user never signs out (reinstall, expired session), the token stays with them; the next user's save fails (now with a warning). A SECURITY DEFINER transfer function would close it.

**Production still pending:** migration 007 must be applied to the real project by K, and the client fix only reaches users in a new app build.

**Commit (K):** `b2f54ed fix(F14,F15): private push tokens saved per user (green)`. PR #6 shows ✓ 0198b1d (refactor) → ✕ c0ddd62 (red) → ✓ b2f54ed (green). Evidence: `evidence/25-pr6-green.png`.

**Merged:** PR #6 merged into main as merge commit **d551bd4** (3 commits kept), branch deleted. Evidence: `evidence/26-pr6-merged.png`.

**Production (applied by K, 24 Nov):** `drop policy if exists "Service role reads all tokens" on push_tokens;` run in the Supabase SQL Editor. The dashboard now shows only "Users manage their own tokens" on `push_tokens`. Evidence: `evidence/27-prod-push-tokens-policy.png`. **Finding 14 is closed in production.** Finding 15 (a client fix) reaches users with the next app build.

---

## Entry 35: DB tests in CI (`db-tests` job) (24 Nov)

Branch `fix/admin-write-policies`, commit 1 of 3. A new job `db-tests` runs in parallel with `test` (20 min timeout): checkout → Node 22 → `supabase/setup-cli@v1` (3.4.0) → `supabase start -x` with 10 services excluded (realtime, storage-api, imgproxy, mailpit, postgres-meta, studio, edge-runtime, logflare, vector, supavisor; only Postgres, gotrue, PostgREST and Kong run) → `npm ci` → `npm run test:db` → `supabase stop --no-backup` (always). No secrets: the runner's local keys come from `supabase status`, and the localhost guard applies. Verified locally with exactly that exclude list: 7 migrations + seed applied, 147/147; local timing ~7 s start, ~11 s tests (images cached). The `it.failing` marks keep it green, so this commit should be ✓. **Why now:** so the F11/F12 red/green is visible in CI for DB rules too, not only in saved files. A stretch item from the test plan is now done; plan history v1.20.

**Commit (K):** `8f6a703 ci: run DB tests against a local Supabase`. **PR #7** opened; both checks ✓ (`test`, `db-tests`). The first CI run of `db-tests` took **1m 55s**: Supabase start (image pulls) 1m 14s, `npm ci` 11s, DB tests 16s, stop 3s. 1 annotation warning: `supabase/setup-cli@v1` targets Node 20 (deprecated) and is forced to run on Node 24. It's harmless for now (the job passed); to check on the Saturday CI tidy-up whether a newer setup-cli major targets Node 24, the same kind of bump as the v7 actions in entry 7. Evidence: `evidence/28-pr7-ci-dbtests.png`, `evidence/29-dbtests-job-steps.png`.

---

## Entry 36: F11/F12 RED (24 Nov)

Exactly 9 cells removed from `DIVERGES` (F11: associations INSERT own by S/CA/OA, events INSERT own by S/OA; F12: associations and events SELECT/DELETE other by AA). X2 (F13) is still `it.failing`. test:db: 9 failed / 138 passed, all on the effect assertion (expected false, received true); the API responses show each wrong action "succeeding" (rows returned, rows created or deleted). No leftovers. Evidence: `docs/testing/evidence/f11-12-red.txt`. Plan history v1.21. **The first DB red designed to be visible in CI** (expected `db-tests` ✕, `test` ✓).

**Commit (K):** `a5a5582 test(F11,F12): club/event writes need admin of own university (red)`. **CI: `db-tests` ✕ (9 failed, 138 passed, 147 total), `test` ✓.** This is the first time CI itself caught a database-rule failure. Evidence: `evidence/30-pr7-f11-12-red.png`, `evidence/31-dbtests-red-log.png`.

---

## Entry 37: F11/F12 GREEN, merged and fixed in production (24 Nov)

**Fix:** migration `008_fix_admin_write_policies.sql` drops the two `FOR ALL` write policies (on associations and events) and replaces them with separate INSERT / UPDATE / DELETE policies. Each one is `TO authenticated` and limited to the actor's own university. Associations INSERT is app admin only. Events writes also require the event's club to be in the same university. No SELECT policies were added: reads stay with the 002 own-university rules, which ends the app admin's cross-university reads. 004's test@epfl.ch line was left untouched (O6).

**Local results:** test:db 147/147, run twice with identical results and no leftovers. npm test 495/495. tsc and typecheck:db have 0 errors. `supabase db reset` applied all 8 migrations cleanly. **Comparing effects with R8 run 1:** only the 9 F11/F12 cells changed (all are now denied). The other 87 cells, N1–N12 and X1 are unchanged. X2 (F13) still diverges. No app or test code changed.

**Regression check of the app's own writes (reviewed before committing):** createAssociation (app admin), updateAssociation and deleteAssociation (club admin or app admin), createEvent, updateEvent and deleteEvent (club admin or app admin) are all still allowed. notify-new-event reads with the service role and is unaffected. Gap noted: the fake repositories enforce no permissions, so only the DB tests can catch permission bugs (noted under F11).

**Docs:** requirements.md (F11/F12 fixed; R8 96/96 covered with F13 open; 6 covered, 7 partial), rls-decision-table.md ("results after the fix"), test-plan.md v1.22, evidence `f11-12-green.txt`.

**Commit (K):** `30449b6 fix(F11,F12): per-operation admin write policies (green)`. **CI on PR #7: `db-tests` ✓ (2m), `test` ✓ (59s).** The PR commit list shows ✓ `8f6a703` (CI job), ✕ `a5a5582` (red), ✓ `30449b6` (green), so red then green is visible in CI for a DB defect. **Merged** with a merge commit `a9ebae0`.

**Production:** K ran 008 in the Supabase SQL Editor. `pg_policies` now shows 8 rows: for each table, delete/insert/update admin policies plus `*_read_own_university`. The old `*_write_*` policies are gone. **F11 and F12 are fixed in production.** The repo can now be made public safely as far as these findings go (O6 still to check).

**Evidence:** `evidence/32-pr7-f11-12-green.png`, `evidence/33-pr7-merged.png`, `evidence/34-prod-008-policies.png`.

**LOs:** 3.3, 3.4, 5.3, 5.4, 4.1

---

## Entry 38: O6 checked in production (24 Nov)

`select email, role from public.users where role = 'app_admin'` returned one row: test@epfl.ch, app_admin. Its password isn't in the repo, but migration 004 names the account, and K no longer knew its password. **Action (K, SQL Editor):** `update public.users set role = 'student' where email = 'test@epfl.ch';` ('student' is the schema default and is allowed by the check constraint in 001). Production now has no app admin. When one is needed, K grants it to an account K controls, by email in the SQL Editor, not in a migration. **LOs:** 4.1, 5.1

---

## Entry 39: R10 account deletion against local Supabase (24–25 Nov), branch test/r10-delete-account

**Approach:** a system test of the real `delete-account` Edge Function on the local stack (edge-runtime now enabled, also in CI). **Oracle independent of the code under test:** the user-owned tables are discovered from the database's own foreign keys (pg_constraint), not from the function's list. A guard test fails if a discovered table has no seeding step. The victim and a bystander are seeded into every table. A new `sql()` helper uses `pg` (localhost guard; chosen over `supabase db query` because the CLI prints the linked real project's banner).

**Discovered:** public users, event_attendees, user_association_subscriptions, association_admins, user_follows (both columns), friend_requests (both), push_tokens, all CASCADE, plus 8 auth tables.

**Results: D1–D8 all passed on the first run** (test:db 156/156, twice, no leftovers; npm test 495/495; tsc 0). D3: no header → 401 from the function itself. D4: garbage JWT → 401 from the gateway's verify_jwt. D5: a body naming the bystander is ignored. D6: the dead but validly signed token → 401 from the function's getUser(). D7: the only admin leaves → the club survives with 0 admins. D8 fault injection (temporary trigger on association_admins) → 500 naming the step, and a retry completes.

**Decisions (K, with my review):** **O7** = deletes are not atomic (after a failure at step 3, attendees and subscriptions are gone but the user can still sign in; a retry completes; low). **Finding 16 (medium)** = profile photos in Storage (`association-images/users/<id>/`) are not deleted, and the bucket is public, so old URLs stay reachable. R10 stays **partial**. Counts: 6 covered, 7 partial, 6 untested. Plan history v1.23. O6 is not yet written in the repo docs (to add).

**Commit (K):** `4ef614e test(R10): account deletion against local Supabase`. **PR #8: `db-tests` ✓ (2m, now with edge-runtime and esm.sh), `test` ✓ (1m).** Enabling the edge runtime added no visible CI time. Evidence: `evidence/35-pr8-r10-green.png`.

**LOs:** 1.1, 2.1, 3.1, 3.3, 4.1, 5.3

---

## Entry 40: F16 RED, profile photos left after account deletion (25 Nov), branch fix/f16-delete-account-photos

**Setup:** storage-api enabled locally and in CI (local start 6–7 s → 8 s; CI pulls about 1.4 GB more). Migration 002 makes both buckets public.

**Tests** (`__tests__/db/deleteAccountStorage.db.test.ts`, headers written for the fixed behaviour): S1 uploads 2 photos through the app's real `uploadImage` as the victim (5 ms gap, distinct paths asserted) → ✕ (2 objects remain, both public URLs 200). S2 guard: the bystander's photos and a club logo (`<clubId>/logo/`) are untouched → ✓. S3 guard: no photos, deletion works → ✓. S4: 105 objects (crosses the 100-per-page list limit) → ✕ (105 remain). S5 fault injection: a temporary trigger on storage.objects (local, as postgres, checked to really block first) → ✕ (200, and rows deleted; the fix must do storage first). **test:db: 3 failed / 158 passed, 16.7 s.** No leftovers. Evidence `f16-red.txt`. Plan history v1.24.

**Probe (report only, `storage-policies-probe.txt`):** the storage policies are only INSERT-to-authenticated plus public SELECT. A plain student can upload into another user's `users/<B>/`, another club's folder and another club's event folder. It cannot replace its own photo (403), and deleting its own photo returns no error but removes 0 objects (silent, like F7). → **candidate finding 17 (medium).** Also recorded: the CDN-cache limitation, a read-only orphan-photo query for K to run, and O6 in requirements.md.

**Commit (K):** `5f89e82 test(F16): delete-account must remove profile photos (red)`. **PR #9: `db-tests` ✕ (after 2m), `test` ✓ (1m).** CI log: **3 failed, 158 passed, 161 total** (32.7 s; job 2m23s including the storage-api pull), matching the local run. Evidence `evidence/36-pr9-f16-red.png`, `evidence/37-dbtests-f16-red-log.png`.

**LOs:** 1.1, 2.1, 3.1, 3.3, 4.1

---

## Entry 41: F16 GREEN (25 Nov)

**Fix:** `delete-account` gets a step 0, `removeFolder()`, which lists `association-images/users/<userId>/` 100 at a time, recurses into folders and removes files until empty. A no-progress guard stops the loop if the same page comes back twice. Any storage error returns 500 "Failed deleting profile photos" **before any row is touched**. A code comment records the storage-first trade-off (O7).

**Results:** test:db 161/161 twice (16.6 s), no leftovers. npm test 495/495, tsc and typecheck:db 0. S1 0 objects left, old URLs now 400. S2 untouched. S3 200. S4 105 → 0. S5 500, with the profile row and auth user intact. D1–D8 still pass. No test edits. Ids redacted as `<uuid>` in `f16-green.txt` (stated in its header).

**Docs:** finding 16 fixed locally, production pending (function deploy by K). **Finding 17 (medium, open)**: any signed-in user can upload into any path of both public buckets, and no one can replace or delete their own photo (silent failure). O7 updated. R10 covered (D1–D8, S1–S5): 7 covered, 6 partial. Plan history v1.25.

**Commit (K):** `adcd8b7 fix(F16): delete-account removes profile photos first (green)`. **PR #9: ✕ `5f89e82` (red), ✓ `adcd8b7` (green); `db-tests` ✓ 2m, `test` ✓ 56s.** Merged as `a1f4364`, branch deleted. **Production:** K deployed the new delete-account through the dashboard (Code tab shows `removeFolder`; deployments 2; 0 invocations since the deploy). **F16 fixed in production.** Evidence 38–42 (note: 40–42 show the project URL, so crop it before using them in the portfolio).

**My review note:** if a page holds only folders, the function returns after emptying them without re-listing, so more than 100 sub-folders could be missed. Profile photos are flat, so this doesn't matter in practice; noted for the code review.

**LOs:** 3.3, 3.4, 5.3

---

## Entry 42: F17 RED, storage write policies (25 Nov), branch fix/f17-storage-policies

**Step 1, mapping the app's storage writes:** A club logo/banner edit `<clubId>/{logo,banner}/` (club admin or app admin). B club create, the same path, after the row exists (app admin). C event image `event-images/<clubId>/events/` (keyed on the club, not the event). D profile `users/<uid>/` (no UI caller today). E `event-images/<eventId>/` is dead code (code-review note). F delete-account uses the service role, so it's unaffected. **New finding 18 (low, functional):** in create mode the logo and banner URLs are never written back to the club (`useAddEditAssociationViewModel.ts:160-168, 186-192`), so a new club's images are orphaned.

**Test design:** a decision table in `storagePolicies.db.test.ts`: 7 actors (owner, other student, club admin, other-club admin, app admin, other-university student, anon) × 9 paths × 3 operations (insert, upsert over existing, delete), minus anon's own profile = **186 cells**. Effect-based oracle (existence/size through the service client), because storage deletes fail silently.

**Red:** **66 failed / 121 passed (new file, 6.1 s)**, exactly as predicted: 42 inserts that should be denied succeed, 12 upserts that should be allowed are denied (403), and 12 deletes that should be allowed silently remove 0. 120 guard cells already pass. Full test:db: 66 failed / 282 passed / 348 total, 21.6 s. No leftovers. Plan history v1.26. Evidence `f17-red.txt` (ids redacted).

**Commit (K):** `24c1476 test(F17): storage writes scoped to owner or club admin (red)`. **PR #10: `db-tests` ✕ (2m34s), `test` ✓ (1m). CI log: 66 failed, 282 passed, 348 total (44.3 s)**, identical to the local run. Evidence `evidence/43-pr10-f17-red.png`, `evidence/44-dbtests-f17-red-log.png`.

**LOs:** 1.1, 2.1, 3.1, 3.3, 4.1

---

## Entry 43: F17 prep commit and GREEN (25 Nov)

**Prep commit (K):** `test(F16): S2 club image uploaded by the club's admin`. F16's S2 uploaded a club logo as a plain student, which only worked because of F17. Changing the setup only (B made club admin), in its own commit before green, kept green free of test edits. **Portfolio point:** tightening a security rule exposed a test fixture that depended on the defect.

**Fix:** migration `009_fix_storage_policies.sql` drops the two bucket-wide upload policies and adds `can_manage_club_files(text)` (SECURITY DEFINER; the uuid format is checked before the cast; same university; club admin or app admin; execute only for authenticated). It adds 9 write policies (insert, update, delete × profile, club, event paths), all TO authenticated. The public reads are unchanged, giving 11 policies on storage.objects.

**Results:** all 66 red cells flipped and the 120 guards are unchanged. test:db 348/348 twice, identical. F16 S1–S5, R10 D1–D8, R8 and R2 all pass. npm test 495/495, tsc 0. No leftovers. Users can now replace and delete their own photos ("removed 1"). Foreign uploads get 403. **Regression A–F:** A–D allowed (each backed by a matching cell), E denied (dead code, by reading the policies, not tested), F unaffected. Note: files already planted at foreign paths in production are not removed by 009. Plan history v1.27. Evidence `f17-green.txt`.

**Commits (K) on PR #10:** ✕ `24c1476` (red), ✕ `58f34e5` (S2 prep; still red from the 66 F17 cells, as expected), ✓ `cc445c2` (green). **CI: `db-tests` ✓ 2m, `test` ✓ 1m.** **Production:** K ran 009 in the SQL Editor. storage.objects now has exactly 11 policies (9 insert/update/delete for club, event and profile images, plus 2 reads). **F17 fixed in production.** Evidence `evidence/45-pr10-f17-green.png`, `evidence/46-prod-009-storage-policies.png`.

**LOs:** 3.3, 3.4, 5.1, 5.3

---

## Entry 44: R7 new-event push fan-out (25 Nov), branch test/r7-push-fanout

**Refactor commit (K):** `refactor(R7): Expo push URL configurable via EXPO_PUSH_URL (default unchanged)`. The URL comes from the env, falling back to Expo, and is passed via config.jsonc `edge_runtime.secrets` (`env(EXPO_PUSH_URL)`). A plain `supabase start` still works. CI sets the variable on the start step. The function reaches the test's capture server (0.0.0.0:54390) through host.docker.internal. That was proven on macOS; Linux is proven by the first CI run. No production redeploy is needed (no behaviour change).

**Tests** (`notifyNewEvent.db.test.ts`, 18 tests, 1.9 s): the test is a fake Expo **capture server**, and a safety guard refuses to run unless the function's URL points at it. All partitions P1–P6 are in **one call**, so a wrong join shows up: exactly {P1, P2a, P2b} received, and the payload is exact. E1–E3 pass.

**Run 1: 4 failed (E4, E6, X1, X2)**, saved to `r7-run1.txt` before marking them it.failing:
- **Finding 19 (high, security):** the anon key (shipped in the app bundle) or any user's JWT can push arbitrary text to any club's subscribers in any university. X1: "Click this link" reached all 3 subscribers. Locally, even a call with no Authorization header got through. No layer stops it: verify_jwt accepts the anon JWT, there's no caller check, and the payload is trusted. A fix needs a webhook-only shared secret and re-reading the event from the DB.
- **Finding 20 (medium):** 101 messages in one Expo request (limit 100), so nobody is notified while the function reports `sent:101`.
- **Finding 21 (low–medium):** a DB error is treated as "No subscribers" (200).
- **O8:** error tickets and HTTP 500 from Expo are ignored, and invalid tokens are never removed.
The webhook is not in the repo (dashboard only).

test:db 366/366 (7 suites, 23.5 s) with 4 it.failing. npm test 495, tsc 0. R7 partial (7 partial, 5 untested). Plan history v1.28.

**Commits (K):** `0c9b496` (refactor), `d6ca919` (tests). **PR #11: `db-tests` ✓ 2m, `test` ✓ 1m**, which proves the capture-server route (host.docker.internal) on the Linux runner. Merged as `cdc3024`, branch deleted. Evidence `evidence/47-pr11-r7-green.png`, `evidence/48-pr11-merged.png`.

**LOs:** 1.1, 2.1, 3.1, 3.3, 4.1, 5.3

---

## Entry 45: F19–21 RED, notify-new-event (25 Nov), branch fix/f19-21-notify-new-event

**Production fact (K, dashboard):** the "notification" webhook (INSERT on events) sends `Authorization: Bearer <service_role JWT>`, so the fix can accept exactly that key. K pasted the full key in the chat, so it is treated as exposed: **rotate it before publication** and update the webhook header (pre-publication item).

**Red:** removed it.failing from E4, E6, X1 and X2 and strengthened them. Added X3 (no header), X4 (webhook key with a made-up event id), X5 (real id but forged title and club), and E7 (second Expo chunk gets HTTP 500, using a new `failSecond` capture mode). **test:db: 8 failed / 362 passed (370).** Exactly the 8 predicted: X1, X2 and X3 pushed to subscribers with no valid caller, X4 pushed for a non-existent event, X5 pushed "Forged" to club Z, E4 and E7 sent one request of 101, and E6 returned 200 "No subscribers". The 14 guards pass. The missing-key fail-closed check can't be tested without a stack restart, so it's a code-review item. Plan history v1.29. Evidence `f19-21-red.txt` (no ids or keys).

**Commit (K):** `c21ce85`. **PR #12: `db-tests` ✕ (2m29s), `test` ✓ (1m). CI log: 8 failed, 362 passed, 370 total (47.6 s)**, identical to the local run. Evidence `evidence/49-pr12-f19-21-red.png`, `evidence/50-dbtests-f19-21-red-log.png`.

**LOs:** 3.1, 3.3, 4.1

---

## Entry 46: F19–21 GREEN (25 Nov)

**Fix (function only, no test edits):** step 0 is a caller check before anything is read: fail closed if SUPABASE_SERVICE_ROLE_KEY is missing, otherwise the bearer token must equal the service-role key (constant-time: SHA-256 both, XOR every byte), else 401. verify_jwt is no longer relied on. The event is re-read by record.id (invalid or unknown id → 200 "Event not found", no push), and only the stored title and club are used. Every query's error → 500 naming the step. Expo messages go in chunks of 100, every chunk is attempted and checked (2xx plus a matching data array), `sent` counts accepted chunks, and any failure → 502 naming the chunk. The raw-body log and the wrong "Expo chunks automatically" comment were removed.

**Results:** test:db 370/370 twice, identical. Exactly the 8 red tests flipped. X1, X2 and X3 → 401 with 0 requests. X4 → "Event not found". X5 → the stored title, sent only to K's 3 tokens. E4 → 2 requests (100 + 1). E7 → 502 "chunk 2/2", sent 100. E6 → 500 "Failed reading subscriptions". Recorded change: E5's Expo HTTP 500 → 502. Not tested: the missing-key path (code review). R7 covered (8 covered, 6 partial), O8 open. Pre-publication item: rotate the service-role key. Plan history v1.30. Evidence `f19-21-green.txt`.

**LOs:** 3.3, 3.4, 5.1, 5.3

---

## Entry 47: F19–21 production deploy and post-deploy check (25 Nov, about 02:00–02:10)

PR #12 merged (`d1923b3`; red `c21ce85` ✕, green `dd8561a` ✓; evidence 51, 52). **Deploy attempt 1** pasted the OLD file (copied before `git pull`). The 02:03 check event showed the old log lines ("raw body"), which is how the mistake was spotted. **Deploy attempt 2** went live with the new code (the Code tab shows "WHO MAY CALL IT"). **Post-deploy check:** a temporary club with no subscribers got a test event inserted through the SQL Editor (every real club has subscribers). **Result: the real webhook got 401 at 02:07:05.** So in production the webhook's Bearer token is not byte-identical to the function's `SUPABASE_SERVICE_ROLE_KEY` (now marked DEPRECATED in favour of SUPABASE_SECRET_KEYS / JWT signing keys), even though locally they were identical. **Consequence:** F19 is closed in production (nobody can push), but legitimate new-event notifications are blocked too. Decision: leave it blocked overnight rather than roll back to the vulnerable code. Fix: a dedicated webhook secret header (see the next entry).

**Portfolio point (LO 4.1 / 5.4):** the test environment differed from production in a way no local test could reveal (the key format and configuration). Only the planned post-deploy check caught it. Evidence: Logs screenshot (401 at 02:07) and the default-secrets list.

---

## Entry 48: F19 follow-up (webhook secret) RED, and a flaky CI test found (25 Nov), branch fix/f19-webhook-secret

**Red (K commit `cdacc85`):** the function must authorise the webhook by `x-webhook-secret` = `NOTIFY_WEBHOOK_SECRET` (config.jsonc env(); CI uses a fixed test value at job level). New tests: X6 (service-role bearer, no secret → 401), X7 (wrong secret → 401), and **X8 (right secret plus a non-service-role bearer → 200, reproducing the production 401)**. Local: exactly X6–X8 fail (3 failed / 370 passed / 373).

**CI on PR #13 showed 25 failed, not 3** (evidence 55, 56): every R7 test failed with `listen EADDRINUSE 0.0.0.0:54390`. **Diagnosis:** the capture server was started only once, and no Supabase service uses that port. 54390 is inside Linux's ephemeral client-port range (32768–60999), and earlier suites open hundreds of client connections, so one can hold 54390 as its source port and Linux refuses the wildcard listen. macOS allows it, so local runs passed. It is intermittent: earlier R7 CI runs passed. A secondary harness gap: Jest still ran the nested beforeAll after the top-level one failed, so the function was called with an undefined event ("Event not found").
**Fix (harness and CI only, separate commit):** port 31390 (below every ephemeral range). A load-time preflight (container env, secret, port free) fails as one clear `R7 preflight` test and skips the rest. A `ready` flag blocks function calls after a broken setup. Locally: still exactly X6–X8. A port-taken demo gives 1 failure, 25 skipped and 0 function calls. Recorded in test-plan.md as a **flaky test found** (environment-dependent, intermittent). **Portfolio: flakiness and test-environment differences (LO 4.1, 5.4).**

**CI after the fix (commit `f466fe6`): `db-tests` 3 failed, 370 passed, 373 total (41.1 s)**, the intended X6–X8 red. This confirms the port diagnosis. Evidence 57, 58.

---

## Entry 49: F19 webhook-secret GREEN (25 Nov)

Function only: step 0 requires `x-webhook-secret` = `NOTIFY_WEBHOOK_SECRET` (constant-time; 500 if unset; 401 if missing or wrong). Authorization is no longer read, and the service-role key is used only for the DB client. test:db 373/373 twice, identical. Exactly X6–X8 flipped. X8 (right secret, anon bearer, the production case) → 200, pushed to K's 3 tokens. Evidence `f19-secret-green.txt` (no secret, keys or ids). requirements.md has finding 19's production steps (set the secret, add the webhook header, deploy, re-run the no-subscriber check). Pre-publication: rotate NOTIFY_WEBHOOK_SECRET if it is ever exposed, and rotate the service-role key. Plan history v1.32.

**PR #13** (✕ `cdacc85` red, ✕ `f466fe6` CI port fix, ✓ `5c9bf81` green; evidence 59), merged by K. **Production:** K set `NOTIFY_WEBHOOK_SECRET` in Edge Function Secrets, added an `x-webhook-secret` header to the "notification" webhook and deployed the new code. At 02:43 it still got 401: the first secret value was copied with a trailing newline, so the two values differed. K regenerated it newline-free (`tr -d '\n'`) and set it in both places. **02:48:24: the real webhook → 200**, with only the new code's log line (no "raw body"). **F19, F20 and F21 are fixed in production, and notifications work again** (blocked about 02:07–02:48). Evidence 60. Lesson for the portfolio: secrets copied by hand need checking for invisible characters, and a post-deploy check through the real trigger path is what caught both problems.

---

## Entry 50: Stryker mutation testing, run 1 baseline (25 Nov), branch test/stryker-mutation

**Setup:** Stryker 10.1.1 with the jest runner (existing jest-expo config), coverageAnalysis perTest, `npm run test:mutation`, local only (4 min 9 s; not in CI). Scope: 11 pure-logic targets, some as line ranges inside hook or screen files (price formatting, sortUsers, permissions, payload guard, authGate, password-length checks, the local friend-request logic, calendar helpers, the Home filter, byName). Dead code excluded (Price.ts, eventCategoryDisplayString, appLanguageFromTag, getGroupedEvents → code-review notes).

**Run 1: 382 mutants: 277 killed, 9 timeout, 76 survived, 20 no coverage. Score 74.87%** (target ≥ 70%). Per file: authGate, sortUsers and reset-password 100%; guard 97%; Event.ts 84.6%; change-password and sign-in 83%; userRepositoryLocal 76.6%; Home filter 70.8%; **calendar 40%**; byName 0 (no coverage).

**What coverage missed:** the password `<` → `<=` boundary survives in change-password and sign-in (no 6-character test). Event.ts: `price_type === 'free'` → false and `'free'` → `""` survive, because every free-event test also has a null amount, so the missing R1 partition is "free with an amount" (corrected; "Free" itself is asserted). In sameDay, removing year, month or day survives. Home: the category toUpperCase and the enrolled-first order survive. byName is never called. getMutualFriendsCount has no coverage. The unreachable declined→pending branch ties back to F6.

**Tool limitation:** UserPermissions.ts gives 0 mutants, because Stryker skips everything inside `as const` (type-only).

**Candidate finding 22:** two price formatters disagree. The card (formatEventPrice) and the details screen's own copy differ on 8 of 36 inputs (paid or donation with a null or 0 amount: card "Free" / "CHF 0.00" vs details "Paid" / "Donation"). Found while scoping mutation testing.

**LOs:** 4.1, 4.2, 4.3 (adequacy beyond coverage), 5.1

---

## Entry 51: Stryker run 2, survivors killed (25 Nov)

**Score 74.87% → 95.03%.** Calendar 40 → 98.3, Home filter 70.8 → 100, userRepositoryLocal 76.6 → 92.0, Event.ts 84.6 → 100, change-password and sign-in 83.3 → 100. Survivor classes: (a) 77 real gaps → killed; (b) 10 equivalent (the payload guard's typeof is redundant given `includes` on a string array; the unreachable calendar catch; fake-repository shortcuts); (b/c) 8 unreachable because of F6; (c) 1 (byName: a defensive re-sort that both repositories already make redundant). The 19 run 2 survivors are all explained in `mutation-analysis.md`. No new test failed on the current code, so the only finding is **22** (price formatter mismatch, low, functional, recorded).

**New tests (each names its requirement):** R4 calendar, including a **fast-check property over 200 months** (Monday start, whole weeks, every day once), boundary months (leap Feb, Monday- or Sunday-start months), enrolled-first and year-boundary navigation. R3 case-insensitive category search and "For You" ordering, no duplicates, plus search. R2 friend lists, mutual count and no accept or decline after acceptance. R11 5- and 6-character passwords. R1 free with an amount → "Free".

**Test-quality lesson:** Jest's `toEqual([])` ignores undefined items, so the first "deleted friend not listed" test was vacuous. Switched to `toHaveLength` / `toStrictEqual` before run 2 (a good LO 4/5 point: a test that cannot fail).

npm test 530/530, tsc 0, the new tests stable over 3 runs. Coverage thresholds ratcheted to 56/53/47/48. Plan history v1.34. Evidence `stryker-run2.txt`.

**LOs:** 2.1, 3.1, 4.1, 4.2, 4.3, 5.1

---

### 52. PR #14 merged: Stryker mutation testing (25 Nov 2026)
- PR #14 (test/stryker-mutation, 2 commits a978367 + a91f6a4) green on both CI jobs (db-tests 2m, test 1m), merged as a9811dc. Evidence: evidence/61-pr14-green.png.
- Scoping R6 + R15 before prompting. Quick Node probes of buildISO: "2026-02-30"/"10:00" rolls over to 2 Mar (not rejected), "24:00" accepted as next-day midnight, and with TZ=Europe/Zurich the edit form loads an event at local 00:30 on 10 Feb as date 2026-02-09 (isoDate uses UTC, isoTime uses local time), so saving unchanged moves it a day early. jest.globalSetup.js pins TZ=UTC, which hides this. 600 ms debounce allows about 1.5 req/s, so the R15 justification ("keeps it within 1 req/s") looks false. These are hypotheses for the red tests, not findings yet.
- Prompt saved: prompts/r6-r15-event-form.md.

### 53. R6 + R15 RED step (25 Nov 2026)
- Branch test/r6-r15-event-form. 3 new test files (validation, editRoundTrip under Europe/Zurich via a custom Jest environment with a guard test, nominatimRate with fake timers + strict fetch spy) plus test-utils/strictFetch.ts. First run 53 tests: 36 pass, 17 fail (evidence r6-r15-red.txt). 5 characterisation tests then marked it.failing (findings 30-34); 12 requirement tests stay red. Full suite 583: 571 pass, all 530 previous still pass. tsc clean. Verified git status on device: only tests, test-utils and docs; no app/src change.
- Findings 23-34: 23 impossible dates roll over (medium); 24 "24:00" = next-day midnight; 25 edit round-trip moves events a day early in Europe/Zurich (high; fast-check seed 20261125 shrank to 1 Jan 2026 00:00 local); 26 whitespace query sent; 27 600 ms debounce gives up to 2 req per 1000 ms window (17 requests in 10 s), so R15's own justification is false; 28 stale responses overwrite; 29 no timer cleanup on unmount; 30 end before start saved; 31 end date without time dropped; 32 price NaN; 33 negative price; 34 "1,50" saved as 1.
- Lesson: jest.globalSetup pins TZ=UTC, which hid finding 25; process.env in a Jest test is a copy, so the TZ switch had to live in a test environment. Hermes behaviour for 23/24 unverified (V8 only).
- Stryker deferred to GREEN (it refuses to run with failing tests). Decision: fix 30-34 in GREEN too (same submit() function, small). Prompt: prompts/r6-r15-green.md.

### 54. PR #15 red in CI (25 Nov 2026)
- PR #15 (commit 3c70dea): test job red as expected, 12 failed / 571 passed / 583 total, the same as locally. db-tests green. The CI log shows the round-trip counterexample running under Europe/Zurich on the GitHub runner: saved start 2025-12-30T23:00Z instead of 2025-12-31T23:00Z (a day early), so the custom test environment works in CI too. Evidence 62-pr15-red.png, 63-pr15-red-ci-log.png.

### 55. GREEN: test conflict between findings 27 and 28 (25 Nov 2026)
- Claude Code stopped during GREEN: the stale-response test (nominatimRate.test.ts:164-168) sent its second request 600 ms after the first (advance(600)), which the new 1000 ms minimum gap (finding 27 fix) forbids. Options: edit the timing, apply the gap only after completion (weakens the rate bound when Nominatim is slow), or leave 27 open.
- Decision: one documented test edit, advance(600) to advance(1000), with a comment pointing to finding 27. Reason: the 600 ms was incidental, the cadence of the old buggy code, not part of the stale-response requirement. To show the edited test still catches the bug, it is run once with the request-counter guard removed (must fail), then the guard is restored.
- Lesson: a red test can over-specify incidental timing, and fixing one finding can conflict with another finding's test. Record such edits rather than silently loosening tests.

### 56. GREEN plan reviewed (25 Nov 2026)
- Plan: pure module eventFormDates.ts (regex + component check for dates, local formatters, parseAmount with decimal comma), unchanged-fields rule in edit mode (resolves the 25 Oct DST fold, which a HH:MM form cannot express: 199/200 fast-check instants round-trip without it), 1000 ms min gap by rescheduling the debounce, request-id stale guard, unmount cleanup, priceError shown on AddEditEventScreen. Test edits: 5 it.failing flips plus the approved stale-test timing edit.
- Gap caught in review: the unchanged-fields rule makes the round-trip property pass even if the UTC isoDate bug (finding 25) came back, because an unchanged save never reads the form fields. Added: tests on what the form displays, a helper-level round-trip property (fold excluded, O9), an edit-then-save case, and a mutation proof (reintroduce toISOString, tests must fail).
- Lesson: a fix can make an existing oracle vacuous for the defect it was written for. Re-check what each test still observes after the fix.

### 57. GREEN: round-trip property timeout (25 Nov 2026)
- With the fix in, the fast-check round-trip property passes all 200 runs but takes 10.7 s (each run renders the hook and waits about 50 ms in waitFor), over Jest's 5 s default. Hidden in RED because the property failed on an early run. Decision: a 30000 ms timeout argument on that single it(), with no assertion change, reported as a test edit. Rejected: a global testTimeout (would let a hung test anywhere wait 30 s) and lowering numRuns (weakens the specified property).

### 58. R6 + R15 GREEN (25 Nov 2026)
- Findings 23-34 fixed in app code: new pure module src/ui/hooks/eventFormDates.ts (regex + component check, local formatters, parseAmount with decimal comma), and the hook (unchanged-fields rule, 1000 ms min gap, request-id stale guard, unmount cleanup, end/price validation). priceError is shown on AddEditEventScreen. Ships with the next app build; nothing to deploy to Supabase.
- Verified the diff on the device: the only removed lines in the red test files are the 5 it.failing flips with their DIVERGES comments, the stale test's advance(600), and the round-trip closing line (now }, 30_000)). Everything else is additions in new describe blocks. Thresholds 56/53/47/48 to 61/59/51/50.
- Results: 605/605 pass (583 + 3 for finding 25 + 19 Stryker gap tests); round-trip file stable over 3 runs. Rate: 9 requests in 10 s, max 1 per 1000 ms window, min gap 1300 ms (RED: 17, 2, 650 ms). Coverage: hook 78.31% to 86.04% lines; global 60.15 to 61.53% lines.
- Mutation proofs: removing the request-id guard makes the edited stale test fail; reverting formatLocalDate to UTC makes the 3 new finding-25 tests fail. Both restored, with identical file hashes.
- Stryker run 3: 591 mutants, 94.59% overall; eventFormDates 93.06%, hook ranges 94.16%. 49 first-pass survivors: 36 real gaps (tests added, now killed), 12 equivalent, 1 open spec question (paid with an empty amount saved with no price, same question as F22). The Zurich environment needed Stryker's mixinJestEnvironment ("Missing coverage results"); it is inert outside Stryker.
- R6 and R15 are Covered (Covered 10, Partial 6). New O9: the DST gap and fold.

### 59. PR #15 green; R14 + R4 scoped (25 Nov 2026)
- PR #15 (3c70dea red, 14b591e green): both checks pass. Evidence 64-pr15-green.png.
- Scoping R14: getGroupedEvents (the cited source, useCalendarGridViewModel.ts:110) has no caller in app/ or src/, so it is dead code. The real per-render calendar path is calculateCalendarDays + getEventsForDate(selected) + hasEnrolledEventsOnDate for every grid cell (calendar.tsx:32, 36, 115), which is 35-42 full scans with a Date parse each. That is what R14 should measure. The Home filter lives in a useMemo (index.tsx:68-79), so it needs extracting into a pure function.
- R4 is mostly covered by run 2. What's left: BVA months, a property for getEventsForDate, and local-day behaviour under Europe/Zurich. Prompt: prompts/r14-r4-perf-calendar.md.

### 60. R14 + R4 done locally (25 Nov 2026)
- Branch test/r14-r4-perf-calendar. getGroupedEvents confirmed dead (definition and return only). The Home filter was extracted to src/ui/hooks/filterHomeEvents.ts; verified the diff on the device: the useMemo body was moved as is, HomeScreen tests untouched. Stryker on it: 100% (25 mutants, 20 killed, 5 timeouts).
- Perf (M4 Pro, Node 23.9, 20 warm-up + 200 runs): Home filter p95 0.008-0.174 ms; calendar render path (June 2026, 283 events, 35 cells) p50 8.6, p95 8.8, p99 9.2 ms. All within 16 ms. Calendar over the 4 ms phone estimate, so O10. Scaling is linear: N 250 → 2.19 ms, 500 → 4.22, 1000 → 8.59, 2000 → 17.49 (over 16 ms). Cause: each grid cell re-scans and re-parses every event.
- R4: 17/17 (BVA months Feb 2028/2027, June 2026 with no leading days, March 2026 with 6; a getEventsForDate property with seed 20261125; Zurich local-day checks at 23:30Z and 22:30Z). No findings. R4 and R14 are Covered (Covered 12, Partial 5, Untested 2). 623/623 pass; thresholds unchanged at 61/59/51/50.
- Perf runs under its own jest.perf.config.js (a path pattern can't override testPathIgnorePatterns). A new CI step runs it. Risk noted: a GitHub runner may be 2-3x slower than an M4 Pro, so the calendar p95 there could approach or exceed 16 ms. Wait for the CI numbers before merging.

### 61. PR #16 red in CI: finding 35 (25 Nov 2026)
- PR #16 (191cbb0): the test job failed in the new "Run performance budget (R14)" step. Calendar render path p95 18.81 ms at N = 1000 on the GitHub ubuntu runner, against the 16 ms budget (locally on the M4 Pro: 8.80 ms). The Home filter passed; scaling took 14.5 s on the runner. db-tests green. Evidence 65-pr16-red.png, 66-pr16-perf-ci-log.png.
- This is a real failing performance test, not flakiness: about 2.1x slower hardware. Same direction as O10's phone estimate. It becomes finding 35 (medium), and 191cbb0 is treated as the RED commit. No change to the budget, data or runs.
- GREEN plan: index the events once per data change (useMemo: Map local-day → events, Set of enrolled ids, Set of enrolled days), so each grid cell is a lookup instead of a full scan. Differential property test against a copy of the old implementation as the oracle. Prompt: prompts/r14-green-calendar-index.md.
- Lesson: one machine's numbers are not a performance result. The budget passed on a fast laptop and failed on CI hardware.

### 62. R14 GREEN plan reviewed (25 Nov 2026)
- Plan: pure module calendarDayIndex.ts (parseEventDate, dayKey, buildDayIndex), with the index in useMemo in the hook; a differential property test (seed 20261125) against a verbatim copy of the old logic as the oracle, including null (epoch) and unparseable dates, repeated ids and enrolled ids that aren't events.
- Added in review: (1) a committed perf test for the "first render after a data change" (index build + render path), asserted at p95 ≤ 16 ms, because moving work into useMemo takes it out of the timed loop, and without it the speed-up could be an artefact of what is timed; (2) run the differential property under Europe/Zurich too.

### 63. R14 GREEN: finding 35 fixed (25 Nov 2026)
- calendarDayIndex.ts (parseEventDate, dayKey, buildDayIndex) and the index in useMemo in the hook. Verified on the device: no existing test or test helper changed (empty git diff on __tests__ and test-utils); jest.perf.config.js only gained an alphabetical sequencer (the first-render file appends to the evidence after the main perf file).
- 629/629 pass. The differential property (old implementation as the oracle, seed 20261125) runs in UTC and in Europe/Zurich. Sanity check: switching dayKey to UTC made the Zurich run fail; restored with an identical hash.
- Local p95: calendar render path 8.804 to 0.013 ms (about 680x); first render after a data change (index rebuild included) 0.393 ms, about 22x faster than the old per-render cost. Scaling is now flat (0.013-0.016 ms from N 250 to 2000). All scenarios are within the 4 ms phone estimate. The CI after numbers come from PR #16's rerun.
- Stryker run 4 (calendar scope, 58 mutants): 98.28%, 0 survivors; 1 no-coverage mutant is the unreachable catch in parseEventDate (equivalent, as in run 2).
- Note: R14_WRITE_EVIDENCE=1 regenerates r14-perf.txt and drops the hand-added before/after section, so don't rerun it with that flag.

### 64. PR #16 green on CI: finding 35 confirmed fixed (25 Nov 2026)
- PR #16 (191cbb0 red, 6bed178 green): both checks pass (db-tests 373/373). CI runner: AMD EPYC 7763, 2 cores, Node 22.23.5.
- CI after: calendar render path p95 0.052 ms (before 18.81 ms FAIL, about 360x faster); first render including the index rebuild 1.044 ms; Home filter max p95 0.555 ms. Everything is within 16 ms and within the 4 ms phone estimate. Scaling is flat (values under 0.05 ms are timer noise).
- Evidence 67-69 (screenshots) and evidence/r14-perf-ci-after.txt (the CI table and the before/after across both machines). The repo's r14-perf.txt still has the placeholder for the CI after numbers; fill it in the docs tidy-up PR.

### 65. R16-R18 audit (27 Nov 2026)
- Branch test/r16-r18-i18n-theme-a11y. TypeScript-AST scans for hard-coded strings and colour literals, WCAG contrast over 15 pairs × 2 themes, theme persistence and "system" tests, and a render-based a11y audit over 14 screens. All 629 earlier tests pass; 19 audit checks fail. Evidence r16-r18-red.txt.
- Findings: 36 hard-coded text, 194 strings in 41 files (medium); 37 fr/de/it/es/ja are untranslated copies of English, 139/139 identical (medium); 38 76 colour literals in 20 files (low-medium); 39 "System" theme can't be chosen in Settings (low-medium); 40 green price text 2.57:1 on the light card (low-medium); 41 text-field borders 1.58:1 light / 1.74:1 dark, need 3:1 (low); 42 17 controls with no accessible name, icon-only buttons and switches (high); 43 95 of 109 controls with no role (medium).
- Test bug in run 1: jest.isolateModules gave the store its own copy of the AsyncStorage mock, so the persistence tests read a different store than the one written to. Fixed in the test; not an app finding. Dead code: changeLanguage and appLanguageFromTag (no in-app language picker).
- Decision (weekly usage limit at 99% until Sat 19:00, deadline Tue 12:00): no GREEN for 36-43. They are documented with severity and effort estimates. The 19 checks become it.failing with finding numbers so CI on main stays green and the checks flag when a finding gets fixed.

### 66. PR #17 merged (27 Nov 2026)
- PR #17: bfd6132 (audit, red on CI: 19 failed / 676 passed / 695, evidence 70-71), then db1ae90 marked the 19 checks it.failing with finding numbers (green). Merged as 1cce956, and the branch was deleted. Evidence 72-pr17-merged.png.
- Requirements now: 12 Covered, 7 Partial (R3, R9, R12, R13, R16, R17, R18), 0 Untested. Findings 1-43.
- Remaining: after Claude's weekly reset (Sat 19:00), one small PR to close R3/R9/R12/R13 and tidy CI/docs (fill the CI after-numbers in r14-perf.txt, findings marked "fixed in production"). Manual work for K: light/dark screenshots, VoiceOver pass, Q1 phone check, key rotation, cropping screenshots, repo access for markers. Then the self-evaluation and portfolio.

### 67. Close R3/R9/R12/R13: RED (27 Nov 2026)
- Branch test/close-r3-r9-r12-r13. R3 15/15 pass, now Covered (EP table, For You ordering rules, fast-check seed 20261127). R12 docs only, plus the Q1 manual procedure.
- R9: real sign-up through Auth (Path A) 6/6 pass, because GoTrue lower-cases emails and refuses a trailing space. A direct insert hitting the trigger alone (Path B) is red for EPFL.CH, Epfl.Ch and 'epfl.ch ': finding 1 is confirmed in the real trigger but latent (not reachable through the product). Lesson: a defect in a component is not necessarily a defect users can reach; test both the unit and the real path.
- R13: 5 pass, 2 red. Finding 44 (low-medium): a calendar load rejection is unhandled, so the calendar stays empty with no message. Finding 45 (low): Nominatim has no timeout, so the spinner stays on after 15 s.
- Harness correction: the unhandledRejection listener never fired, because Jest fails the test first; it was removed. npm test 715/717; test:db 382/385. Docs tidy: CI after-numbers in r14-perf.txt, "fixed in production" wording, counts Covered 14 / Partial 5, v1.40.
- Plan: GREEN fixes 44 and 45; Path B marked it.failing (finding 1, low, latent), with no production change.

### 68. Close R3/R9/R12/R13: GREEN (27 Nov 2026)
- PR #18 red (0467146): test and db-tests both failed, as expected. Evidence 73-pr18-red.png.
- GREEN: 44 fixed (calendar loadData try/catch + loadError, Home's error banner reused); 45 fixed (10 s AbortController timeout, raced against abort because the mock ignores the signal; timer and listener cleared in finally). Finding 1: only the 3 Path B rows are it.failing.each with the latent comment; the one-line lower(trim()) migration is deliberately not applied, because it's unreachable through sign-up. Verified the test diff on the device: only the Path B split; the R13/R15 tests are untouched.
- npm test 717/717, test:db 385/385, tsc clean. Counts: Covered 15, Partial 4 (R9, R16, R17, R18). test-plan v1.41.
- Implementation complete after this merge. Left: manual checks (screenshots light/dark, VoiceOver, Q1), pre-publication (key rotation, repo access, cropping screenshots), code review notes, self-evaluation, portfolio.

### 69. PR #18 merged: implementation complete (27 Nov 2026)
- PR #18: 0467146 (red on both jobs), then 412cb05 (green), merged as 4eb9f1d. Evidence 74-pr18-merged.png.
- Final state: 18 PRs, 45 findings, 15 requirements Covered, 4 Partial (R9 finding 1 latent; R16-R18 findings 36-43 documented with it.failing).

### 70. Manual app evidence, iOS Simulator (29 Nov 2026)
- Expo Go on the phone is SDK 58 and the project is SDK 56, so the app ran in the iOS Simulator (iPhone 16e) against production Supabase, with demo data added via sql/demo-seed.sql (4 Edinburgh societies, 12 upcoming events, no subscribers so no pushes; remove with demo-cleanup.sql). The test account was moved from epfl.ch to ed.ac.uk in public.users and auth.users.
- 20 screenshots in appScreenshots/ (renamed 01-20 by content). Results:
  - Finding 22 seen in the real app: Dumpling Cook-off (donation, no amount) shows "Free" on the Home card (07) but "Donation" on the details page (05).
  - Finding 25 fix confirmed: Hackathon Kick-off shows Fri 29 Jan 00:30 (08), and the calendar lists it on 29 Jan (09, 16).
  - R3: For You lists enrolled events first (03, 19); search works (04).
  - Finding 39 seen: Settings has only a Dark Mode switch, no System option (10, 14).
  - Finding 36 seen: the sign-in placeholder "you@epfl.ch" is hardcoded and wrong for an Edinburgh user (20).
  - Dark mode (14-19) looks largely consistent; the visible problem is the light-blue Enrolled/Others chips on the dark calendar (16). The 76 colour literals from finding 38 have far less visible impact than the count suggests: static analysis overestimates the severity, and inspection is needed to rank it.
- Not done: the Accessibility Inspector check (finding 42) and Q1 (needs a dev build with push).
- Also observed by K during this run: Home lists events that have already ended, as well as upcoming ones. No requirement says whether past events should appear, so it is a gap in the requirements, not a numbered finding. It is recorded in lo4-limitations-statistics.md §4.1.

### 71. Findings 46 and 47 from the code review: TDD red → green (29 Nov 2026)
- **Origin:** the code review (`code-review.md`) found two RLS holes and confirmed both with rolled-back SQL probes on the local stack:
  - **CR-01:** a student can set their own `role` to `app_admin`, or move to another university.
  - **CR-02:** a requester can accept their own friend request.
- **Registered** as findings 46 (high) and 47 (medium). Branch `fix/cr01-cr02-rls`, PR #19.
- **Two more holes in the finding 47 class were found while planning the fix:**
  - (a) a request could be inserted already `accepted`;
  - (b) an update could swap the parties and accept in one statement.
- **Red:** tests only, in two new DB files.
  - `__tests__/db/usersSelfUpdate.db.test.ts` covers U1–U9: the allowed profile fields, role, university, email, id, another user's row, the app's real `updateUser` with the full row, and the service role.
  - `__tests__/db/friendRequestPolicies.db.test.ts` covers F1–F8: self-accept, insert as accepted, party swap, plus every legal write path the app uses.
  - **`npm run test:db`: 6 failed / 400 passed / 406.** Exactly U3, U4, U5 and F1, F2, F3 failed, as predicted, and the 385 existing tests passed.
  - U6 (id change) already passed, because the old policy's implicit `WITH CHECK` (`id = auth.uid()`) rejects a new id.
  - Evidence: `evidence/cr01-cr02-red.txt`.
- **Green:** `supabase/migrations/010_fix_users_update_and_friend_accept.sql`, with no test edited.
  - **`users`:** the policy gets `WITH CHECK (id = auth.uid())`, and a BEFORE UPDATE trigger rejects changes to `id`, `role`, `university_id` and `email` by `authenticated`/`anon` callers (42501).
    - **Why not a column REVOKE:** the app sends the full row on a profile save, so unchanged values must pass (U8).
    - The service role and `postgres` are not affected (U9). The SQL Editor step in entry 70, which moved the test account to ed.ac.uk, still works.
  - **`friend_requests`:**
    - the insert requires `status = 'pending'`;
    - the update `WITH CHECK` lets only the addressee leave a row `accepted`;
    - a trigger makes `requester_id` and `addressee_id` immutable for API users.
  - **Results:** `test:db` 406/406 and `npm test` 717/717. The R2 state-table suite (26) and `DIVERGES` (finding 7) are unchanged.
  - **Idempotency:** applying the file a second time with psql runs cleanly, so it is safe to paste into the SQL Editor.
  - **Probes:** both code-review probes, re-run, are now rejected (42501), with no rows left.
  - Evidence: `evidence/cr01-cr02-green.txt`.
- **Commands** (local stack only):
  - `npm run test:db`, with `NOTIFY_WEBHOOK_SECRET` exported;
  - `supabase migration up --local`;
  - `docker exec -i supabase_db_onCampus psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/migrations/010_fix_users_update_and_friend_accept.sql`;
  - `npm test`.
- **Done (K, 29 Nov):**
  - ~~Paste `010` into the production SQL Editor.~~ Done.
  - ~~Check that no unexpected admins exist (`select role, count(*) from public.users group by role`, plus the `app_admin` and `association_admin` rows).~~ Done: no `app_admin` users.
  - ~~Set the code-review status to "fixed in production".~~ Done (`code-review.md`, and `requirements.md` findings 46/47).
  - See the Production bullet below (screenshots 78–80).
- **Production (29 Nov):** K applied migration 010 to production through the SQL Editor and verified it: the new policies, the 2 triggers (`users_protect_identity_columns`, `friend_requests_protect_parties`), and no `app_admin` users (screenshots 78–80 in `evidence/screenshots/ci-and-prod/`).
- **Portfolio point (LO5.1 → LO3/4):** the review found what 1100 tests had missed. The R8 table never covered the `users` table, and the R2 table drove only the app's own, well-behaved calls. The review issue became a red test, then a fix.

### 72. Finding 48, past events on Home: TDD red → green (30 Nov 2026)
- **Origin:** the past-events observation from the manual simulator run (entry 70). Entry 70 called it a requirements gap and "not a numbered finding"; it is now **finding 48** (a defect against R3, fixed in code). Branch `fix/f48-past-events`, PR #21.
- **Intended behaviour:** Home ("All" and "For You") shows only events that have not ended. The end is `end_date`, or `start_date` when `end_date` is null. A running event is shown; end = now is shown (only end < now is hidden); unparseable dates are shown. The Calendar is not changed.
- **Red** (commit `c82cac8`, tests only):
  - 20 new tests in `__tests__/hooks/filterHomeEvents.test.ts`: EP over the end time {past, future, = now} × end source {`end_date`, `start_date`}, the boundary, an unparseable class, each under All and For You, plus a 4-case mixed list (query and For You ordering unchanged).
  - **Clock:** "now" is pinned with a Date-only fake clock, `test-utils/pinnedDate.ts` (timers and `performance` stay real). An injected `now` argument was not used in red: `tsconfig` includes `__tests__` and CI runs `tsc` first, so a 6th argument would have failed on a type error, not on behaviour.
  - **Pins in existing suites, no assertion changed:** `HomeScreen.test.tsx` and `homeLoadFailure.test.tsx` (2025-11-01, before the local seed events), the Home row of `screensAudit.test.tsx`, and the Home-filter block of `r14Budget.perf.test.ts` (2026-01-01). Without them the fix would have broken those suites, because today (30 Nov) is after every seed and fixture date.
  - **Dry run before committing red:** the intended fix was applied temporarily; `npm test` 737/737 and `test:perf` 7/7 passed; the file was restored byte-identical. It caught one problem: the R3 ordering test computes its result while the `describe` block is collected, before `beforeAll`, so `filterHomeEvents.test.ts` pins at module load.
  - **`npm test`: 8 failed / 729 passed / 737.** Exactly the 8 "hidden" cases failed; the 12 "shown" guard cases passed already. `tsc` clean. Evidence: `evidence/f48-red.txt`.
  - **CI on PR #21 (reported by K):** the first run had a one-off `db-tests` failure (33 of 406), unrelated to this change (no DB or migration file is touched). The re-run passed `db-tests` 406/406, and `test` failed only on the 8 F48 cases.
- **Green:** only `src/ui/hooks/filterHomeEvents.ts`, with no test edited.
  - A last parameter `now: Date = new Date()`; an event is kept if its end (parsed with `parseEventDate` from `calendarDayIndex.ts`) is not before `now`, or can't be parsed. `app/(tabs)/index.tsx` is unchanged (it uses the default).
  - **Results:** `npm test` 737/737, `tsc` clean, `npm run test:perf` 7/7. R14 Home filter p95 went from 0.009–0.186 ms to 0.247–0.415 ms locally (one date parse per event), still under 3% of the 16 ms budget. Evidence: `evidence/f48-green.txt`.
- **Side effect:** in local-data mode all three seed events are in the past, so Home is empty there (still on the Calendar; Supabase mode unaffected).
- **Docs:** finding 48 and the R3 row and details in `requirements.md`; findings 46/47 there now say "fixed in production 29 Nov (screenshots 78–80)"; totals in `README.md`, `lo3-techniques-results.md` and `lo4-limitations-statistics.md`.
- **Portfolio point (LO4):** a gap that no requirement covered was found by manual exploratory testing, then turned into a requirement, a red test and a fix.

## Next up

- [x] CI pipeline (entry 5)
- [x] First green CI run (CI #1)
- [x] Deliberately failing run on a PR, then the fix (entry 6)
- [x] Evidence in the repo and ci.md filled in (entry 7)
- [ ] Fix the act(...) warnings (47 in the CI log)
- [ ] Make the repo public, or give the auditor access, before submission
- [x] Bump GitHub actions to v7 (entry 7). Confirm the warning is gone on the next run.
- [x] Test for isUniEventsNotificationData (entry 7)
- [x] Requirements doc (entry 8)
- [x] Test plan v1 (entry 9)
- [ ] Follow the test-plan schedule (section 2 of test-plan.md). Update its Status column and plan history as we go.
- [x] K: install Docker Desktop and the Supabase CLI before Thu 26 (entry 23)
- [ ] Instrumentation write-up and one new hook (LO2.3, 2.4)
- [ ] New techniques: boundary and partition tests, fast-check property tests, Stryker mutation testing, a performance test, RLS tests if time (LO3)
- [ ] Code review against a checklist (LO5.1)
- [ ] Limitations: targets vs actuals (LO4)
- [ ] Portfolio (3 pages) and self-evaluation
