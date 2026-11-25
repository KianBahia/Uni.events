# Local database test environment

This is a local Supabase stack (Postgres + RLS + Auth + Storage, in Docker) for the requirements that can only be tested against a real database: R2 (Supabase repository), R7, R8 and R10. It was set up on 24 Nov 2026.

**Local only.** The DB tests never connect to the real project. No `supabase link`, `supabase login` or `db push` is used.

## Prerequisites

| Tool | Version used | Note |
|---|---|---|
| Docker Desktop | 29.9.3 | must be running |
| Supabase CLI | 3.4.0 | `~/.local/bin/supabase` |
| Node | 22 (CI) / 23 (local) | |

If a non-interactive shell can't find `docker` or `supabase`, prepend:

```bash
export PATH="$HOME/.docker/bin:/Applications/Docker.app/Contents/Resources/bin:$HOME/.local/bin:$PATH"
```

## Running it

```bash
supabase start          # first run pulls the images (a few minutes), then applies migrations and the seed
supabase db reset       # wipes the local DB and re-applies all migrations and supabase/seed.sql
npm run test:db         # Jest DB runner: __tests__/db/**/*.test.ts against the local stack
npm run typecheck:db    # tsc for the DB tests (Node types; kept out of the app's tsconfig)
supabase stop           # stops the containers (add --no-backup to discard the data)
```

**Expo capture URL (R7, 25 Nov).** `notify-new-event` reads `EXPO_PUSH_URL`, falling back to Expo's real URL when it's unset or empty.
- **How it reaches the function:** `config.jsonc` passes the variable to the locally served functions (`edge_runtime.secrets`: `"EXPO_PUSH_URL": "env(EXPO_PUSH_URL)"`). The value is read from the shell that runs `supabase start`.
- **For the R7 test,** start the stack with both variables, and run the tests with the same secret:
  ```bash
  export NOTIFY_WEBHOOK_SECRET=local-only-r7-webhook-secret
  EXPO_PUSH_URL=http://host.docker.internal:31390/--/api/v2/push/send supabase start
  npm run test:db
  ```
- **`NOTIFY_WEBHOOK_SECRET` (finding 19 follow-up, 25 Nov).** `notify-new-event` requires the header `x-webhook-secret` to equal this variable. It's passed to the function the same way (`edge_runtime.secrets`: `"NOTIFY_WEBHOOK_SECRET": "env(NOTIFY_WEBHOOK_SECRET)"`).
  - **The value:** locally and in CI it's a fixed, non-secret test value (`local-only-r7-webhook-secret`). Production uses its own value, which K sets in Edge Functions > Secrets.
  - **The guard:** the R7 test reads it from `process.env`, and refuses to run unless the edge-runtime container has the same value (compared, never printed).
- **A plain `supabase start`** (variable unset) still works; verified 25 Nov. The variable is then absent from the function container, and the function uses Expo. The R7 test refuses to run in that case: it checks the container's value before any call, so a test never sends a request to the real Expo.
- **Restart to change it:** the value is fixed when the stack starts.
- **Networking:**
  - The function runs in a container. It reaches the capture server the test starts on the host through `host.docker.internal`, port 31390. The port is chosen below 32768, outside the ephemeral source-port ranges of Linux (32768–60999) and macOS (49152–65535), so a client socket can't already be holding it (the earlier 54390 could be, and was on CI).
  - On macOS, Docker Desktop provides that name. On Linux (CI), the Supabase CLI maps it to the Docker host gateway.
  - That's why the capture server listens on `0.0.0.0:31390`, and only while the R7 test file runs.
  - **Preflight:** when the R7 file loads, it checks the function's `EXPO_PUSH_URL` and `NOTIFY_WEBHOOK_SECRET`, and that 31390 is free. If anything fails, one test (`R7 preflight`) fails with the reason, the R7 tests are skipped, and the function is never called.
  - Verified locally 25 Nov: the served function posted to the host capture server (`200 {"sent":1}`, 1 request captured).

On 24 Nov, `supabase db reset` applied cleanly:

```
Target: local stack (127.0.0.1:54322)
Applying migration 001_initial_schema.sql...
Applying migration 002_rls_policies.sql...
Applying migration 003_auth_trigger.sql...
Applying migration 004_app_admin_policies.sql...
Applying migration 005_friend_requests.sql...
Applying migration 006_add_push_tokens.sql...
Seeding data from supabase/seed.sql...
Finished supabase db reset on branch main.
```

`add_push_tokens.sql` was renamed to `006_add_push_tokens.sql`, because the CLI only applies migrations that have a numeric prefix. It depends only on `users` (001).

## How the tests connect

| | DB tests (`npm run test:db`) | App and unit tests (`npm test`) |
|---|---|---|
| Runner | `jest.db.config.js` (Node environment) | `package.json` `jest` (jest-expo) |
| Files | `__tests__/db/**/*.test.ts` | everything else in `__tests__/`; `__tests__/db/` is ignored |
| Supabase | the real local stack | mocked client (`__mocks__/supabaseClient.ts`) |
| Coverage | none | counted, with the threshold enforced |

- **Connection details:** `__tests__/db/helpers/localSupabase.ts` reads `API_URL` and the local anon and service-role keys from `supabase status -o env` at runtime. Nothing is hardcoded, and the keys are never committed.
  - It **refuses any `API_URL` whose host isn't `127.0.0.1` or `localhost`**.
  - It ignores the `LINKED_*` values the CLI may print.
  - If the CLI is missing or the stack isn't running, it fails with "Local Supabase not available: run `supabase start` first …".
