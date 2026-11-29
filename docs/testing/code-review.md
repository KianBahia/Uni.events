# Code review (LO5.1)

## 1. Summary

**Scope:**
- `src/`, `app/`, `supabase/migrations/` and `supabase/functions/`;
- the repository's own config (`package.json`, `tsconfig.json`, `.env.example`; key **names** only).

**Not reviewed:** test code, except where it shows what is or isn't tested.

**Snapshot:** commit `4eb9f1d40bb7ac921eca19258d4090736dae3692` (`main`, "Merge pull request #18"), reviewed on 29 Nov 2026.

**Methods:**
- **Five automated static analyses:**
  - strict `tsc`;
  - knip (dead code);
  - jscpd (duplication);
  - `npm audit`;
  - a cyclomatic-complexity script.
- **The existing AST scans** for findings 36–43, reused rather than re-run.
- **A manual inspection** against a written checklist (Appendix A).
- **Two policy suspicions verified dynamically** with SQL probes on the **local** Supabase stack. Each probe ran in one transaction that was rolled back, so nothing persisted.

**Nothing was changed in the code:** no file under `src/`, `app/`, `supabase/` or `__tests__/` was modified.

**Results:** 21 issues, by severity and status:

| Severity | Fixed earlier | Fixed – PR #19 | Recorded as `it.failing` | Open – deferred | False positive | **Total** |
|---|---|---|---|---|---|---|
| High | 1 | 1 | 0 | 0 | 0 | **2** |
| Medium | 0 | 1 | 0 | 4 | 0 | **5** |
| Low | 2 | 0 | 1 | 10 | 1 | **14** |
| **Total** | **3** | **2** | **1** | **14** | **1** | **21** |

