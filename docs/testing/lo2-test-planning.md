# LO2: Test planning and instrumentation

This document covers how the test plan was built and kept up to date, how good it turned out to be, and what was changed or added to the code so it could be tested and measured.

**Why this evidence:** the plan ([test-plan.md](test-plan.md)) was written on day 1 and then revised 42 times ([test-plan.md §6](test-plan.md#6-plan-history), v1 → v1.41). Comparing what it promised with what happened is the most honest way to judge it.

**How the instrumentation is judged:** by what it made measurable that otherwise couldn't have been, for example the CI-only performance failure (finding 35) and the push fan-out holes (findings 19–21).

## 2.1 Construction of the test plan

The plan was derived from the requirements, one row per requirement, and organised so that each row can be checked off objectively.

| Plan section | What it contains | Why it is there |
|---|---|---|
| [§1 Strategy](test-plan.md#1-strategy) | TDD (the red commit is kept as evidence), test levels, test environment (fakes, mocks, a pinned timezone, local Supabase), tools per technique, testability changes | It fixes *how* testing is done before *what* is tested, so every requirement follows the same process. |
| [§2 Plan](test-plan.md#2-plan) | Per requirement: priority, planned tests, technique, level, where it runs (CI / Local / Manual), **adequacy criterion**, planned day, status | The adequacy criterion is the exit test for each requirement: for example "all 25 STT cells executed", "96 decision-table cells", "p95 ≤ 16 ms over 200 runs". |
| [§3 Traceability](test-plan.md#3-traceability-matrix) | Requirement → existing tests → tests to add | It shows the gap per requirement at the start, and closes as work proceeds. |
| [§4 Targets](test-plan.md#4-targets) | Coverage (overall and `src/model`), mutation score, R14 timing, flakiness, each with a rationale | Numeric targets that can be met or missed (see LO4). |
| [§5 Entry/exit criteria](test-plan.md#5-entry-and-exit-criteria) | Per requirement and for the whole plan | The plan's "done" is defined, not assumed. |
| [§6 Plan history](test-plan.md#6-plan-history) | 43 versioned rows (v1 on 24 Nov … v1.41 on 27 Nov) | Every re-plan is recorded together with the finding or result that caused it. |
| [§7 Evaluation](test-plan.md#7-evaluation-of-the-plan) | Strengths, weaknesses with mitigations or accepted risks, re-planning triggers | The plan states its own risks in advance (see 2.2). |

**How the plan was used:**
- **Ordered by risk.** High-priority requirements (R2, R5, R13, R9, R8, R10) came first in the schedule. R19 was added on day 1 as the planned TDD worked example.
- **Re-planned when findings appeared.** For example:
  - **v1.17–v1.22:** the R8 table found findings 11–15 (v1.17). Findings 14/15 (v1.18–v1.19) and 11/12 (v1.21–v1.22) were then fixed TDD-style on their own branches, and the DB tests were moved into CI in between (v1.20);
  - **v1.38:** finding 35 from CI became a GREEN step on PR #16.

**Evidence:**
- [test-plan.md](test-plan.md);
- [log.md](log.md) entry 9 (plan v1) and entry 31 (re-planning for findings 14/15 and 11/12);
- the plan-history rows v1.1–v1.41.

## 2.2 Evaluation of the quality of the test plan

[test-plan.md §7](test-plan.md#7-evaluation-of-the-plan) lists the plan's weaknesses *as predicted on 24 Nov*. The table below checks each prediction, and the plan's other promises, against what actually happened.

| Plan promise or predicted weakness | What happened | Verdict |
|---|---|---|
| DB-level tests (R7, R8, R10) run locally only; stretch goal: a CI job | A `db-tests` job was added on 24 Nov (entry 35, PR #7) and now runs 406 DB tests on every PR | **Better than planned** |
| R8 scoped to 3 tables; `users`, `friend_requests` etc. accepted as "lower risk because they are owner-only" | Wrong: the code review found **finding 46** (`users` self-update to app admin, High) and **finding 47** (self-accepted friend request) in exactly those tables. Fixed in PR #19 | **The accepted risk was real.** This is the most important lesson about the plan. |
| Fakes can drift from Supabase | Confirmed by finding 7 (9 cells); mitigated by running the same table against the real repository | **Predicted and mitigated** |
| Performance measured in Node, with a noisy CI runner | Measured on two machines, and the CI runner found finding 35 that the local machine passed | **Mitigation worked** |
| Stryker might not start with `jest-expo`; fallback planned | Stryker ran (4 runs, [mutation-analysis.md](mutation-analysis.md)); no fallback was needed | **Met** |
| Tools table: ESLint with `eslint-plugin-react-native-a11y` and a no-hardcoded-JSX-string rule, in CI | **Never added.** The TypeScript-AST scans ([`test-utils/sourceScan.ts`](../../test-utils/sourceScan.ts)) and the render-based a11y audit replaced it, but they run as Jest tests, not as a lint step | **Not done** (replaced) |
| Process task: fix the 45–48 `act(...)` warnings | **Not done** (still open, [log.md](log.md) "Next up") | **Missed** |
| Flakiness target: 0 failures in 20 consecutive full local runs | **Not measured.** Only individual files were run 3 times (entries 51, 58). One flaky test was found in CI and fixed (`EADDRINUSE`, PR #13, [test-plan.md §4](test-plan.md#4-targets)) | **Missed** |
| R1 property test (`model/eventPrice.property.test.ts`) | **Never written** | **Missed** |
| R12 Q1 and R18 screen-reader pass (manual) | **Not done** (they need a development build or a device) | **Missed** |
| Exit criterion: every H requirement meets its adequacy criterion | All H requirements are Covered except **R9**, which is Partial: finding 1 is latent and deliberately left unfixed | **Mostly met** |

**Overall:**
- **Structure and traceability:** strong. Every requirement has a technique, a level and an exit test, and the history shows the plan was actually used.
- **Its two real weaknesses:**
  - the R8 table list, a scoping choice that left two security holes for the review to find;
  - the process tasks (ESLint, act warnings, flakiness), which were lower priority than requirement work and slipped.

**Evidence:**
- [test-plan.md §4](test-plan.md#4-targets), [§5](test-plan.md#5-entry-and-exit-criteria) and [§7](test-plan.md#7-evaluation-of-the-plan);
- [code-review.md](code-review.md) CR-01/CR-02;
- [log.md](log.md) entries 35 and 71.

## 2.3 Instrumentation of the code

Instrumentation here means two things:
- **(a)** small changes to the app code so that behaviour can be reached by a test;
- **(b)** test-side harnesses that observe or measure the code.

Every app change in (a) was made *behind a passing test*: the behaviour was pinned first, then the code was restructured, and the same test stayed green ([test-plan.md "Instrumentation and testability changes"](test-plan.md#instrumentation-and-testability-changes)).

**(a) Testability changes in the app:**

| # | Change | Why | Evidence |
|---|---|---|---|
| 1 | `notify-new-event` reads `EXPO_PUSH_URL` from the environment (defaulting to Expo's URL) | Lets the R7 DB test point the real edge function at a local capture server | [log.md](log.md) entry 44; PR #11 |
| 2 | The Home filter was extracted into the pure function [`src/ui/hooks/filterHomeEvents.ts`](../../src/ui/hooks/filterHomeEvents.ts) | Lets R14 time the filter in isolation; R3's tests were locked in first | entry 60; PR #16 |
| 3 | The auth-gate decision was extracted into [`src/ui/navigation/authGate.ts`](../../src/ui/navigation/authGate.ts) | The inline logic returned early in local-data mode, so no test could observe it (R19 C9) | entries 13, 14; PR #2 |
| 4 | The push-token save was extracted into [`src/model/notifications/pushTokens.ts`](../../src/model/notifications/pushTokens.ts) | It ran only with the real backend, so neither CI nor the DB tests reached it (findings 14/15) | entry 32; PR #6 |

**(b) Test-side instrumentation:**

| Instrument | What it measures or controls | Where |
|---|---|---|
| Coverage instrumentation (Istanbul through Jest), with `collectCoverageFrom` over all of `src/` and `app/` and ratcheted thresholds | Line/branch/function coverage that includes untested files | [coverage-baseline.md](coverage-baseline.md), entry 3 |
| Performance harness: 20 warm-up runs, then 200 timed runs, nearest-rank percentiles, a seeded 1000-event fixture | min/p50/p95/p99/max per scenario, on any machine | [`test-utils/percentiles.ts`](../../test-utils/percentiles.ts), [`test-utils/perfData.ts`](../../test-utils/perfData.ts), [`jest.perf.config.js`](../../jest.perf.config.js) |
| Strict `fetch` guard with call counting | Fails on any unexpected network call; counts Nominatim requests per time window (R15) | [`test-utils/strictFetch.ts`](../../test-utils/strictFetch.ts) |
| Push capture server (instead of Expo) | Records every push the real edge function sends (recipients, payload, chunking) | [`db/notifyNewEvent.db.test.ts`](../../__tests__/db/notifyNewEvent.db.test.ts) |
| `OBS` log lines in DB tests | What the database actually did (rows, errors), saved in the evidence files | for example [evidence/cr01-cr02-red.txt](evidence/cr01-cr02-red.txt) |
| Clock and timezone control: the global setup pins UTC; a Europe/Zurich environment; fake timers | Makes date, DST and debounce behaviour deterministic | [`jest.globalSetup.js`](../../jest.globalSetup.js), [`test-utils/jestEnvironmentEuropeZurich.js`](../../test-utils/jestEnvironmentEuropeZurich.js), entry 2 |
| Swappable Supabase client in DB tests | Drives the *real* repository as user A, as user B or anonymously | [`db/friendRequestStateMachine.supabase.test.ts`](../../__tests__/db/friendRequestStateMachine.supabase.test.ts) |
| Mutation testing (Stryker) | Whether tests would notice a wrong line | [mutation-analysis.md](mutation-analysis.md) |

## 2.4 Evaluation of the instrumentation

**What the instrumentation made possible that wouldn't otherwise have been:**
- **Coverage became honest.** Before `collectCoverageFrom`, Jest reported 67.87% lines, because untested files were left out. The real figure was **48.56%** ([coverage-baseline.md](coverage-baseline.md)). Every later coverage claim depends on this fix.
- **Performance became comparable across machines.** The same harness ran locally (M4 Pro: 8.80 ms) and on CI (AMD EPYC 7763, 2 cores: **18.81 ms**). That is how finding 35 was caught, and how the fix was measured (CI 0.052 ms, first render 1.044 ms): [evidence/r14-perf.txt](evidence/r14-perf.txt), [screenshot 69](evidence/screenshots/ci-and-prod/69-pr16-perf-ci-after.png).
- **The rate became a number.** The strict fetch guard turned R15 into counts: **17 requests in 10 s, with up to 2 per 1000 ms window**, before the fix, and **9 requests, at most 1 per window**, after it ([requirements.md R15](requirements.md#3-requirement-details)).
- **Push became observable.** The capture server exposed findings 19–21, which no unit test could see.

**Limits and costs:**
- **Not the production engine.** Everything runs on Node/V8, not on Hermes, the app's JavaScript engine. Timings are relative regression signals, not device frame times (LO4).
- **The Supabase adapters are mocked in unit tests,** so their coverage is low: `userRepositorySupabase.ts` 12.33% and `eventRepositorySupabase.ts` 28.57% lines ([evidence/final/coverage-by-file.txt](evidence/final/coverage-by-file.txt)). The DB tests exercise them for real, but that isn't counted in coverage.
- **Testability change 4 was needed** because of another limit: code paths that only run with the real backend (`USE_LOCAL_DATA` false) are invisible to CI unless they are extracted. The review found a related untested path, the env-key handling (CR-10 and CR-11 in [code-review.md](code-review.md)).
- **`OBS` lines are hand-written,** so they only show what the author thought to log.
- **The `act(...)` warnings** (45–48 per run) are noise from the React test renderer that was never cleaned up. They make real warnings harder to spot.
