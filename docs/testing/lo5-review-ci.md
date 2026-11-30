# LO5: Code review and continuous integration

This document covers the code review applied to the codebase and what it found, the CI pipeline that was built, the automated testing that runs in it, and how the pipeline behaved in practice over 19 pull requests.

**Why this evidence:** the review is backed by raw tool output and by SQL probes, and its two most serious issues went all the way to a test-first fix in production (findings 46 and 47). That shows the review fed back into testing, rather than just listing problems.

**The CI evidence** is the red → green history: each PR has screenshots of the failing and then passing run, and several caught problems no local run had shown.

## 5.1 Review criteria applied to the code and issues found

**Full record:** [code-review.md](code-review.md). This section summarises it and doesn't repeat it.

**Criteria:**
- **Five automated static analyses,** with raw output in [evidence/code-review/](evidence/code-review/knip.txt):
  - strict `tsc` (`--noUnusedLocals --noUnusedParameters`);
  - knip (dead code);
  - jscpd (duplication);
  - `npm audit` (dependencies);
  - a cyclomatic-complexity script ([scripts/review/complexity.js](../../scripts/review/complexity.js)).
- **Reuse of the existing AST scans** (findings 36–43).
- **A written checklist** ([code-review.md Appendix A](code-review.md#appendix-a-checklist)) with 24 items in six groups:
  - **S1–S7**, security: RLS `WITH CHECK`, `SECURITY DEFINER`, function authentication, normalisation, secrets, minimal reads;
  - **E1–E4**, error handling;
  - **C1–C3**, correctness;
  - **D1–D3**, dead code and dependencies;
  - **T1–T3**, test gaps;
  - **M1–M4**, maintainability.
- **The two policy suspicions were confirmed dynamically:** SQL probes on the local stack, each in a rolled-back transaction.

**Issues found:** 21, all with a `file:line`, the tool or checklist item that found them, a severity and a status.

| Severity | Fixed earlier | Fixed in PR #19 | Recorded as `it.failing` | Open | False positive | Total |
|---|---|---|---|---|---|---|
| High | 1 | 1 | 0 | 0 | 0 | 2 |
| Medium | 0 | 1 | 0 | 4 | 0 | 5 |
| Low | 2 | 0 | 1 | 10 | 1 | 14 |
| **Total** | **3** | **2** | **1** | **14** | **1** | **21** |

**The most important result:**
- **CR-01 (High):** the `users` update policy had no `WITH CHECK`, so any student could make themselves `app_admin`, or move to another university, with one API call.
- **CR-02 (Medium):** a requester could accept their own friend request. Two more routes to the same result were found while planning the fix: inserting a request as `accepted`, and swapping the two parties in an update.
- **How they were handled:** both were registered as **findings 46 and 47** and fixed test-first in **PR #19**:
  - **red:** 6 failing DB tests (screenshots [75](evidence/screenshots/ci-and-prod/75-pr19-red.png), [76](evidence/screenshots/ci-and-prod/76-pr19-dbtests-red-log.png));
  - **green:** migration [`010_fix_users_update_and_friend_accept.sql`](../../supabase/migrations/010_fix_users_update_and_friend_accept.sql);
  - **production:** applied on 29 Nov and verified there, with screenshots [78](evidence/screenshots/ci-and-prod/78-prod-010-policies.png) (policies), [79](evidence/screenshots/ci-and-prod/79-prod-010-triggers.png) (triggers) and [80](evidence/screenshots/ci-and-prod/80-prod-users-roles.png) (no `app_admin` users).
  - **Evidence:** [evidence/cr01-cr02-red.txt](evidence/cr01-cr02-red.txt), [evidence/cr01-cr02-green.txt](evidence/cr01-cr02-green.txt), and [log.md](log.md) entry 71.

**Other notable issues:**
- **CR-10, Medium:** a build with the Supabase env keys missing crashes at start-up. The path is untested, because the client is always mocked.
- **CR-11, Medium:** the data source defaults to fake data unless a flag is set.
- **CR-17, Medium:** `npm audit` reports 1 critical, 15 high and 16 moderate vulnerabilities, mostly in Expo's build tools.
- **CR-14:** 27 dead files.
- **CR-19:** 4 complex functions with 0% coverage.
- **CR-09 was rejected as a false positive:** the unguarded awaits can't reject, because the Supabase client returns `{ error }` instead of throwing. That conclusion is backed by library source, not argued.

**Review and testing in both directions:**
- **What the checklist would have caught earlier:** findings 11/12 and 14 (S1/S2), 19 (S4), 1 and 9 (S5), 2, 44 and 45 (E1/E3), 7 (E2) and 22 (C1).
- **What it could not have caught:** findings that needed execution or measurement, such as 25 (DST), 35 (CI timing), 20 (the Expo limit of 100 per request) and 40–41 (contrast) ([code-review.md §5](code-review.md#5-links-between-review-and-testing)).

**Limitations** ([code-review.md §6](code-review.md#6-limitations)):
- one reviewer, AI-assisted, with no peer review;
- the tools were run once, by hand, and are not in CI;
- the manual inspection sampled the areas in the brief.

## 5.2 CI pipeline constructed

**The pipeline:** [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml), on GitHub Actions. Its design is documented in [ci.md](ci.md).

- **Triggers:** every push to `main`, every pull request to `main`, and manual dispatch.
- **Concurrency:** a newer push cancels the run still in progress for the same branch.
- **Permissions:** read-only.

| Job | Steps (in order) | Timeout |
|---|---|---|
| **`test`** | checkout → Node 22 (npm cache) → `npm ci` (from the lockfile) → `tsc --noEmit` → `npm run test:coverage -- --ci` (threshold enforced) → `npm run test:perf -- --ci` (R14 budget) → upload the coverage artifact → write a coverage table to the job summary (the last two always run) | 15 min |
| **`db-tests`** | checkout → Node 22 → Supabase CLI **3.4.0** (pinned to the local version) → `supabase start` (all migrations and the seed; unused services excluded; `EXPO_PUSH_URL` pointed at the test's capture server) → `npm ci` → `npm run test:db` → `supabase stop` (always) | 20 min |

**Design choices:**
- **Cheapest checks first,** so a broken commit fails early with the clearest error ([ci.md "Why this order"](ci.md#why-this-order)).
- **The DB job uses no repository secrets.** It reads the runner's own local URL and keys from `supabase status`, and the test helper refuses any non-localhost URL ([db-environment.md](db-environment.md)).
- **The webhook secret** for `notify-new-event` is a fixed, non-secret test value set at job level; production's value is set only in the dashboard.
- **How the pipeline grew:**
  - built on 24 Nov ([log.md](log.md) entries 5 and 7);
  - the `db-tests` job was added the same day (entry 35, PR #7; screenshots [28](evidence/screenshots/ci-and-prod/28-pr7-ci-dbtests.png), [29](evidence/screenshots/ci-and-prod/29-dbtests-job-steps.png));
  - the performance step was added on 25 Nov (PR #16).

## 5.3 Automated testing in the pipeline

| What runs | Count | Job | Fails the build when |
|---|---|---|---|
| Install from the lockfile | – | both | the lockfile is out of sync or a dependency is unresolved |
| Type check | the whole project | `test` | there is any TypeScript error |
| Unit, integration and flow tests with coverage | 737 tests in 58 files | `test` | any test fails, or global coverage drops below 61 / 59 / 51 / 50 |
| Performance budget (R14) | 7 tests | `test` | any p95 exceeds 16 ms on the runner |
| DB tests on a local Supabase | 406 tests in 10 files (RLS decision table, R2 state table against the real repository, push fan-out, account deletion, storage, domain trigger, users/friend-request policies) | `db-tests` | a migration fails to apply, or any DB test fails |

**How known defects behave:** they are `it.failing` tests (31), so they pass while the defect exists and keep CI green. A fix makes them fail, which forces the marker to be removed. **Each run also produces:**
- the coverage summary on the run page;
- the `coverage` artifact (kept 14 days);
- the R14 timing table in the step log.

**Not in CI** (stated in [ci.md](ci.md#not-in-ci-mutation-testing)):
- **Stryker:** about 4 minutes per run; local only.
- **The code-review tools:** knip, jscpd, `npm audit` and the complexity script.
- **ESLint:** planned, never added.
- **Manual checks:** the simulator screenshots, Q1 and the screen-reader pass.

## 5.4 How the pipeline works in practice

**Process:** every fix and new feature went through a PR with a **red commit pushed first**. CI had to fail for the predicted reason before the green commit was pushed; [ci.md](ci.md) documents the deliberately failing PR #1.

The table lists each PR, with screenshots in [evidence/screenshots/ci-and-prod/](evidence/screenshots/ci-and-prod/), except #1, whose evidence is in [evidence/](evidence/03-pr1-checks-failed.png).

| PR | What went red in CI | Then green | Screenshots | Log |
|---|---|---|---|---|
| #1 | A deliberate one-character fault (`toFixed(2)` → `toFixed(1)`): 8 tests failed at 3 levels (unit, component, flow). Closed without merging | revert, green | [03](evidence/03-pr1-checks-failed.png), [04](evidence/04-ci2-failed-steps.png), [05](evidence/05-pr1-red-then-green.png) | 6 |
| #2 | R19 reset password: 32 red tests before any implementation; later C10 red | green, refactor, C10 green | 06–08, 10–13; production 09 (redirect URL) | 12–16 |
| #3 | Finding 2: Home `load()` with no error handling | try/catch and an error state | 14–16 | 17–18 |
| #4 | Finding 9: the domain gate doesn't trim | fixed | 17–19 | 20–21 |
| #5 | Finding 10: path injection through a push payload | fixed | 20–22 | 24–27 |
| #6 | Findings 14/15: push tokens readable by anyone; the save rejected silently | migration 007 and the extracted save | 23–26; production 27 | 32–34 |
| #7 | Findings 11/12: over-broad RLS write policies; the first **db-tests** red | migration 008 | 28–33; production 34 | 35–37 |
| #9 | Finding 16: photos left after account deletion | the function removes storage | 36–39; production 40–42 | 40–41 |
| #10 | Finding 17: storage write policies | migration 009 | 43–45; production 46 | 42–43 |
| #12 | Findings 19–21: anyone could push to any club; >100 recipients; DB errors read as "no subscribers" | function rewritten | 49–52; production 53, 54 | 45–47 |
| #13 | Finding 19 follow-up: the production **post-deploy check** showed the real webhook got 401. **CI also exposed a flaky test** (25 failures from `EADDRINUSE` on Linux, which never happened on macOS) | port fix, then the green webhook secret | 55–59; production 60 | 47–49 |
| #15 | Findings 23–34: R6 validation and the R15 rate | fixed in code | 62–64 | 53–58 |
| #16 | **Finding 35: CI caught what local didn't.** The calendar p95 was 18.81 ms on the 2-core runner, against 8.8 ms locally | the day index: 0.052 ms on CI | [65](evidence/screenshots/ci-and-prod/65-pr16-red.png), [66](evidence/screenshots/ci-and-prod/66-pr16-perf-ci-log.png), 67–69 | 61–64 |
| #17 | The R16–R18 audit: 19 checks failed (findings 36–43) | recorded as `it.failing`, not fixed | 70–72 | 65–66 |
| #18 | Findings 1, 44 and 45 (R13 and R9 Path B) | fixed (44, 45); 1 documented | 73–74 | 67–69 |
| #19 | Findings 46/47 from the code review: 6 DB tests red | migration 010, applied to production | [75](evidence/screenshots/ci-and-prod/75-pr19-red.png)–[77](evidence/screenshots/ci-and-prod/77-pr19-merged.png); production [78–80](evidence/screenshots/ci-and-prod/80-prod-users-roles.png) | 71 |

PRs #8 (R10), #11 (R7) and #14 (Stryker) added tests or tooling with no fix. Their green runs are screenshots 35, 47–48 and 61.

**Real catches the pipeline made:**
1. **Finding 35 (PR #16).** The performance budget passed locally and failed only on the CI runner, so the CI step is what found the defect.
2. **The flaky `EADDRINUSE` test (PR #13).** It was environment-dependent and invisible on macOS. Diagnosing it led to a port below Linux's ephemeral range, and a preflight check.
3. **Migrations in CI.** Every DB fix (migrations 007–010) was applied by `supabase start` on a clean runner before merging, so a migration that only worked on the developer's database would have failed there.

**Production steps:** they were done by hand in the Supabase dashboard and SQL editor, after merging, each with a screenshot (09, 27, 34, 40–42, 46, 53–54, 60, 78–80; project URLs redacted). The post-deploy check after PR #12 (entry 47) is the one place where production differed from every test environment: the key format and webhook configuration. Only the planned manual check caught it.