- **Test users** are created per test with the auth admin API, as `test-<uuid>@epfl.ch` (confirmed), so the `handle_new_user` trigger creates their `users` row. Each one is deleted afterwards, and their app rows go with it through `on delete cascade`. Users are not seeded.
- **`supabase/seed.sql`** only pins the `epfl.ch` university with `on conflict do nothing`, because `001_initial_schema.sql` already inserts it.
- **Smoke test** (`__tests__/db/smoke.test.ts`, 3 tests):
  - the schema and seed are present;
  - the trigger creates the profile row;
  - an anonymous client reads `[]` from `users`, which shows RLS is on.

## Local vs real
- **Local** (everything here): the containers on `127.0.0.1` (API on 54321, DB on 54322, Studio on 54323), and the keys generated by `supabase start`.
- **Real project:** never touched by these tests.
  - **Previously tracked folder:** `supabase/.temp/` (project ref, name, org id and pooler host from an earlier `supabase link`) was tracked in git. It is now untracked and ignored (`supabase/.gitignore`), but older commits still contain it. These are identifiers, not secrets: the pooler URL holds no password.
  - **Checked 24 Nov:** the real project ref appears in no tracked or new file.

## Schema drift check (24 Nov)

This compares every table, column, RPC, trigger and storage bucket used by `src/model/**/*Supabase.ts`, `src/model/storage`, `src/model/notifications`, `app/` and `supabase/functions/` against what the migrations create.

**Result: nothing the app uses is missing from the migrations.**
- **Tables:** `users`, `universities`, `associations`, `events`, `event_attendees`, `user_association_subscriptions`, `association_admins`, `friend_requests` and `push_tokens` are all created.
- **Columns:** all columns that are selected, filtered or written exist, including `friend_requests.updated_at` and `users.notif_new_events`.
- **Storage buckets:** `event-images` and `association-images` exist.
- **Functions and trigger:** `handle_new_user`, `get_my_university_id`, `is_association_admin` and `is_app_admin` exist.
- **RPCs:** none are used.

### Observations (to confirm with DB tests; not yet numbered findings)
These are behaviour or policy problems, not missing schema. O1 and O2 will be checked by real DB tests in the R7 and R8 steps, and numbered as findings if they are confirmed. Nothing is fixed in this step.

- **O1 → confirmed as finding 15 (24 Nov, R8 case P3), fixed locally (`fix/push-tokens`):** the save is rejected with `42501`, so no row is stored. The original note: the `push_tokens` upsert in `app/_layout.tsx:64` omits `user_id`, which is `NOT NULL` with no default, and RLS requires `auth.uid() = user_id`. Every token upsert should therefore fail, and silently, because there is no error check. This may explain the TODO note "No push tokens".
- **O2 → confirmed as finding 14 (24 Nov, R8 cases P1 and P2), fixed locally by migration 007 (`fix/push-tokens`):** another signed-in user and an anonymous client can both read a user's token. The original note: the `push_tokens` policy "Service role reads all tokens" is `FOR SELECT USING (true)` with no `TO` role, so it applies to every role. That would let any client read every user's push token, which weakens the precondition in finding 10. The service role bypasses RLS anyway.
- **O3:** the app never writes `users.notif_new_events` / `notif_friends`, because preferences live only in AsyncStorage. So `notify-new-event` always sees `true`, and muting has no effect server-side.
- **O4:** `001_initial_schema.sql` seeds the universities itself, so `seed.sql` has to be idempotent.
- **O5 (24 Nov, R8):** any signed-in user can read every attendee row of their university's events. All four roles got another user's row ([rls-decision-table.md](rls-decision-table.md)). R5's friends-only attendee names are therefore enforced only in the client. This is an observation, not a finding: R8 allows same-university reads.

## CI

**In CI since 24 Nov, as the `db-tests` job** ([ci.md](ci.md#db-tests-job-db-tests)). Since R10, `edge-runtime` runs too: `supabase start` serves `supabase/functions/*` at `/functions/v1/<name>` with the local keys injected, so no `functions serve` is needed. Since finding 16 (25 Nov), `storage-api` runs as well: migration 002's buckets (`event-images`, `association-images`, both public) exist, and the tests upload through the real `uploadImage`. A temporary trigger on `storage.objects` (owned by `supabase_storage_admin`) can be created and dropped as `postgres` for local fault injection.

**Helpers added for R10** (`__tests__/db/helpers/localSupabase.ts`):
- **`sql()`:** direct SQL as `postgres`, via the `pg` dev dependency and `DB_URL` from `supabase status`, with the same localhost guard. It is used for foreign-key discovery and local-only fault injection. `supabase db query` was tried and not used, because it prints a banner naming the linked remote project on every call, and is slower (about 0.5 s per call).
- **`invokeFunction()`:** calls a local edge function.
- **`accessToken()`:** returns the signed-in user's JWT.
- The job starts the local stack on the runner with only Postgres, Auth, PostgREST and Kong, then runs `npm run test:db`. It uses no secrets.
- The original decision (24 Nov, at setup) was "local only until the R8 tests exist", because of the image pull cost and a suite that was then only a smoke test. The R8 decision table (and the R2 state table on Supabase) made the job worth its run time.
