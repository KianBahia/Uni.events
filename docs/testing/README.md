# Software Testing portfolio: supporting documents

This folder holds the evidence behind the 3-page portfolio for the Software Testing coursework on **Uni.Events**: a React Native / Expo app with a Supabase (Postgres, RLS, edge functions) backend.

- **One document per learning outcome.** Each LO document explains *why* its evidence was chosen and links to it: test files, raw tool output, screenshots, PRs and the working log.
- **Detail lives in the working documents.** The LO documents summarise; the working documents listed further down hold the full record.

**State at the time of writing (29 Nov 2026):**

| What | Value | Source |
|---|---|---|
| Commit | `main` at `362e8e4` (PR #20 merged), plus PR #21 (finding 48, branch `fix/f48-past-events`) | `git log --oneline` |
| Automated tests | **1150**: 737 unit/integration, 7 performance, 406 DB (local Supabase) | [evidence/f48-green.txt](evidence/f48-green.txt) (737 unit, 30 Nov), [evidence/final/test-counts.txt](evidence/final/test-counts.txt) (29 Nov: 717 unit; before PR #19: 385 DB), [evidence/cr01-cr02-green.txt](evidence/cr01-cr02-green.txt) (406 DB) |
| Known-defect checks | 31 `it.failing` (19 unit, 12 DB), plus RLS case X2 as an inverted assertion | [evidence/final/test-counts.txt](evidence/final/test-counts.txt) |
| Requirements | 19 (R1–R19): **15 Covered, 4 Partial** (R9, R16, R17, R18) | [requirements.md §2](requirements.md#2-requirements) |
| Findings | **48**; 46 and 47 came from the code review, 48 from the manual simulator run | [requirements.md §6](requirements.md#6-findings-during-analysis) |
| Line coverage | 62.57% (threshold 61%) | [evidence/final/coverage-summary.txt](evidence/final/coverage-summary.txt) |
| Mutation score | 94.59%, the latest whole-scope Stryker run (run 3) | [mutation-analysis.md](mutation-analysis.md) |

## LO map

| LO | Sub-criterion | Section | Main evidence |
|---|---|---|---|
| **LO1** Requirements | 1.1 Range of requirements | [lo1 §1.1](lo1-requirements.md#11-range-of-requirements-functional-measurable-quality-attributes-qualitative) | [requirements.md §2–3](requirements.md#2-requirements) |
| | 1.2 Level of requirements | [lo1 §1.2](lo1-requirements.md#12-level-of-requirements-system-integration-unit) | [requirements.md §2](requirements.md#2-requirements), [test-plan.md §1](test-plan.md#1-strategy) |
| | 1.3 Identifying test approaches | [lo1 §1.3](lo1-requirements.md#13-identifying-test-approaches-for-chosen-attributes) | [test-techniques.md](test-techniques.md) (traceability matrix) |
| | 1.4 Appropriateness of the approaches | [lo1 §1.4](lo1-requirements.md#14-assessing-the-appropriateness-of-the-chosen-approaches) | findings 7, 11–13, 35, 46–47; [code-review.md §5](code-review.md#5-links-between-review-and-testing) |
| **LO2** Test planning | 2.1 Construction of the test plan | [lo2 §2.1](lo2-test-planning.md#21-construction-of-the-test-plan) | [test-plan.md](test-plan.md) (v1 → v1.41) |
| | 2.2 Evaluation of the plan | [lo2 §2.2](lo2-test-planning.md#22-evaluation-of-the-quality-of-the-test-plan) | [test-plan.md §7](test-plan.md#7-evaluation-of-the-plan) |
| | 2.3 Instrumentation of the code | [lo2 §2.3](lo2-test-planning.md#23-instrumentation-of-the-code) | testability changes 1–4; `test-utils/` |
| | 2.4 Evaluation of the instrumentation | [lo2 §2.4](lo2-test-planning.md#24-evaluation-of-the-instrumentation) | [coverage-baseline.md](coverage-baseline.md), [evidence/r14-perf.txt](evidence/r14-perf.txt) |
| **LO3** Techniques and results | 3.1 Range of techniques | [lo3 §3.1](lo3-techniques-results.md#31-range-of-techniques) | [test-techniques.md](test-techniques.md) |
| | 3.2 Adequacy criteria | [lo3 §3.2](lo3-techniques-results.md#32-evaluation-criteria-for-the-adequacy-of-the-testing) | [test-plan.md §2](test-plan.md#2-plan) |
| | 3.3 Results of testing | [lo3 §3.3](lo3-techniques-results.md#33-results-of-testing) | [evidence/final/](evidence/final/test-counts.txt) |
| | 3.4 Evaluation of the results | [lo3 §3.4](lo3-techniques-results.md#34-evaluation-of-the-results) | [evidence/final/coverage-by-file.txt](evidence/final/coverage-by-file.txt) |
| **LO4** Limitations and statistics | 4.1 Gaps and omissions | [lo4 §4.1](lo4-limitations-statistics.md#41-gaps-and-omissions-in-the-testing-process) | [requirements.md §5](requirements.md#5-limitations-of-this-approach) |
| | 4.2 Target levels | [lo4 §4.2](lo4-limitations-statistics.md#42-target-coverageperformance-levels) | [test-plan.md §4](test-plan.md#4-targets) |
| | 4.3 Achieved vs targets | [lo4 §4.3](lo4-limitations-statistics.md#43-comparison-of-achieved-levels-against-targets-with-statistics) | [evidence/final/perf.txt](evidence/final/perf.txt), [mutation-summary.txt](evidence/final/mutation-summary.txt) |
| | 4.4 What reaching the targets needs | [lo4 §4.4](lo4-limitations-statistics.md#44-what-would-be-needed-to-reach-the-targets) | [code-review.md §4](code-review.md#4-manual-inspection-results) |
| **LO5** Review and CI | 5.1 Review criteria and issues | [lo5 §5.1](lo5-review-ci.md#51-review-criteria-applied-to-the-code-and-issues-found) | [code-review.md](code-review.md) |
| | 5.2 CI pipeline constructed | [lo5 §5.2](lo5-review-ci.md#52-ci-pipeline-constructed) | [ci.yml](../../.github/workflows/ci.yml), [ci.md](ci.md) |
| | 5.3 Automated testing in the pipeline | [lo5 §5.3](lo5-review-ci.md#53-automated-testing-in-the-pipeline) | [ci.md](ci.md), [db-environment.md](db-environment.md) |
| | 5.4 The pipeline in practice | [lo5 §5.4](lo5-review-ci.md#54-how-the-pipeline-works-in-practice) | PRs #1–#19, [screenshots](evidence/screenshots/ci-and-prod/) |

## Working documents

| Document | What it is |
|---|---|
| [requirements.md](requirements.md) | R1–R19 with type, level, priority, technique and status; per-requirement details and oracles; limitations; the full list of 48 findings and the observations O1–O10. |
| [test-plan.md](test-plan.md) | Strategy, a plan table with an adequacy criterion per requirement, traceability, targets, entry/exit criteria, the plan history (v1 → v1.41) and the plan's own evaluation. |
| [ci.md](ci.md) | How the GitHub Actions pipeline is built, what fails it, the DB-tests job, and the deliberately failing PR #1. |
| [mutation-analysis.md](mutation-analysis.md) | Stryker scope, runs 1–4, and the classification of every surviving mutant (real gap / equivalent / not worth killing). |
| [rls-decision-table.md](rls-decision-table.md) | The R8 row-level-security decision table (96 cells plus supplementary blocks), its oracle sources and the cells that diverged (findings 11–15). |
| [stt-friend-requests.md](stt-friend-requests.md) | The R2 friend-request state model (states, events, 25-cell table) and the fake-vs-Supabase comparison (finding 7). |
| [coverage-baseline.md](coverage-baseline.md) | How coverage was made honest on 24 Nov (inflated 67.87% → real 48.56% lines) and the enforced thresholds. |
| [db-environment.md](db-environment.md) | The local Supabase test environment: prerequisites, how tests connect, the localhost guard, the schema-drift check, and the CI job. |
| [test-techniques.md](test-techniques.md) | A catalogue of the 16 techniques used: where each is used, test counts, the findings it produced, and a requirement × technique matrix. |
| [code-review.md](code-review.md) | The LO5.1 code review: 5 static tools, a written checklist, 21 issues with `file:line`, severity and status. |
| [log.md](log.md) | The working log (entries 0–71): what was done each step, why, and the evidence. Entry numbers are cited throughout. |

**Raw evidence** is in [evidence/](evidence/):
- `*-red.txt` / `*-green.txt`: TDD runs;
- [evidence/final/](evidence/final/coverage-summary.txt): the final numbers;
- [evidence/code-review/](evidence/code-review/knip.txt): the review tool output;
- [evidence/screenshots/ci-and-prod/](evidence/screenshots/ci-and-prod/): CI runs and production steps. Project URLs are redacted.
- [evidence/screenshots/app/](evidence/screenshots/app/): the manual simulator run.

## Running the suites

```sh
npm test                 # 737 unit/integration tests (Jest, jest-expo, RNTL)
npm run test:coverage    # same, with coverage and the enforced threshold
npm run test:perf        # 7 R14 performance tests (p50/p95/p99)
npm run test:db          # 406 DB tests; needs `supabase start` (local only, see db-environment.md)
npm run test:mutation    # Stryker (local only, not in CI)
```
