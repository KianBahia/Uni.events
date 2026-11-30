# LO3: Techniques, adequacy criteria and results

This document covers the testing techniques applied, the criteria used to decide whether the testing was adequate, the results, and an evaluation of what those results mean.

**Why this evidence:** the final numbers come from one clean re-run on 29 Nov ([evidence/final/](evidence/final/test-counts.txt)), plus the PR #19 run that came after it ([evidence/cr01-cr02-green.txt](evidence/cr01-cr02-green.txt)). So every figure here can be reproduced.

**How the evaluation is weighted:** it relies on the findings each technique produced more than on coverage. Coverage says what ran; the findings say what testing actually caught.

## 3.1 Range of techniques

16 techniques were used. Each was chosen for a specific attribute (see [LO1 §1.3](lo1-requirements.md#13-identifying-test-approaches-for-chosen-attributes)). The full catalogue, with definitions, reasons, files, counts and findings, is in [test-techniques.md](test-techniques.md); the summary is below.

| Technique | Main test files (tests) | Findings it produced |
|---|---|---|
| Equivalence partitioning / boundary values | `hooks/useAddEditEventViewModel.validation.test.ts` (46), `model/notificationPayloadGuard.test.ts` (23), `screens/RootLayoutNotificationTap.test.tsx` (19), `hooks/filterHomeEvents.test.ts` (35) | 9, 10, 23, 24, 26, 30–34; the regression tests for 48 |
| Decision tables | `db/rlsPolicies.db.test.ts` (118), `db/storagePolicies.db.test.ts` (187) | 11, 12, 13, 17 |
| State-transition testing | `model/friendRequestStateMachine.test.ts` (26), `db/friendRequestStateMachine.supabase.test.ts` (26) | 6, 7, 8 |
| Property-based testing (fast-check, fixed seeds, 200 runs) | 5 files, for example `hooks/useCalendarGridViewModel.property.test.ts` (seed 20261125) | 1, 25 |
| Differential testing | `hooks/useCalendarGridViewModel.differential*.test.ts` (6) | none (it proved the finding 35 fix changes no behaviour) |
| Mutation testing (Stryker) | the `stryker.config.json` scope | 22; corroborated 6 |
| Fault injection and fakes | `robustness/*` (13), `db/notifyNewEvent.db.test.ts` (25), the `strictFetch` users (82) | 2, 19, 20, 21, 44, 45 |
| Fake timers | `hooks/useAddEditEventViewModel.nominatimRate.test.ts` (17) | 27, 28, 29, 45 |
| Performance with percentiles | `perf/r14Budget.perf.test.ts` (6), `perf/r14FirstRender.perf.test.ts` (1) | 35 |
| Static analysis by TypeScript AST | `i18n/localeCompleteness.test.ts` (9), `theme/hardcodedColours.test.ts` (1) | 36, 37, 38 |
| Contrast and a11y audit | `theme/contrast.test.ts` (30), `a11y/screensAudit.test.tsx` (14) | 39–43 |
| DB/RLS tests (local Supabase) | 10 files, **406 tests** | 1, 7, 11–17, 19–21, 46, 47 |
| TDD red → green | R19 (PR #2) plus 14 fix PRs (#3–#7, #9, #10, #12, #13, #15, #16, #18, #19, #21) | (the fix process for most of the above) |
| `it.failing` for known defects | 31 tests in 7 files | (keeps 1, 7, 36, 38–43 visible) |
| Time-zone-controlled environment | 3 Europe/Zurich files (17) | 25 (pinned) |
| Manual simulator testing | [screenshots app/01–20](evidence/screenshots/app/01-home-all-events-light.png) | found 48; confirmed 22, 25 (fix), 36, 39 |

**On top of these, the code review** (LO5) used 5 static tools and a checklist, and found findings 46 and 47.

**Evidence:**
- [test-techniques.md](test-techniques.md);
- test counts per file in [evidence/final/test-counts.txt](evidence/final/test-counts.txt), captured before PR #19 (385 DB; the two new PR #19 files add 21).

## 3.2 Evaluation criteria for the adequacy of the testing

Line coverage alone was deliberately *not* used as the adequacy criterion: a line can run without any check on its result. Each requirement got a criterion that fits its technique ([test-plan.md §2](test-plan.md#2-plan), the "Adequacy criterion" column).

| Criterion | Applies to | Meaning |
|---|---|---|
| **Partition completeness:** every equivalence class and both sides of each boundary are tested | R1, R3, R6, R9, R11, R12, R15, R19 | No class is untested |
| **Transition completeness:** all 25 (state, event) cells are executed, against the fake and against Supabase | R2 | Every legal and illegal action is checked |
| **Decision-table completeness:** all 96 R8 cells plus the supplementary blocks; with PR #19, `users` U1–U9 and `friend_requests` F1–F8 | R8 | Every role × table × operation × university combination is checked |
| **Property holds for 200 generated cases at a fixed seed** | R3, R4, R6, R9 | A counterexample is reproducible |
| **Mutation score ≥ 70%** on the mutation scope ([test-plan.md §4](test-plan.md#4-targets)) | the logic in R1, R2, R3, R4, R6, R11, R12, R14, R15, R19 | The tests would notice a wrong line |
| **p95 ≤ 16 ms over 200 runs**, on two machines | R14 | One 60 fps frame, at the tail |
| **Rate ≤ 1 request in any 1000 ms window** | R15 | Measured with fake timers |
| **Countable audit oracle at 0:** hard-coded strings, colour literals, contrast failures, unlabelled controls | R16–R18 | A measurable form of a qualitative requirement |
| **Coverage threshold as a floor:** 61 / 59 / 51 / 50 (lines / statements / branches / functions), enforced in CI and ratcheted upwards | everything | It stops coverage from going down; it doesn't prove adequacy |
| **Known defects stay executable:** a documented, unfixed defect is an `it.failing` test with its finding number | R2 (finding 7), R9 (finding 1), R16–R18 | A fix turns it red, so it can't be forgotten |

**Evidence:**
- [test-plan.md §2](test-plan.md#2-plan) and [§4](test-plan.md#4-targets);
- [package.json](../../package.json) (`coverageThreshold`);
- [mutation-analysis.md](mutation-analysis.md).

## 3.3 Results of testing

### Test totals

| Suite | Files | Tests | Result | `it.failing` | Source |
|---|---|---|---|---|---|
| Unit and integration (`npm test`) | 58 | 737 | 737 pass | 19 | [evidence/f48-green.txt](evidence/f48-green.txt) (30 Nov, after finding 48: +20 tests); [evidence/final/test-counts.txt](evidence/final/test-counts.txt) shows 717 (29 Nov, before) |
| Performance (`npm run test:perf`) | 2 | 7 | 7 pass | 0 | [evidence/final/perf.txt](evidence/final/perf.txt) |
| DB, local Supabase (`npm run test:db`) | 10 | 406 | 406 pass | 12 | [evidence/cr01-cr02-green.txt](evidence/cr01-cr02-green.txt) (after PR #19; evidence/final shows 385 in 8 files, from before PR #19) |
| **Total** | **70** | **1150** | **all pass** | **31** | |

**About `it.failing`:** a passing `it.failing` test means its known defect is still there. Jest counts it as passed. The 31 are listed per file in [test-counts.txt](evidence/final/test-counts.txt). RLS case X2 (finding 13) is checked with an inverted assertion instead.

### Coverage

The figures are from 29 Nov, [evidence/final/coverage-summary.txt](evidence/final/coverage-summary.txt), over `src/` and `app/`.

| Lines | Statements | Branches | Functions |
|---|---|---|---|
| 62.57% (1234/1972) | 60.4% (1411/2336) | 52.6% (747/1420) | 51.72% (345/667) |

### Mutation score

The figures are from [evidence/final/mutation-summary.txt](evidence/final/mutation-summary.txt) and [mutation-analysis.md](mutation-analysis.md).

| Run | Scope | Score | killed / timeout / survived / no coverage |
|---|---|---|---|
| 1 | whole scope (382 mutants) | 74.87% | 277 / 9 / 76 / 20 |
| 2 | whole scope, after the gap tests | 95.03% | 352 / 11 / 16 / 3 |
| 3 | whole scope plus R6/R15 code (591 mutants), **the latest whole-scope run** | **94.59%** | 547 / 12 / 29 / 3 |
| 4 | the calendar day index only (58 mutants); predates PR #18 | 98.28% | 51 / 6 / 0 / 1 |

### Performance

R14, 1000 events, 29 Nov, Apple M4 Pro ([evidence/final/perf.txt](evidence/final/perf.txt)):
- **Home filter p95:** 0.009–0.186 ms across all 4 filter/query modes.
- **Calendar render path p95:** 0.012 ms.
- **First render after a data change p95:** 0.429 ms.
- **Budget:** all are within 16 ms. The CI before/after comparison is in LO4 §4.3.

### Findings

There are 48 findings ([requirements.md §6](requirements.md#6-findings-during-analysis)). By status:

| Status | Findings | Count |
|---|---|---|
| Fixed in production (database or edge function) | 11, 12, 14, 15, 16, 17, 19, 20, 21, 46, 47 | 11 |
| Fixed in code (app; reaches users with the next app build) | 2, 9, 10, 23–34, 35, 44, 45, 48 | 19 |
| Recorded as `it.failing`, open | 7, 36, 38, 39, 40, 41, 42, 43 | 8 |
| Documented, fix deliberately not applied (latent) | 1 | 1 |
| Open, other (dead state, missing feature, open policy gap, display bugs, untranslated locales) | 6, 8, 13, 18, 22, 37 | 6 |
| Early analysis observations, later measured by the audits | 3, 4, 5 | 3 |
| **Total** | | **48** |

**Note:** the mapping of 3–5 to 36, 42–43 and 38 is an inference (see [test-techniques.md](test-techniques.md#findings-index-number--technique-that-produced-or-confirmed-it)).

## 3.4 Evaluation of the results

### Coverage by class

[evidence/final/coverage-by-file.txt](evidence/final/coverage-by-file.txt), `src/` only:

| Class | Files | Lines covered |
|---|---|---|
| Logic (hooks, view models, domain rules, stores) | 33 | **69.68%** (501/719) |
| Local data adapters (`*RepositoryLocal.ts`) | 3 | 94.23% (196/208) |
| UI/adapter (components, screens, theme, Supabase adapters, clients) | 53 | **36.68%** (201/548) |

**Where the testing effort went:**
- **On logic and the fakes,** where the requirements' rules live. The UI/adapter class is low for two reasons:
  - **The Supabase adapters are mocked in unit tests.** They are tested for real by the 406 DB tests, which don't produce coverage.
  - **27 files are dead code.** They have no importer, according to the code review, and include 13 stub screens. Removing them would raise line coverage from 62.57% to 63.97% ([code-review.md §3.2](code-review.md#32-dead-code-knip-6-no-config-file-flags-only)).

### Requirement modules against a per-module bar of 90% lines

The 90% bar is applied here as an evaluation; it is **not** one of the targets set in test-plan.md §4. The modules are those that implement a tested requirement, from coverage-by-file.txt.

| Module | Requirement | Lines | ≥ 90%? |
|---|---|---|---|
| `src/model/event/Event.ts` | R1 | 100% | yes |
| `src/model/user/userRepositoryLocal.ts` | R2 | 93.33% | yes |
| `src/ui/hooks/useManageFriendsViewModel.ts` | R2 | 94.64% | yes |
| `src/ui/hooks/filterHomeEvents.ts` | R3, R14 | 100% | yes |
| `src/ui/hooks/useCalendarGridViewModel.ts` | R4, R13 | **83.05%** | **no** |
| `src/ui/hooks/calendarDayIndex.ts` | R4, R14 | 94.12% | yes |
| `src/ui/hooks/useEventDetailsViewModel.ts` | R5 | 100% | yes |
| `src/ui/hooks/useAddEditEventViewModel.ts` | R6, R15 | **86.05%** | **no** |
| `src/ui/hooks/eventFormDates.ts` | R6 | 100% | yes |
| `src/model/user/UserPermissions.ts` | R8 (client side) | 100% | yes |
| `src/ui/hooks/useSignInViewModel.ts` | R9 | **72.73%** | **no** |
| `src/ui/hooks/useChangePasswordViewModel.ts` | R11 | 97.30% | yes |
| `src/model/map/nominatimLocationRepository.ts` | R13, R15 | 100% | yes |
| `src/model/store/themeStore.ts` | R17 | 100% | yes |
| `src/ui/hooks/useResetPasswordViewModel.ts` | R19 | 100% | yes |
| `src/ui/navigation/authGate.ts` | R19 | 100% | yes |

**13 of 16 requirement modules reach the 90% bar** (range 72.73–100%).

**Excluded from the table:** `notificationService.ts` (R12, 51.72%). Only its payload guard implements R12; the rest is push registration, which is native.

**The three below the bar:**
- **`useSignInViewModel`:** the sign-up and error branches are untested (lines 10–16 and 70–81 in the coverage table).
- **`useAddEditEventViewModel`:** the image-picker and upload path is untested (lines 188–229).
- **`useCalendarGridViewModel`:** the refresh path and the unused `getGroupedEvents` are untested. The latter is dead code (CR-15).

### What the results show

- **Most defects were found by techniques aimed at a specific attribute, not by coverage.**
  - Of the 48 findings, the ones with the highest impact came from four places: the decision table (11–13), the capture server (19–21), two-machine timing (35) and the code review (46, 47). Finding 48 (past events on Home) came from manual exploratory testing: no requirement, and so no planned technique, covered it.
  - None of these would have shown up as a coverage gap. The `users` policy was "covered" in the sense that migrations ran, but no test asked the right question.
- **The mutation score is high on a narrow scope.** 94.59% says the tests check the *logic* they run. The scope is the pure-logic layer only ([mutation-analysis.md](mutation-analysis.md)), it has not been re-run since PR #18, and it says nothing about screens or SQL.
- **The DB tests compensate for the adapters' low coverage,** but only for what they call. The review showed the table list was incomplete (findings 46–47).
- **The `it.failing` tests make 8 open findings executable.** CI stays green, but anyone who fixes one is forced to update the test. The cost is that "1150 pass" includes 31 tests whose passing means "still broken". That is why they are counted separately everywhere.
- **Manual testing added what automation couldn't:**
  - finding 22 was seen in the real app ([05](evidence/screenshots/app/05-event-details-dumpling-donation-light.png) vs [07](evidence/screenshots/app/07-home-dumpling-card-shows-free-F22-light.png));
  - the finding 25 fix was confirmed ([08](evidence/screenshots/app/08-event-details-hackathon-0030-F25-light.png));
  - finding 39 was seen ([10](evidence/screenshots/app/10-settings-no-system-option-F39-light.png));
  - dark mode was judged largely consistent ([14–20](evidence/screenshots/app/14-settings-dark.png)), which shows the 76 colour literals of finding 38 overstate its visible impact ([log.md](log.md) entry 70).
