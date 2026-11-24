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
| 1 | Check out repository | `actions/checkout@v4` fetches the commit under test. |
| 2 | Set up Node 22 | `actions/setup-node@v4` installs Node 22 and caches the npm download cache, keyed on `package-lock.json`. |
| 3 | Install dependencies | `npm ci` deletes any `node_modules` and installs exactly what is in `package-lock.json`. It fails if the lockfile and `package.json` disagree. |
| 4 | Type check | `npx tsc --noEmit` type-checks the app, tests and mocks under `strict` mode without producing output. Deno edge functions in `supabase/functions` are excluded because they are type-checked by Deno, not Node. |
| 5 | Tests with coverage | `npm run test:coverage -- --ci` runs all Jest tests once and collects coverage from every file in `src/` and `app/`. `--ci` makes Jest fail on missing snapshots instead of writing them. |
| 6 | Upload coverage report | Uploads `coverage/` (HTML, lcov, JSON summary) as the `coverage` artifact. Runs **always**, even after a failure. |
| 7 | Write coverage summary | Writes the line, statement, branch and function totals as a table to the run's summary page. Runs **always**. If no coverage was produced (because an earlier step failed), it prints "No coverage produced" and still passes. |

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

## Evidence

- Green run: `<link to a passing run on main>`
- Deliberately failing run: `<link to a run that fails on purpose, e.g. a branch with a broken assertion, a type error, or coverage below threshold>`, which fails at step `<step name>`