**Update (29 Nov, after the review):** CR-01 and CR-02 were fixed test-first on branch `fix/cr01-cr02-rls` (PR #19), as findings 46 and 47. The "Fixed – PR #19" column is kept separate from "Fixed earlier", because those two fixes came *from* this review. Both were applied to production on 29 Nov through the SQL Editor ([screenshots 78–80](evidence/screenshots/ci-and-prod/78-prod-010-policies.png): the policies, the 2 triggers, and no `app_admin` users). Before the update, the totals were Fixed earlier 3, `it.failing` 1, Open 16 (H1, M5, L10), False positive 1.

**The two most important issues are new and confirmed by probe:**
- **CR-01 (High):** a student can make themselves app admin of any university.
- **CR-02 (Medium):** a user can accept their own friend request.

**Neither was covered by an existing finding or test** (they are now findings 46 and 47, fixed in PR #19; see the update above). Both apply to the local stack built from the repository's migrations. At review time, production wasn't queried (by rule), so whether it had the same policies wasn't checked; it was likely, since migration 002 is the production schema. Migration `010` was then applied to production on 29 Nov (screenshots 78–80).

## 2. Review process

The review had two halves, because each catches what the other misses.

| | Automated tools | Manual checklist |
|---|---|---|
| **Good at** | Exhaustive, repeatable counts across all 121 files: unused symbols and files, copy-paste, known-vulnerable packages, complexity hot spots | Meaning: whether a policy enforces the *rule*, whether an error path is *reachable*, whether two functions *should* agree, whether a default is *safe* |
| **Misses** | Intent. A policy that is syntactically fine but grants too much (CR-01) is invisible to every tool here. Tools also report false positives: knip flags Deno entry points; awaits outside a `try` are not always unsafe | Coverage. A human samples, so anything not on the checklist, or not looked at, is missed. Results depend on the reviewer |
| **Output here** | Raw output in `evidence/code-review/*.txt`, verified by grep before being reported (section 3) | Issue table (section 4). Each issue names its checklist item; the two security suspicions were confirmed with SQL probes, not just argued |

**Severity:**
- **High:** a security or data-integrity failure reachable by an ordinary user.
- **Medium:** a realistic failure, but with limited impact or needing misconfiguration.
- **Low:** maintainability, latent issues, or test gaps.

**Status:**
- "Fixed earlier – finding N / PR #X" is used only where `requirements.md`, `log.md` or `git log --oneline` show the fix.
- Nothing was fixed during the review itself. CR-01 and CR-02 were fixed afterwards, in PR #19.

## 3. Automated results

### 3.1 Strict type-check

**Command:** `tsc --noUnusedLocals --noUnusedParameters`. **Evidence:** [evidence/code-review/tsc-strict.txt](evidence/code-review/tsc-strict.txt), exit code 2.

The default `tsc` (strict mode) is clean. The extra flags report 43 errors:

| Category | Count | Examples |
|---|---|---|
| TS6133 unused local or import in `src/`, `app/` | 4 | `app/event-details/[id]/index.tsx:6` (`Share`), `:18` (`brand`); `app/sign-in.tsx:2` (`React`); `src/ui/components/SubscriptionFilter.tsx:5` (`spacing`) |
| TS6196 unused type in `app/` | 1 | `app/(tabs)/_layout.tsx:9` (`IoniconsName`) |
| TS6133 in tests and mocks (out of scope; reported only) | 38 | 20 in `__tests__/screens`, 7 in `__mocks__`, 11 in other test folders |

### 3.2 Dead code: knip 6 (no config file, flags only)

**Evidence:** [evidence/code-review/knip.txt](evidence/code-review/knip.txt), exit code 1 (findings present).

Every "unused file" was checked by searching for importers across `src`, `app`, `__tests__`, `test-utils`, `supabase` and the config files.

| Category | Reported | Confirmed after checking | Examples / notes |
|---|---|---|---|
| Unused files | 31 | **27** (all in `src/`) | 13 stub screens in `src/ui/screens/{association,authentication,calendar,eventDetails,home,profile,settings}` (13 lines each, `// TODO: Implement …`); stub view models `useHomeViewModel.ts`, `useAssociationBrowserViewModel.ts`; stub components `ListView.tsx`, `Refreshable.tsx`, `SwipeableRow.tsx`; `Price.ts`, `EventAttributes.ts`, `UserSettings.ts`, `userStore.ts`, `auth.ts`, `strings.ts`, `BackButton.tsx`, `ShareButton.tsx`, `EPFLLogo.tsx` |
| False positives | 4 | – | `supabase/functions/*/index.ts` are Deno entry points deployed by Supabase; `test-utils/jestEnvironmentEuropeZurich.js` is loaded by a `@jest-environment` docblock |
| Unused exports | 32 | exported but only used inside their own file | `changeLanguage` (`src/i18n.ts:40`), `appLanguageFromTag` (`src/model/enums/AppLanguage.ts:12`); also `parseLocalDateTime` (`eventFormDates.ts:15`) and `parseRecoveryLink` (`useResetPasswordViewModel.ts:33`), which are used in-file, so the `export` is merely unnecessary; 13 are in `test-utils/` |
| Unused dependencies | 4 | 4 | `expo-auth-session`, `expo-document-picker`, `expo-sharing`, `expo-web-browser` (`package.json:12,16,24,26`) |
| Unlisted dependencies | 4 | – | `expo-updates`, `expo-system-ui` (`app.json`); `babel-jest`, `@jest/test-sequencer` (present transitively) |
| Duplicate exports (named and default) | 8 | – | `SubmitButton.tsx` exports `ActionButton\|default`; `MapView.tsx` exports `MiniMap\|default` |

**Weight in the coverage figures:** 26 of the 27 dead files are in the coverage scope, with 0 of 43 lines covered. Removing them would raise global line coverage from 62.57% to 63.97%. This is computed from `coverage/coverage-summary.json` of the 29 Nov run ([evidence/final/coverage-summary.txt](evidence/final/coverage-summary.txt)), not from a new run.

### 3.3 Duplication: jscpd

**Command:** `jscpd src app --min-tokens 50`. **Evidence:** [evidence/code-review/jscpd.txt](evidence/code-review/jscpd.txt).

| Format | Files | Clones | Duplicated lines | Main clones |
|---|---|---|---|---|
| json | 6 | 5 | 940 of 1128 (83.33%) | `src/locales/de/translation.json` is identical to `en`, `es`, `fr`, `it` and `ja` over lines 1–188: **finding 37**, the untranslated locales, found again independently |
| tsx | 55 | 29 | 404 (6.46%) | `AddEditAssociationScreen.tsx` vs `AddEditEventScreen.tsx` (7 clones, up to 35 lines: `:208-242` / `:322-356`); `app/(tabs)/associations.tsx` vs `app/(tabs)/index.tsx` (4); `app/association/[id].tsx:44-62` shared with event details, public profile and manage friends (a header block); `ManageEventsScreen.tsx` vs `SelectAssociationScreen.tsx` (3) |
| typescript | 49 | 5 | 35 (0.88%) | `userRepositoryLocal.ts:300-306` vs `userRepositorySupabase.ts:342-348`; `useChangePasswordViewModel.ts:18-24` vs `useSignInViewModel.ts:23-29` |
| **Total** | 110 | **39** | 1379 (12.16%) | without the locale JSON: 439 lines, about 4.3% of 10,213 code lines |

### 3.4 Dependency vulnerabilities: `npm audit --omit=dev`

**Evidence:** [evidence/code-review/npm-audit.txt](evidence/code-review/npm-audit.txt).

| Severity | Count | Notes |
|---|---|---|
| Critical | 1 | `shell-quote` (quadratic DoS in `parse()`), reached through the Expo CLI toolchain |
| High | 15 | Mostly build-time: `@expo/cli`, `postcss`, `browserslist`, `js-yaml`, `node-forge`, `compression`, `brace-expansion`, `image-size`, `nanoid`, `source-map-js`, `@xmldom/xmldom`, `zod`. **The one runtime path on the device:** `expo-router` (direct) → `query-string` → `decode-uri-component` (DoS through a crafted URL); the fix needs `expo-router@58`, a major upgrade |
| Moderate | 16 | for example `uuid` via `xcode` |
| Low / info | 0 | |

**Why build tools count as production here:** `expo` is a production dependency and pulls in its CLI, so `--omit=dev` still counts these packages. Whether each one ships in the app bundle was not traced package by package (**unverified**).

### 3.5 Cyclomatic complexity: `scripts/review/complexity.js`

**How it works:** the script uses the TypeScript compiler API. Each function scores 1 plus its decision points: `if`, `?:`, `&&`, `||`, `??`, `case`, `catch` and loops. Nested functions are scored separately.

**Evidence:** [evidence/code-review/complexity.txt](evidence/code-review/complexity.txt). It covers 121 files and 667 functions, with a median of 1 and a maximum of 26. **10 functions are above the threshold of 10.**

| # | Score | Location | Function | Coverage (29 Nov) |
|---|---|---|---|---|
| 1 | 26 | `src/ui/hooks/useAddEditEventViewModel.ts:233` | `submit` | 86.04% lines for the file; R6 has 46 tests and mutation testing gave 94.16% on these ranges |
| 2 | 21 | `app/event-details/[id]/index.tsx:48` | `EventDetailsScreen` | 84.84% lines |
| 3 | 18 | `app/sign-in.tsx:23` | `SignInScreen` | 80% lines |
| 4 | 17 | `src/ui/screens/admin/AddEditEventScreen.tsx:48` | `AddEditEventScreen` | **0%** |
| 5 | 15 | `app/association/[id].tsx:36` | `AssociationDetailsScreen` | 88.88% lines |
| 6 | 14 | `app/(tabs)/calendar.tsx:120` | the day-cell `map` callback | 88.63% lines |
| 7 | 13 | `src/ui/hooks/useAddEditAssociationViewModel.ts:67` | the load IIFE in `useEffect` | **0%** |
| 8 | 11 | `app/profile/[userId].tsx:15` | `PublicProfileScreen` | **0%** |
| 9 | 11 | `src/ui/hooks/useAddEditAssociationViewModel.ts:149` | `submit` | **0%** |
| 10 | 11 | `src/ui/hooks/useSignInViewModel.ts:35` | `submit` | 72.72% lines |
| 11–15 | 10–9 | `userRepositorySupabase.ts:35` `getCurrentUser`, `:193` `sendFriendRequest`; `useResetPasswordViewModel.ts:33`, `:58`; `useSignInViewModel.ts:9` | | |

### 3.6 Static AST scans: reused, not re-run

**Source:** the R16–R18 audit (PR #17), [evidence/r16-r18-red.txt](evidence/r16-r18-red.txt), `test-utils/sourceScan.ts`.

| Finding | What | Count | Status |
|---|---|---|---|
| 36 | Hard-coded user-visible text | 194 literals in 41 files | Recorded as `it.failing` – finding 36 |
| 37 | Untranslated locales | 5 of 5 non-English locales | Open, with no `it.failing` test (confirmed again by jscpd, 3.3) |
| 38 | Colour literals outside the theme | 76 in 20 files | Recorded as `it.failing` – finding 38 |
| 39 | No "System" theme option | – | Recorded as `it.failing` – finding 39 |
| 40, 41 | Contrast failures | 3 of 30 pairs | Recorded as `it.failing` – findings 40 and 41 |
| 42, 43 | Missing accessible names and roles | 13 of 14 screens | Recorded as `it.failing` – findings 42 and 43 |

## 4. Manual inspection results

Checklist IDs refer to Appendix A, and the line numbers are at commit `4eb9f1d`.

| ID | Area | File:line | Checklist | Description | Severity | Status |
|---|---|---|---|---|---|---|
| CR-01 | Security (RLS) | `supabase/migrations/002_rls_policies.sql:40-42`; client path `src/model/user/userRepositorySupabase.ts:101` | S2 | **Privilege escalation through the profile update.** See the CR-01 note below. | **High** | Fixed – PR #19, applied to production 29 Nov (screenshots 78–80). Registered as finding 46; migration `010`, tests U1–U9 |
| CR-02 | Security (RLS) | `supabase/migrations/005_friend_requests.sql:26-28` | S2 | **The requester can accept their own friend request.** See the CR-02 note below. | Medium | Fixed – PR #19, applied to production 29 Nov (screenshots 78–80). Registered as finding 47, with holes (a) and (b); migration `010`, tests F1–F8 |
| CR-03 | Security (privacy) | `002_rls_policies.sql:36-38` (users), `:65-72` (attendees) | S7 | Any authenticated user can read every same-university `users` row, including `email`, and every attendee row of every event. R5's friends-only attendee names are enforced only in the client (`useEventDetailsViewModel.ts:43-47`). | Medium | Open – deferred (recorded as observation O5 in `rls-decision-table.md`; R8 as written allows same-university reads, so this needs a spec decision first) |
| CR-04 | Security (SQL) | `002_rls_policies.sql:17-18`, `:23-24`; `004_app_admin_policies.sql:12-17` | S3 | `get_my_university_id()`, `is_association_admin()` and `is_app_admin()` are `SECURITY DEFINER` without `SET search_path`. Later functions do set it (`003_auth_trigger.sql:15`, `009_fix_storage_policies.sql:39`). Exploiting this needs the right to create objects in a schema on the path; whether `authenticated` has that here is **unverified**. | Low | Open – deferred (hardening; add `SET search_path = public` in a migration) |
| CR-05 | Security (identity) | `supabase/migrations/003_auth_trigger.sql:21`, `:25` | S5 | The domain trigger compares `split_part(email,'@',2)` case- and space-sensitively, while the client gate lower-cases and trims. It is latent, because GoTrue lower-cases e-mails before the trigger runs. | Low | Recorded as `it.failing` – finding 1 (`__tests__/db/domainTrigger.db.test.ts:68`; the fix was deliberately not applied, PR #18) |
| CR-06 | Security (functions) | `supabase/functions/notify-new-event/index.ts:100-108`, `:81-92` | S4 | **Re-checked:** only `x-webhook-secret` is accepted, compared in constant time (SHA-256, then a byte-wise diff), and a missing `NOTIFY_WEBHOOK_SECRET` fails closed with 500. The fail-closed branch has no automated test (log: "a code-review item"); by inspection it is correct. | High | Fixed earlier – finding 19 / PRs #12 and #13 |
| CR-07 | Error handling | `src/ui/hooks/useCalendarGridViewModel.ts:21`, `:26-37`; `app/(tabs)/calendar.tsx:84-85` | E1 | **Re-checked:** `loadData` now has a `try`/`catch` with `loadError`, and the screen shows an error banner with Retry. | Low | Fixed earlier – finding 44 / PR #18 |
| CR-08 | Error handling | `src/model/map/nominatimLocationRepository.ts:12-28` | E3 | **Re-checked:** an `AbortController` with a 10 s timer, `Promise.race` against the abort, and both the timer and the listener cleared in `finally`. | Low | Fixed earlier – finding 45 / PR #18 |
| CR-09 | Error handling | 48 awaits outside any `try` in `src/ui/hooks` and `app/` (for example `app/(tabs)/associations.tsx:24`, `app/event-details/[id]/attendees.tsx:29`, `src/ui/hooks/useProfileViewModel.ts:38`) | E1 | **Suspected:** unhandled rejections, the class of findings 2 and 44. **Rejected:** see the CR-09 note below. | Low | False positive |
| CR-10 | Configuration | `src/model/db/supabaseClient.ts:6-16` | E4, T2 | Missing env keys fall back to `''`, and `createClient('', '')` throws `supabaseUrl is required.` (supabase-js 2.107.0, `dist/index.cjs:995`) when the module loads. A build without the keys therefore crashes at start-up in every mode, because `repositoryFactory` imports the Supabase repositories eagerly. The warning above it runs only in `__DEV__`, just before the crash. It is never executed in tests: `supabaseClient` is always replaced by a moduleNameMapper mock (`package.json:85-87`), and the file has 0/9 branches covered. | Medium | Open – deferred (fail with an explicit message; test the factory with `jest.isolateModules`) |
| CR-11 | Configuration | `src/model/db/repositoryFactory.ts:14`; `app/_layout.tsx:21`; `app/sign-in.tsx:21` | C3, T2 | The data source defaults to the **in-memory fake data** unless `EXPO_PUBLIC_USE_LOCAL_DATA` is exactly `'false'`. A production build that forgets the flag silently ships demo data, and `_layout` then skips the auth session. The flag is parsed in 3 places, and the Supabase branch of the factory is never selected in tests (3/6 branches covered). | Medium | Open – deferred (default to Supabase in release builds; read the flag in one module) |
| CR-12 | Correctness / duplication | `src/model/event/Event.ts:26-30`; `app/event-details/[id]/index.tsx:24-28`; `src/model/user/Price.ts:6-11` (dead) | C1 | Three price formatters. Card vs details: a donation or paid event with no amount shows "Free" on the card and "Donation"/"Paid" on details (finding 22, also seen in the app, screenshots 05/07). **New edge found here:** amount `0` shows "CHF 0.00" on the card (`Event.ts:27` tests `=== null`) but "Donation"/"Paid" on details (`:26` tests `!amount`). | Low | Open – deferred (finding 22, open; a spec question: what should "paid with no amount" show?) |
| CR-13 | Correctness / i18n | `src/ui/components/EventCard.tsx:20-21`, `:32`; `CalendarCard.tsx:17`; `ManageEventsScreen.tsx:21-22`; `useCalendarGridViewModel.ts:108`; `app/event-details/[id]/index.tsx:33`, `:39`; `app/(tabs)/calendar.tsx:48`, `:52` | C2, M3 | Dates are formatted in 12 ad-hoc `toLocale*` calls across 7 files, with the locale hard-coded (`'en'` in some, `'en-GB'` in others). Dates therefore stay English in all 6 locales. The finding 36 scan cannot see this, because the locale is an argument, not display text. | Low | Open – deferred (part of the R16 i18n work; one helper that takes `i18n.language`) |
| CR-14 | Dead code (files) | 27 files; see 3.2 | D1, D3 | **All 7 suspects in the brief are confirmed.** The stub files are 13 screens, 2 view models and 3 components; `Price.ts` and `EventAttributes.ts` have no importer. They inflate the coverage denominator (3.2), and the stub screens duplicate the names of the real routes in `app/` (two `EventDetailsScreen`s, for example). | Low | Open – deferred (deletion is a code change) |
| CR-15 | Dead code (symbols) | `useCalendarGridViewModel.ts:100-115` (`getGroupedEvents`); `eventRepository.ts:15`, `eventRepositorySupabase.ts:75`, `eventRepositoryLocal.ts:129` (`uploadEventImage`); `i18n.ts:40` (`changeLanguage`); `AppLanguage.ts:12` (`appLanguageFromTag`); `EventAttributes.ts:17` (`eventCategoryDisplayString`); plus the 5 unused imports from 3.1 | D1 | **All confirmed by grep.** Each has no caller outside its definition (and, for `uploadEventImage`, outside the repository interface). The view model uploads with `uploadImage` directly (`useAddEditEventViewModel.ts:224`). **The `changeLanguage` gap has a user-facing effect:** with no caller, the app has no in-app language picker, and the language comes only from the device (`i18n.ts:24-33`). Knip misses `getGroupedEvents` and `uploadEventImage` because they are an object member and an interface method. | Low | Open – deferred |
| CR-16 | Dependencies | `package.json:12`, `:16`, `:24`, `:26` | D2 | 4 dependencies are installed but unused: `expo-auth-session` is mentioned only in the TODO in `auth.ts:9`, and `expo-document-picker`, `expo-sharing` and `expo-web-browser` are not referenced. `expo-updates` and `expo-system-ui` are used in `app.json` but not listed. | Low | Open – deferred |
| CR-17 | Dependencies | `package.json:11` (`expo ~56.0.8`), `expo-router` | D2 | `npm audit --omit=dev` reports 1 critical, 15 high and 16 moderate vulnerabilities (3.4). Most are in the Expo build toolchain; one runtime path (`expo-router` → `decode-uri-component`) is reachable through deep-link URLs. | Medium | Open – deferred (the fix requires Expo SDK 58 and `expo-router@58`, a breaking upgrade, out of scope before the deadline) |
| CR-18 | Maintainability (layering, naming) | `app/settings/index.tsx:33`, `:50`, `:78`; `app/_layout.tsx:49`, `:54`; `useSignInViewModel.ts:52`, `:70`, `:95`; `useChangePasswordViewModel.ts:41`, `:47`, `:67`; `useResetPasswordViewModel.ts:72`, `:80`; `app/sign-in.tsx:18`; `src/model/authentication/auth.ts` | M1, M2 | **Layering:** auth and the delete-account function are called straight from screens and view models; the intended `auth.ts` abstraction is an unimplemented stub, and `app/sign-in.tsx` imports `userRepositoryLocal` directly, despite the factory's rule (`repositoryFactory.ts:5-6`). The consequence is that local-data mode still talks to Supabase Auth, and these paths can only be tested by mocking the client. **Naming:** `SubmitButton.tsx` exports `ActionButton`; `MapView.tsx` exports `MiniMap`; 8 components export both named and default. | Low | Open – deferred |
| CR-19 | Test gap (complexity) | `AddEditEventScreen.tsx:48` (17), `useAddEditAssociationViewModel.ts:67` (13) and `:149` (11), `app/profile/[userId].tsx:15` (11) | T1 | 4 of the 10 functions above the complexity threshold have **0%** coverage. | Low | Open – deferred |
| CR-20 | Test gap (server) | `supabase/functions/delete-account/index.ts:31-34`, `:36` | T3 | `removeFolder`: the nested-folder recursion (`:31-34`) is never exercised (S1–S5 use flat paths). A page of exactly 100 entries that are all folders returns `null` (`:36`) without re-listing, so entries after that page would be missed. The app only ever writes flat `users/<id>/<timestamp>.ext` (`userRepositorySupabase.ts:366`, `imageUpload.ts:24`), so neither case is reachable today. | Low | Open – deferred |
| CR-21 | Maintainability (duplication) | `src/ui/screens/admin/AddEditAssociationScreen.tsx:130-159`, `:208-242` vs `AddEditEventScreen.tsx:110-139`, `:322-356`; `app/(tabs)/associations.tsx` vs `app/(tabs)/index.tsx` | M4 | The largest code clones (3.3): the two admin form screens share 7 blocks of up to 35 lines, and the two list tabs share 4 blocks. A fix to one form does not reach the other. | Low | Open – deferred |

**CR-01 detail (privilege escalation):**
- **The policy:** `users_update_own_profile` is `FOR UPDATE USING (id = auth.uid())`, with no `WITH CHECK` and no column limits. A missing `WITH CHECK` defaults to the `USING` expression, so any column of one's own row can be changed, including `role` and `university_id`.
- **The probe:** run as a freshly signed-up student, a single self-update set `role = 'app_admin'` and moved the user to `cam.ac.uk`. `is_app_admin()` then returned `true`. Evidence: [evidence/code-review/rls-users-self-update-probe.txt](evidence/code-review/rls-users-self-update-probe.txt).
- **Impact:** that user can then create clubs and edit any club or event in the chosen university (policies of `008`).
- **Why no test caught it:** the R8 decision table covers `associations`, `events` and `event_attendees` only (`rlsPolicies.db.test.ts:39`), not `users`.

**CR-02 detail (self-accepted friend request):**
- **The policy:** `friend_requests_update` is `USING (requester_id = auth.uid() OR addressee_id = auth.uid())`, with no `WITH CHECK`, so the requester can set `status = 'accepted'` on their own outgoing request. The app's accept filters on `addressee_id = me` (`userRepositorySupabase.ts:234-239`), but the database doesn't enforce that.
- **The probe:** A sent a request, then accepted it as A. The status became `accepted`. Evidence: [evidence/code-review/rls-friend-request-self-accept-probe.txt](evidence/code-review/rls-friend-request-self-accept-probe.txt).
- **Impact:** a friendship without the addressee's consent. That defeats R2's lifecycle and R5's friends-only attendee names.
- **Why no test caught it:** the R2 state table runs through the repository, so it never sends this request.

**CR-09 detail (false positive):**
- **Why the suspicion was rejected:** postgrest-js 2.107.0 converts fetch failures into `{ data: null, error }` unless `throwOnError()` is used (`node_modules/@supabase/postgrest-js/dist/index.cjs:312`). The repositories map `{ error }` to `[]` or `null`, and `uploadImage` is fully wrapped in `try`. So these awaits don't reject in production.
- **The exception:** 7 of the 48 are native `ImagePicker` calls (for example `app/settings/manage-profile.tsx:27`, `useAddEditEventViewModel.ts:210`, `:215`). Whether those can reject was **not verified**, so the false-positive verdict covers the 41 Supabase-backed awaits only.
- **What it means for findings 2 and 44:** their tests inject rejections that the real client would convert. The fixes remain correct defensive handling, but the realistic trigger is narrower than a network failure. This is noted as a nuance to their severity.

**Checked with no issue found (security checklist):**
- **S6:** no `service_role` or other secret appears in `src/` or `app/`. The client reads only `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` and `EXPO_PUBLIC_USE_LOCAL_DATA`. `.env` is gitignored (`.gitignore:42`) and absent from all history (`git log --all -- .env` is empty, matching `log.md:196`). `service_role` is used only server-side in `supabase/functions/*`, as intended.
- **S1:** `push_tokens` has no `USING (true)` policy left (`007_fix_push_tokens.sql`, findings 14 and 15).
- **Storage policies:** pinned to `users/<uid>` and to managed clubs (`009_fix_storage_policies.sql:57-116`, finding 17).
- **Write policies:** pinned to the own university (`008_fix_admin_write_policies.sql`, findings 11 and 12).

## 5. Links between review and testing

### Review issues that should lead to tests or findings

| Issue | Proposed follow-up | Status |
|---|---|---|
| CR-01 | **Done in PR #19:** finding 46, `usersSelfUpdate.db.test.ts` U1–U9 (red then green), migration `010` (policy `WITH CHECK` plus an identity-column trigger instead of a column grant, because the app sends the full row). Originally proposed: a new finding (the next free number is 46). Add `users` UPDATE rows to the R8 decision table: own `role`, own `university_id` and another user's row; all must be denied, except own profile fields. Then fix test-first with a migration, either a `WITH CHECK` that pins `role` and `university_id`, or a column-level `GRANT UPDATE (display_name, …)`. **Also check production:** `select role, count(*) from users group by role`. | Done – PR #19, applied to production 29 Nov (screenshots 78–80) |
| CR-02 | **Done in PR #19:** finding 47, `friendRequestPolicies.db.test.ts` F1–F8, covering holes (a) insert-as-accepted and (b) party swap, both found while planning the fix; migration `010`. Originally proposed: a new finding. Add an R2/R8 DB case "the requester updates their own request to accepted → denied". Fix with a `WITH CHECK` that allows `accepted` only for the addressee. | Done – PR #19, applied to production 29 Nov (screenshots 78–80) |
| CR-10, CR-11 | A unit test of `repositoryFactory` and `supabaseClient` under `jest.isolateModules` with the env unset, set to `'false'` and set to garbage | Not done |
| CR-12 | Add the amount `0` partition to R1's EP table (`eventUtils.test.ts`) and to the finding 22 decision | Not done |
| CR-19, CR-20 | Tests for the 0%-covered complex functions; a nested-folder case S6 for `deleteAccountStorage.db.test.ts` | Not done |

### Findings this review's checklist would have caught earlier

- **Checklist S2 (`WITH CHECK` on every UPDATE/ALL policy):** findings 11 and 12. Their cause was `FOR ALL` policies with `USING` only (`requirements.md`, finding 11).
- **S1 (no `USING (true)` without `TO`):** finding 14.
- **S4 (functions authenticate their caller):** finding 19.
- **S5 (identical normalisation on every path):** findings 1 and 9.
- **E1 and E3:** findings 2, 44 and 45.
- **E2 (0-row writes reported as success):** finding 7. The `.eq(...)` filters returned `{ success: true }` on 0 rows.
- **C1 and duplication:** finding 22.
- **M3 and jscpd:** findings 36 and 37.

### Findings the review could not have caught

These needed execution or measurement:
- **25:** the DST/round-trip bug, found by a property test in Europe/Zurich.
- **35:** the frame budget, measured on CI only.
- **20:** the Expo limit of 100 recipients per request, which needs knowledge of the external API plus a probe.
- **40 and 41:** contrast ratios, which need computation.

## 6. Limitations

- **Single reviewer, AI-assisted.** The review was carried out with an AI coding assistant (Claude Code) under the author's direction. It hasn't been peer-reviewed: no second human checked the issues or the severities, and the severities are one person's judgement.
- **Sampling.** The manual inspection followed the checklist over the areas named in the brief. Files outside those areas, for example most components and the settings screens' UI, were read only as far as the tools pointed to them.
- **Tools are not in CI.** knip, jscpd, `npm audit` and the complexity script were run once by hand with `npx`, without being added to `package.json`. Nothing stops regressions, and the numbers are a snapshot at `4eb9f1d`.
- **Tool limits.**
  - knip doesn't understand Deno entry points or docblock-loaded environments (4 false positives), and misses unused object members and interface methods (CR-15 was found by grep).
  - jscpd counts token clones, not semantic duplication: the three price formatters (CR-12) are not token clones.
  - `npm audit` doesn't know which packages ship in the app bundle.
  - The complexity score ignores JSX conditionals' readability and treats `??` like an `if`.
- **Dynamic checks were local only.** CR-01 and CR-02 were confirmed on the local stack built from the migrations, in rolled-back transactions. Production was not queried by the review (by rule), so whether production was affected before the fix wasn't checked. After PR #19, K applied `010` to production on 29 Nov and verified the policies, the triggers and the absence of `app_admin` users (screenshots 78–80).
- **Nothing fixed during the review.** CR-01 and CR-02 were fixed afterwards (PR #19, with red/green evidence `evidence/cr01-cr02-red.txt` / `-green.txt`). Every remaining "Open" item is a recommendation; no before/after numbers exist for them.

## Appendix A: checklist

| ID | Item |
|---|---|
| **S1** | Every RLS policy names its role (`TO …`). No sensitive table has `USING (true)`. |
| **S2** | Every `UPDATE` or `FOR ALL` policy has a `WITH CHECK` that pins identity, ownership, privilege columns (`role`, `university_id`) and allowed state transitions, not just "it's my row". |
| **S3** | `SECURITY DEFINER` functions set `search_path`, and `EXECUTE` is granted minimally. |
| **S4** | Server functions authenticate the caller themselves, compare secrets in constant time and fail closed when configuration is missing. |
| **S5** | Identity inputs (e-mail, domain) are normalised identically (`lower`, `trim`) on every path. |
| **S6** | No service-role key or secret appears in client code or `EXPO_PUBLIC_*` variables; `.env` was never committed. |
| **S7** | Reads expose only the rows and columns that the requirement allows. |
| **E1** | Every `await` reachable from the UI is handled or provably non-throwing, and the user sees an error state. |
| **E2** | Repository results don't report errors or 0-row writes as success. |
| **E3** | Network calls have a timeout and can be cancelled; timers and listeners are cleaned up. |
| **E4** | Missing configuration fails with a clear message. |
| **C1** | One source of truth per formatting rule (price, date), and edge values (`null`, `0`) agree everywhere. |
| **C2** | Dates and times are formatted through the locale/i18n layer, not with hard-coded locales. |
| **C3** | Configuration flags are read once, and their defaults are safe for production. |
| **D1** | Every file and export has a caller or is an entry point. |
| **D2** | The dependencies listed are used, and the ones used are listed; known vulnerabilities are assessed. |
| **D3** | No stub or TODO files are on the build path. |
| **T1** | Functions with complexity above 10 have direct tests. |
| **T2** | Error and configuration branches are executed by at least one test. |
| **T3** | Edge cases in destructive server code (pagination, recursion, partial failure) are tested. |
| **M1** | The layering is UI → view model → repository → client, and the UI doesn't call the backend client directly. |
| **M2** | Naming is consistent (`useXViewModel`, `*RepositoryLocal` / `*RepositorySupabase`, file name = export name). |
| **M3** | User-visible text goes through i18n keys, and the keys are complete in every locale. |
| **M4** | Duplication stays low, and repeated UI blocks are extracted. |

## Appendix B: commands to reproduce

Run these at commit `4eb9f1d`, from the repository root.

**Git:** this machine's `/usr/bin/git` is blocked by an Xcode licence prompt, so read-only git was run through `/Library/Developer/CommandLineTools/usr/bin/git`.

```sh
# 3.1 strict type-check
npx tsc --noEmit --noUnusedLocals --noUnusedParameters -p tsconfig.json

# 3.2 dead code (no config file)
npx -y knip --no-progress

# 3.3 duplication
npx -y jscpd src app --min-tokens 50 --reporters console

# 3.4 dependency vulnerabilities (summary + per-package JSON)
npm audit --omit=dev
npm audit --omit=dev --json

# 3.5 complexity (threshold 10, top 15)
node scripts/review/complexity.js --top 15 --threshold 10

# coverage figures used in 3.2 / 3.5 come from the 29 Nov run
npm run test:coverage            # writes coverage/coverage-summary.json

# 4 CR-01 / CR-02 probes: LOCAL stack only (supabase start), each a single transaction ending in ROLLBACK.
# The SQL is reproduced in full at the top of each evidence file.
docker exec -i supabase_db_onCampus psql -U postgres -d postgres < probe.sql    # CR-01
docker exec -i supabase_db_onCampus psql -U postgres -d postgres < probe2.sql   # CR-02

# 4 supporting greps (examples)
grep -rn "getGroupedEvents\|uploadEventImage\|changeLanguage\|appLanguageFromTag\|eventCategoryDisplayString" src app __tests__
grep -rniE "service_role|SERVICE_ROLE|secret" src app app.json
grep -rhoE "process\.env\.[A-Z_]+" src app | sort | uniq -c
git log --all --oneline -- .env
```

**Package files:** `package.json` and `package-lock.json` were checked to be unchanged after these runs, with identical `shasum` before and after.
