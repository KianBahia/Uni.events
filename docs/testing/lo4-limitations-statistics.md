# LO4: Limitations, targets and statistics

This document covers what the testing did **not** do, the numeric targets that were set, how the achieved levels compare with them (with the underlying statistics), and what it would take to close the gaps.

**Why this evidence:** the targets come from [test-plan.md §4](test-plan.md#4-targets), set on 24 Nov before most of the work. The achieved figures come from the final re-run on 29 Nov ([evidence/final/](evidence/final/coverage-summary.txt)). So the comparison is between what was committed to and what was measured, not chosen afterwards.

**Gaps are listed with their evidence,** including the ones found late.

## 4.1 Gaps and omissions in the testing process

| Gap | Why it matters | Evidence or status |
|---|---|---|
| **Q1: notification tap on a cold start** (app killed, then a push is tapped) was not tested | The root layout never calls `getLastNotificationResponseAsync`, so such a tap may land on Home instead of the event (R12) | Manual procedure written in [requirements.md](requirements.md#6-findings-during-analysis) (Q1); **not executed**: it needs a development build with push ([log.md](log.md) entry 70) |
| **No screen-reader or Accessibility Inspector pass** (VoiceOver / TalkBack) | R18's render audit checks names and roles in the component tree, not what a screen reader actually announces | **Not done** ([log.md](log.md) entry 70) |
| **Hermes not tested:** all tests run on Node/V8 | The app runs on Hermes on the phone. Engine differences (date parsing, `Intl`, performance) are not covered, and R14 timings are relative, not device frame times | [requirements.md §5](requirements.md#5-limitations-of-this-approach), R14 threats to validity |
| **No device end-to-end tests** (Detox/Maestro) | Navigation, native modules and real rendering are only covered by RNTL with mocks, plus one manual simulator run | [screenshots app/01–20](evidence/screenshots/app/01-home-all-events-light.png) |
| **Supabase adapters only tested indirectly** | `userRepositorySupabase.ts` has 12.33% lines and `eventRepositorySupabase.ts` 28.57% in coverage, because unit tests mock the client. The DB tests drive some methods for real, but not all, and that isn't counted | [evidence/final/coverage-by-file.txt](evidence/final/coverage-by-file.txt) |
| **Findings 36–43 not fixed** (i18n, colour literals, "System" theme, contrast, a11y names and roles) | R16, R17 and R18 stay **Partial**. Their checks are `it.failing` tests, so they are visible but open | [requirements.md §6](requirements.md#6-findings-during-analysis), [evidence/r16-r18-red.txt](evidence/r16-r18-red.txt) |
| **Past events on Home: found manually and fixed, finding 48.** K saw during the manual simulator run (29 Nov) that Home also listed events that had already ended | No requirement said whether past events should be shown, so no planned test could catch it: a gap in the *requirements*, found only by exploratory testing. Now a requirement (R3), 20 tests and a fix in code (30 Nov) | [log.md](log.md) entries 70 and 72; [requirements.md §6](requirements.md#6-findings-during-analysis), finding 48; [evidence/f48-red.txt](evidence/f48-red.txt), [evidence/f48-green.txt](evidence/f48-green.txt). Not captured in the saved screenshots (app/01–02 show only upcoming events) |
| **One seed per property** (for example 20261125, 20261127, 20261124; 200 runs each) | Fixed seeds make failures reproducible, but each property only ever sees the same 200 cases | [test-techniques.md §4](test-techniques.md#4-property-based-testing-fast-check) |
| **The R1 property test was never written** (`model/eventPrice.property.test.ts`, planned in requirements.md and test-plan.md) | R1 is covered by EP/BVA and mutation testing only. The R1 row still lists PBT | [test-plan.md §3](test-plan.md#3-traceability-matrix); `jest --listTests` shows no such file ([test-counts.txt](evidence/final/test-counts.txt)) |
| **No ESLint** (a11y plugin, no-hardcoded-string rule) | It was planned as a CI step and replaced by Jest-based AST scans and a render audit | [test-plan.md §1, tools](test-plan.md#tools-per-technique) |
| **Flakiness target not measured** (0 failures in 20 consecutive runs) | Only single files were re-run 3 times. One real flaky test was found in CI and fixed (`EADDRINUSE`, PR #13) | [test-plan.md §4](test-plan.md#4-targets) |
| **45–48 `act(...)` warnings per run** | Noise that can hide real warnings | [log.md](log.md) "Next up" |
| **The R8 table missed `users` and `friend_requests`** until the code review (findings 46–47) | Two security holes stayed open through 18 PRs of testing | Fixed in PR #19 and applied to production 29 Nov ([screenshots 78–80](evidence/screenshots/ci-and-prod/78-prod-010-policies.png)) |
| **Stryker is not in CI** and has not been re-run since PR #18 | The calendar `loadData` change (finding 44) is unmutated | [evidence/final/mutation-summary.txt](evidence/final/mutation-summary.txt) |
| **Third-party services never called live** (Nominatim, Expo push, APNs/FCM) | A change in their response format, or real delivery problems, would go unnoticed | [requirements.md §5](requirements.md#5-limitations-of-this-approach) |
| **A single reviewer, AI-assisted,** for both testing and review | No independent check of the oracles or severities | [code-review.md §6](code-review.md#6-limitations) |

## 4.2 Target coverage/performance levels

These are the targets as set in [test-plan.md §4](test-plan.md#4-targets) on 24 Nov, with the reasons given there:

| Target | Level | Rationale (from the plan) |
|---|---|---|
| Line coverage, overall | ≥ 60% | Reachable by the planned tests (from a 48.65% start) without testing for coverage's sake |
| Branch coverage, overall | ≥ 48% | Branches grow more slowly than lines, because the UI branches remain |
| Line / branch coverage, `src/model` | ≥ 70% / ≥ 60% | The model layer holds the logic most requirements trace to |
| Mutation score, logic scope | ≥ 70% | A common first bar; equivalent mutants make 100% unrealistic |
| R14 timing | p95 ≤ 16 ms over 200 runs | One frame at 60 fps; p95 because the tail is what users notice |
| Flakiness | 0 failures in 20 consecutive full local runs, plus every CI run | Timezone flakiness had already been found once |

**Also enforced:** the coverage threshold in CI is ratcheted upwards as coverage rises. It is now 61 / 59 / 51 / 50 (lines / statements / branches / functions; [package.json](../../package.json)).

**Per-module bar:** in the evaluation, a **90% line-coverage bar per requirement module** is also applied. It is an evaluation bar, **not** a target set in test-plan.md §4.

## 4.3 Comparison of achieved levels against targets (with statistics)

| Target | Achieved (29 Nov) | Met? | Source |
|---|---|---|---|
| Lines overall ≥ 60% | **62.57%** (1234/1972) | **Met** | [coverage-summary.txt](evidence/final/coverage-summary.txt) |
| Branches overall ≥ 48% | **52.6%** (747/1420) | **Met** | same |
| `src/model` lines ≥ 70% / branches ≥ 60% | **55.15%** (300/544) / **49.35%** (189/383) | **Missed** | computed from `coverage/coverage-summary.json` of the same run, summed over `src/model/**` |
| Mutation score ≥ 70% | **94.59%** (run 3, latest whole scope); 98.28% (run 4, calendar scope) | **Met** | [mutation-summary.txt](evidence/final/mutation-summary.txt) |
| R14 p95 ≤ 16 ms | Calendar: **0.012 ms** locally (29 Nov), **0.052 ms** on CI after the fix. Before the fix, **18.81 ms on CI** | **Met after a fix** (missed on CI first: finding 35) | [perf.txt](evidence/final/perf.txt), [r14-perf.txt](evidence/r14-perf.txt) |
| Flakiness: 0 in 20 runs | **Not measured** | **Not measured** | [test-plan.md §4](test-plan.md#4-targets) |
| Per-module bar (evaluation only): 90% lines | **13 of 16** requirement modules (range 72.73–100%) | 3 below | [LO3 §3.4](lo3-techniques-results.md#34-evaluation-of-the-results) |

**Why `src/model` missed its target:**
- **The cause:** the Supabase adapters, the client and `imageUpload.ts` are near 0% in unit coverage (they are mocked). Without them, `src/model` reaches **86.39% lines and 84.16% branches** (273/316 and 170/202, the same run).
- **This doesn't make the target "met":** the adapters are in scope. But it shows the miss is concentrated in code that the DB tests exercise and coverage doesn't count.

### Performance statistics (R14, N = 1000 events)

**Final local run,** 29 Nov, Apple M4 Pro, 14 cores, Node v23.9.0. 20 warm-up runs and 200 timed runs, nearest-rank, values in ms ([evidence/final/perf.txt](evidence/final/perf.txt)):

| Scenario | min | p50 | p95 | p99 | max |
|---|---|---|---|---|---|
| Home filter: All, empty query | 0.006 | 0.007 | 0.009 | 0.015 | 0.018 |
| Home filter: All, query `mu` | 0.031 | 0.034 | 0.042 | 0.048 | 0.058 |
| Home filter: For You, empty query | 0.148 | 0.164 | 0.186 | 0.198 | 0.201 |
| Home filter: For You, query `mu` | 0.087 | 0.099 | 0.131 | 0.154 | 0.342 |
| Calendar render path (busiest month, 35 cells) | 0.009 | 0.009 | 0.012 | 0.020 | 0.023 |
| Calendar first render after a data change | 0.352 | 0.383 | 0.429 | 0.559 | 0.942 |

**After finding 48 (30 Nov, same machine):** the Home filter now parses one date per event, so its p95 rose to 0.247 / 0.286 / 0.415 / 0.351 ms (same four rows). That is still under 3% of the 16 ms budget ([evidence/f48-green.txt](evidence/f48-green.txt)).

**Before and after finding 35, on two machines.** Calendar render path p95, in ms:

| | Local (M4 Pro) | CI (AMD EPYC 7763, 2 cores, Node 22) |
|---|---|---|
| Before the fix (PR #16 RED, commit 191cbb0) | 8.804 | **18.81: over the 16 ms budget** |
| After the fix (day index, PR #16 GREEN, commit 6bed178) | 0.013 | 0.052 |
| Speed-up | ≈ 680× | ≈ 360× |
| First render after a data change, including the index rebuild | 0.393 | 1.044 |

Sources: [requirements.md R14](requirements.md#3-requirement-details), [log.md](log.md) entries 61, 63 and 64, [screenshot 66](evidence/screenshots/ci-and-prod/66-pr16-perf-ci-log.png) (the red CI log) and [screenshot 69](evidence/screenshots/ci-and-prod/69-pr16-perf-ci-after.png) (CI after).

**Scaling with N (local), calendar render path p95:**

| N | 250 | 500 | 1000 | 2000 |
|---|---|---|---|---|
| Before (ms) | 2.19 | 4.22 | 8.59 | 17.49 |
| After (ms, 29 Nov) | 0.014 | 0.015 | 0.014 | 0.014 |

- **Before the fix,** the cost grew 8.0× for 8× the events: linear, O(cells × N).
- **After the fix,** it is flat: the ratio to N = 250 stays between 1.00 and 1.09, because the per-render work no longer depends on N.
- **The local machine passed** the before-fix test at N = 1000 (8.8 ms), and only the slower CI runner exceeded the budget. A single-machine measurement would have missed finding 35.

### Nominatim request rate (R15)

From typing at 650 ms intervals for 10 s, with fake timers and call counting ([requirements.md R15](requirements.md#3-requirement-details)):

| | Requests in 10 s | Max in any 1000 ms window | Minimum gap |
|---|---|---|---|
| Before (findings 26–29) | 17 | **2** (the limit is 1) | 650 ms |
| After (PR #15) | 9 | **1** | 1300 ms |

### Mutation statistics

| Run | Mutants | Killed | Timeout | Survived | No coverage | Score |
|---|---|---|---|---|---|---|
| 1 | 382 | 277 | 9 | 76 | 20 | 74.87% |
| 2 | 382 | 352 | 11 | 16 | 3 | 95.03% |
| 3 | 591 | 547 | 12 | 29 | 3 | 94.59% |
| 4 (calendar scope) | 58 | 51 | 6 | 0 | 1 | 98.28% |

**How run 1's 96 surviving and no-coverage mutants were classified:**
- 77 were real test gaps, all killed in run 2;
- 10 were equivalent;
- 8 were unreachable because of finding 6;
- 1 was not worth killing.

Source: [mutation-analysis.md](mutation-analysis.md).

## 4.4 What would be needed to reach the targets

| Target or gap | What it would take | Rough effort |
|---|---|---|
| `src/model` 70/60 | Unit tests for the Supabase adapters against a typed fake client, or count the DB tests' coverage. Plus test `repositoryFactory` and `supabaseClient` under `jest.isolateModules` with the env set and unset (code-review CR-10/11) | 1–2 days |
| 90% per-module bar | `useSignInViewModel`: the sign-up and error branches. `useAddEditEventViewModel`: the image-picker/upload path with the picker mocked. `useCalendarGridViewModel`: the refresh path, and delete the dead `getGroupedEvents` | about half a day |
| Honest overall coverage | Delete the 27 dead files found by the review (13 stub screens etc.): 62.57% → 63.97% lines with no new tests | 1 hour |
| Flakiness target | A CI matrix or local loop running the full suite 20 times (about 6 s per run); then fix the `act(...)` warnings so flakiness signals aren't buried | about half a day |
| Mutation on every change | Stryker as a nightly or `workflow_dispatch` job with `--incremental` | about half a day |
| R1 PBT | Write `model/eventPrice.property.test.ts`: the price format is valid for any finite amount ≥ 0 | 1 hour |
| Q1 and the screen-reader pass (R12, R18) | An EAS development build on a device, then the written Q1 procedure and a VoiceOver/TalkBack run of sign-in → enrol | half a day, once a build exists |
| Hermes and device E2E | A Detox or Maestro suite on an emulator in CI, running the critical flows on the real engine | several days |
| Property robustness | Run the properties with a random seed in CI (logging it), keeping the fixed seed for reproduction | 1 hour |
| R16–R18 to Covered | Fix findings 36–43, as estimated in [requirements.md](requirements.md#6-findings-during-analysis): about 180 strings and keys (36), translation (37), 20 files and about 10 tokens (38), 1 screen (39), 1 token (40), 1 shared style (41), about 17 labels (42), and roles in about 7 shared components (43). Each turns its `it.failing` check into a passing one | 2–4 days plus translation |
| Requirements gap | **Done (30 Nov, finding 48):** past events are hidden on Home, specified under R3 and tested with EP/BVA over the end time | about 1 hour, as estimated |
