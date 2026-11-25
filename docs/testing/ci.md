# CI pipeline

**Workflow:** [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) (GitHub Actions)

## When it runs

- on every push to `main`
- on every pull request targeting `main`
- manually, from the Actions tab (`workflow_dispatch`)

If a new push arrives for the same branch or PR, the run still in progress is cancelled (`concurrency` with `cancel-in-progress`). The job has a 15-minute timeout, so a hung test can't block the queue.

## Steps

The workflow has a single job, `test`, running on `ubuntu-latest`.

| # | Step | What it does |
|---|---|---|
| 1 | Check out repository | `actions/checkout@v7` fetches the commit under test. |
| 2 | Set up Node 22 | `actions/setup-node@v7` installs Node 22 and caches the npm download cache, keyed on `package-lock.json`. |
| 3 | Install dependencies | `npm ci` deletes any `node_modules` and installs exactly what is in `package-lock.json`. It fails if the lockfile and `package.json` disagree. |
| 4 | Type check | `npx tsc --noEmit` type-checks the app, tests and mocks under `strict` mode without producing output. Deno edge functions in `supabase/functions` are excluded because they are type-checked by Deno, not Node. |
| 5 | Tests with coverage | `npm run test:coverage -- --ci` runs all Jest tests once and collects coverage from every file in `src/` and `app/`. `--ci` makes Jest fail on missing snapshots instead of writing them. |
| 6 | Performance budget (R14) | `npm run test:perf -- --ci` (`jest.perf.config.js`, `__tests__/perf/` only): times the Home filter and the calendar month render path with 1000 seeded events, and fails if any p95 is over 16 ms. The timing table (with the runner's CPU, OS and Node version) is printed in this step's log, so each CI run records a runner measurement next to the local one in `docs/testing/evidence/r14-perf.txt`. The default `npm test` and coverage run ignore `__tests__/perf/`. |
| 7 | Upload coverage report | `actions/upload-artifact@v7` uploads `coverage/` (HTML, lcov, JSON summary) as the `coverage` artifact. Runs **always**, even after a failure. |
| 8 | Write coverage summary | Writes the line, statement, branch and function totals as a table to the run's summary page. Runs **always**. If no coverage was produced (because an earlier step failed), it prints "No coverage produced" and still passes. |

## Why this order

The steps run cheapest and fastest first, so a broken commit fails as early as possible and gives the clearest error.
1. `npm ci` comes first because nothing else can run without dependencies, and lockfile drift should be caught before anything else.
2. The type check takes seconds and catches whole classes of errors (wrong types, missing fields, unsafe casts) without running anything.
3. The test suite is the slowest step, so it runs only once the code compiles.
4. Reporting (artifact and summary) comes last, with `if: always()`, so whatever evidence exists is kept even when a check failed.

## What makes the pipeline fail

| Cause | Failing step |
|---|---|
| `package-lock.json` out of sync with `package.json`, or an unresolved dependency conflict | Install dependencies |
| Any TypeScript error | Type check |
| Any failing test | Tests with coverage |
| Global coverage below the threshold in `package.json` (`coverageThreshold`; see [coverage-baseline.md](coverage-baseline.md)) | Tests with coverage |
| Job runs longer than 15 minutes | Timeout |

The two reporting steps never cause a failure on their own.

## DB tests job (`db-tests`)

Added 24 Nov. This is a second job in the same workflow. It runs in parallel with `test` and has a 20-minute timeout. It runs the DB integration tests (`__tests__/db`, via `npm run test:db`) against a **local Supabase started on the runner**. See [db-environment.md](db-environment.md).

| # | Step | What it does |
|---|---|---|
| 1 | Check out repository | `actions/checkout@v7` |
| 2 | Set up Node 22 | `actions/setup-node@v7` with the npm cache |
| 3 | Set up Supabase CLI | `supabase/setup-cli@v1`, pinned to **3.4.0** (the version used locally) |
| 4 | Start local Supabase | `supabase start -x …`, which applies all migrations and `supabase/seed.sql`. Run with `EXPO_PUSH_URL=http://host.docker.internal:31390/--/api/v2/push/send` (R7, see below) |
| 5 | Install dependencies | `npm ci` |
| 6 | Run DB tests | `npm run test:db` (RLS decision table, R2 state table on Supabase, R7 push fan-out with an Expo capture server, smoke test) |
| 7 | Stop local Supabase | `supabase stop --no-backup`; runs **always** |

- **Excluded services** (not needed by the tests, skipped to save time): `realtime`, `storage-api`, `imgproxy`, `mailpit`, `postgres-meta`, `studio`, `logflare`, `vector` and `supavisor`.
  - **`edge-runtime`** is no longer excluded (24 Nov, R10), because the tests call the `delete-account` function. The extra CI cost is the edge-runtime image pull, plus esm.sh downloads on the function's first call. A network failure there is reported as a test failure, with no retries.
  - **`storage-api`** is no longer excluded (25 Nov, finding 16), because the tests upload and check profile photos. Locally, start went from 6–7 s to 8 s with images cached; in CI the cost is the storage-api image pull (about 1.4 GB uncompressed).
  - **What runs:** Postgres, Auth (`gotrue`), PostgREST (`rest`) and the Kong gateway.
  - **Verified locally** with exactly this list: all migrations apply (the storage schema used by migration 002 ships in the Postgres image), and `test:db` passes 147/147. Start took about 7 s with cached images; first runs pull images, so CI is slower.
- **`NOTIFY_WEBHOOK_SECRET` (25 Nov, finding 19 follow-up).**
  - **Where it's set:** at **job level** on `db-tests`, with the fixed, non-secret test value `local-only-r7-webhook-secret`.
  - **Why job level:** the start step passes it to `notify-new-event` (`config.jsonc` `edge_runtime.secrets`), and the test step reads the same value from `process.env` for the `x-webhook-secret` header.
  - **Not a repository secret:** production's value is different and set only in the dashboard.
- **`EXPO_PUSH_URL` (25 Nov, R7).** `notify-new-event` reads this variable through `config.jsonc` (`edge_runtime.secrets`), so the R7 test can point it at a capture server on the runner host instead of Expo.
  - **How the container reaches the runner:** on Linux, the Supabase CLI maps `host.docker.internal` to the Docker host gateway, and the capture server listens on `0.0.0.0:31390`. Port 31390 is deliberately below Linux's ephemeral range (32768–60999): the earlier port 54390 was inside it, and on PR #13 a client socket left by an earlier suite held it, so the listen failed with `EADDRINUSE` (a flaky-test finding; `test-plan.md` v1.31a).
  - **Not yet proven on Linux:** this route has been verified on macOS only. The first CI run of `test/r7-push-fanout` proves it on Linux. The R7 test checks the function's value before calling it and fails with a clear message if the route isn't set up.
  - **Not a secret:** it's a local URL.
- **No secrets.** The tests read the runner's own local URL and keys from `supabase status`, and the helper refuses any API URL that isn't localhost. The real project is never contacted.
- **What makes it fail:** a migration error at start-up, or any DB test failing.
  - Known divergences are marked `it.failing` and keep the job green until they're fixed.
  - A red TDD commit for a database fix makes this job fail on purpose.

## Not in CI: mutation testing

`npm run test:mutation` runs Stryker (`stryker.config.json`) on the pure-logic layer, using the normal Jest unit tests. It is **local only, not run in CI**: one run takes about 4 minutes (382 mutants), on top of the roughly 1 minute of the `test` job. Each run's result is recorded by hand in `docs/testing/evidence/stryker-run*.txt`. The HTML and JSON reports go to `reports/mutation/` (gitignored). See `test-plan.md` (mutation score).

## Evidence

All screenshots and logs are in [evidence/](evidence/).

### 1. Green run on `main`

- **Run:** [CI #1](https://github.com/KianBahia/Uni.events/actions/runs/45312094784) on commit [`e6839ba`](https://github.com/KianBahia/Uni.events/commit/e6839ba), which added this pipeline
- **Result:** all steps passed, all 356 tests green, coverage summary written to the run page, `coverage` artifact uploaded
- **Screenshots:**
  - [01: green run on main with coverage summary](evidence/01-ci1-green-main-coverage.png)
  - [02: annotations and uploaded coverage artifact](evidence/02-ci1-annotations-artifact.png)

### 2. Deliberately failing run on PR #1

- **Pull request:** [#1](https://github.com/KianBahia/Uni.events/pull/1)
- **Injected fault:** commit [`35087fa`](https://github.com/KianBahia/Uni.events/commit/35087fa) changed `toFixed(2)` to `toFixed(1)` in `src/model/event/Event.ts`, so prices are formatted with one decimal instead of two.
- **Run:** [failing run](https://github.com/KianBahia/Uni.events/actions/runs/45313438549)
  - "Install dependencies" and "Type check" passed. The fault is type-correct, so only the tests can catch it.
  - It failed at **"Run tests with coverage (threshold enforced)"** with 8 failed, 348 passed (356 total). The PR check turned red.
- **Failures by test level:**

| Level | Test file | Failed tests |
|---|---|---|
| Unit | `__tests__/model/eventUtils.test.ts` | 5 |
| Component | `__tests__/components/EventCard.test.tsx` | 1 |
| Flow | `__tests__/flows/fullUserJourney.test.ts` | 2 |

  The same one-character regression was caught at three levels of the test pyramid.
- **Evidence:**
  - [03: PR #1 checks failed](evidence/03-pr1-checks-failed.png)
  - [04: failed steps of the run](evidence/04-ci2-failed-steps.png)
  - [04b: full log of the failing run](evidence/04b-ci2-failed-log.txt)

### 3. Recovery on the same PR

- **Revert:** commit [`302fb02`](https://github.com/KianBahia/Uni.events/commit/302fb02) restored `toFixed(2)`.
- **Run:** [green run after revert](https://github.com/KianBahia/Uni.events/actions/runs/45313902396), with all tests passing again on the same PR
- **Outcome:** PR #1 was closed **without merging**, so the fault never reached `main`.
- **Screenshot:** [05: PR #1 going from red to green](evidence/05-pr1-red-then-green.png)
