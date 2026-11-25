# Mutation analysis (Stryker)

**Date:** 25 Nov. **Purpose:** an adequacy criterion beyond coverage. A line can be executed by a test that never checks its result; a mutant (a small, deliberate change to the code) shows whether the tests would notice. The mutation score is killed / (all mutants), where a timeout counts as killed. See `test-plan.md` (mutation score).

## Tool and how to run

- **Stryker 10.1.1** (`@stryker-mutator/core`, `@stryker-mutator/jest-runner`), config `stryker.config.json`, run with `npm run test:mutation`. Local only, not in CI (about 5 minutes; `ci.md`).
- **Setup:**
  - Jest runner, using the normal jest-expo unit tests from the `jest` key in `package.json`. The DB tests stay excluded.
  - `coverageAnalysis: "perTest"`: each mutant runs only the tests that cover it.
  - Stryker runs only the tests related to the mutated files (`findRelatedTests`): 485 tests in run 1, 520 in run 2, out of 495 and 530.
- **Reports:** HTML and JSON go to `reports/mutation/` (gitignored). The clear-text output of each run is in [evidence/stryker-run1.txt](evidence/stryker-run1.txt) and [evidence/stryker-run2.txt](evidence/stryker-run2.txt).

## Scope

**Mutated:** pure logic only, by file or by line range where the rest of the file is IO or UI wiring. 382 mutants.
- `src/model/event/Event.ts`: `formatEventPrice`, R1.
- `src/model/user/User.ts`: `sortUsers`.
- `src/model/user/UserPermissions.ts`: 0 mutants; see the tool limitation below.
- `src/model/notifications/notificationService.ts:37-47`: the payload guard, R12.
- `src/ui/navigation/authGate.ts`: R19 C9.
- `src/model/user/userRepositoryLocal.ts:198-304`: the friend-request logic and lists, R2.
- `src/ui/hooks/useCalendarGridViewModel.ts`: lines 11-24, 54-55, 61-62, 69-79, 84-88 and 93-107 (R4).
- `src/ui/hooks/useManageFriendsViewModel.ts:16-18`: `byName`.
- `app/(tabs)/index.tsx:69-78`: the Home search and "For You" filter, R3.
- The password-length checks: `useChangePasswordViewModel.ts:33`, `useResetPasswordViewModel.ts:64` and `useSignInViewModel.ts:45`.

**Not mutated:**
- **Dead code, which has no caller** (code-review notes; `getGroupedEvents` re-checked 25 Nov, R14: `grep` finds only its definition and its return): `Price.ts`, `eventCategoryDisplayString`, `appLanguageFromTag` and `getGroupedEvents`. These are code-review notes. R14's source reference points at `getGroupedEvents`.
- `passwordPolicy.ts`: a single numeric constant, and Stryker has no numeric-literal mutator.
- `*Supabase.ts`, `src/model/db/` and the storage, push-token and store modules: IO, covered at the DB level.
- The rest of the UI.

**Tool limitation: `UserPermissions.ts` yields 0 mutants.**
- **Why:** its object is declared `{ … } as const`. Stryker treats every `TSAsExpression` subtree as type-only and never mutates it (`@stryker-mutator/instrumenter`, `syntax-helpers.js`, `tsTypeAnnotationNodeTypes`). That includes the method bodies inside.
- **Decision:** the app code is not changed to suit the tool.
- **How its behaviour is covered:** the example-based tests in `__tests__/model/UserPermissions.test.ts`, which check every role, for `canAddAssociation` and for `canEditAssociation` with managed and unmanaged clubs. The database enforces the same rules (R8, `rlsPolicies.db.test.ts`).

## Results: run 1 → run 2

| File | Run 1 score | Run 2 score | Run 1 (killed / timeout / survived / no cov) | Run 2 (killed / timeout / survived / no cov) |
|---|---|---|---|---|
| `authGate.ts` | 100 | 100 | 20 / 0 / 0 / 0 | 20 / 0 / 0 / 0 |
| `User.ts` | 100 | 100 | 11 / 0 / 0 / 0 | 11 / 0 / 0 / 0 |
| `useResetPasswordViewModel.ts:64` | 100 | 100 | 6 / 0 / 0 / 0 | 6 / 0 / 0 / 0 |
| `notificationService.ts` (guard) | 97.06 | 97.06 | 33 / 0 / 1 / 0 | 33 / 0 / 1 / 0 |
| `Event.ts` | 84.62 | **100** | 10 / 1 / 2 / 0 | 12 / 1 / 0 / 0 |
| `useChangePasswordViewModel.ts:33` | 83.33 | **100** | 5 / 0 / 1 / 0 | 6 / 0 / 0 / 0 |
| `useSignInViewModel.ts:45` | 83.33 | **100** | 5 / 0 / 1 / 0 | 6 / 0 / 0 / 0 |
| `userRepositoryLocal.ts:198-304` | 76.62 | **92.04** | 153 / 1 / 32 / 15 | 184 / 1 / 14 / 2 |
| `app/(tabs)/index.tsx:69-78` | 70.83 | **100** | 15 / 2 / 7 / 0 | 20 / 4 / 0 / 0 |
| `useCalendarGridViewModel.ts` (ranges) | 40.00 | **98.33** | 19 / 5 / 32 / 4 | 54 / 5 / 0 / 1 |
| `useManageFriendsViewModel.ts:16-18` | 0 | 0 | 0 / 0 / 0 / 1 | 0 / 0 / 1 / 0 |
| `UserPermissions.ts` | n/a | n/a | 0 mutants (tool limitation) | 0 mutants |
| **All files** | **74.87** | **95.03** | 277 / 9 / 76 / 20 | 352 / 11 / 16 / 3 |

**Classification of the 96 surviving or no-coverage mutants from run 1:**
- **(a) a real test gap: 77,** all killed or detected in run 2.
- **(b) equivalent: 10.**
- **(b/c) unreachable because of finding 6: 8.**
- **(c) not worth killing: 1.**
- **Remaining in run 2:** 19, all class b, b/c or c. Every one is explained in the tables below.

**Targets** (`test-plan.md`: at least 70% overall, per file in scope, and for R1's `Event.ts`):
- **Overall:** met (95.03%).
- **`Event.ts`:** met (100%).
- **Per file:** met for every file except `useManageFriendsViewModel.ts:16-18`. That file has a single mutant, class (c), explained below: a defensive sort made redundant by both repositories.

## New tests (each written against specified behaviour)

| Test file | Requirement | What it checks |
|---|---|---|
| `__tests__/hooks/useCalendarGridViewModel.test.ts` (new) | **R4** | **Grid property** (fast-check, 200 runs over year 1990–2100 × month): starts on Monday, whole weeks (≤ 6), consecutive days, every day of the month once.<br>**BVA:** February 2027 (starts on a Monday), February 2028 (leap year), February 2026 (starts on a Sunday), May 2026 (ends on a Sunday).<br>**Events for a day:** exactly that day's events, enrolled first (another year, month or day and an invalid date excluded).<br>**Enrolled-day marker;** month navigation across the year boundary. |
| `__tests__/screens/HomeScreen.test.tsx` (3 added) | **R3** | A query that matches only the category, in any case.<br>"For You": enrolled first, then subscribed-club events, no duplicates, nothing unrelated.<br>"For You" plus a query. |
| `__tests__/model/userRepositoryLocal.friends.test.ts` (new) | **R2**, friend lists | No accept or decline once accepted; status for yourself or when signed out.<br>Friends list: only your own, by name, no entry for a deleted user.<br>Incoming requests: only those addressed to you, by name, none from a deleted user, none when signed out.<br>Search: empty or whitespace gives nothing; case-insensitive; trims; never yourself; by name.<br>The public profile's mutual-friends count. |
| `__tests__/hooks/useChangePasswordViewModel.test.ts` (2 added) | **R11** | Password length boundary: 5 characters rejected (no Supabase call); exactly 6 accepted (the change proceeds). |
| `__tests__/screens/SignInScreen.test.tsx` (2 added) | password policy (shared with R11/R19) | Sign-up length boundary: 5 characters rejected; exactly 6 passes the length check (the next check, confirmation, is reached). |
| `__tests__/model/eventUtils.test.ts` (1 added) | **R1** | The "free with an amount" partition: `free` and 10 → "Free". |
| `__tests__/hooks/useManageFriendsViewModel.test.ts` (1 added) | friends list | Two friends made in reverse order are shown alphabetically. |

**None of the new tests failed on the current code,** so no new defect came from them. The one new finding of this task, finding 22, came from comparing the two price formatters.

## Notes

- **A correction to my run 1 report about `Event.ts`.** The two survivors were `price_type === 'free'` → `false` and `'free'` → `""`, not the "Free" text, which was already asserted. They survived because every `free` test also had a null amount. The missing case was R1's "free with an amount" partition, now tested.
- **A test-writing pitfall that Stryker exposed.** Jest's `toEqual` ignores `undefined` array items, so `expect([undefined]).toEqual([])` passes. My first "deleted friend is not listed" test used `toEqual([])` and let the `.filter(!!u)` mutant survive.
  - The new tests now use `toHaveLength(0)` or `toStrictEqual([])`. After that, both mutants (`userRepositoryLocal.ts:269` and `:283`) are killed.
  - Run 2 was taken after this fix.
- **Finding 22** (the two price formatters disagree on 8 inputs) came from this task's scoping and is recorded in `requirements.md`.
- **Equivalent mutants are expected.** 100% isn't a realistic target; that's why the plan's bar is 70%.

## Per-mutant classification (run 1 survivors and no-coverage)

Class: **a** = a real test gap, killed by a new test; **b** = equivalent (no input can change behaviour); **c** = not worth killing (the reason is given); **b/c** = unreachable because of a known finding.

### `src/model/user/userRepositoryLocal.ts`

| file:line | Mutator | Original → mutant | Class | Action |
|---|---|---|---|---|
| userRepositoryLocal.ts:211 | ConditionalExpression | `existing.status === 'accepted'` → `false` | b | Equivalent: without the early return an accepted record falls through: `requesterId === userId` re-sets `accepted` (no change), otherwise nothing changes; success either way. |
| userRepositoryLocal.ts:211 | StringLiteral | `'accepted'` → `""` | b | Equivalent: without the early return an accepted record falls through: `requesterId === userId` re-sets `accepted` (no change), otherwise nothing changes; success either way. |
| userRepositoryLocal.ts:214 | NoCoverage BlockStatement | `{ …` → `{}` | b/c | Unreachable `declined` state (finding 6): `declineFriendRequest` deletes the record, so no record is ever `declined`; not a test gap. |
| userRepositoryLocal.ts:214 | ConditionalExpression | `existing.status === 'declined'` → `true` | b/c | Unreachable `declined` state (finding 6): `declineFriendRequest` deletes the record, so no record is ever `declined`; not a test gap. |
| userRepositoryLocal.ts:214 | ConditionalExpression | `existing.status === 'declined'` → `false` | b/c | Unreachable `declined` state (finding 6): `declineFriendRequest` deletes the record, so no record is ever `declined`; not a test gap. |
| userRepositoryLocal.ts:214 | EqualityOperator | `existing.status === 'declined'` → `existing.status !== 'declined'` | b/c | Unreachable `declined` state (finding 6): `declineFriendRequest` deletes the record, so no record is ever `declined`; not a test gap. |
| userRepositoryLocal.ts:214 | StringLiteral | `'declined'` → `""` | b/c | Unreachable `declined` state (finding 6): `declineFriendRequest` deletes the record, so no record is ever `declined`; not a test gap. |
| userRepositoryLocal.ts:215 | NoCoverage StringLiteral | `'pending'` → `""` | b/c | Unreachable `declined` state (finding 6): `declineFriendRequest` deletes the record, so no record is ever `declined`; not a test gap. |
| userRepositoryLocal.ts:223 | ConditionalExpression | `record.status !== 'pending'` → `false` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:234 | ConditionalExpression | `record.status !== 'pending'` → `false` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:255 | NoCoverage StringLiteral | `'none'` → `""` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:255 | ConditionalExpression | `!currentUserId \|\| currentUserId === userId` → `false` | b | Equivalent: the guard is a shortcut. For yourself or when signed out, the record lookup finds nothing (send rejects self-requests; no record has a null id) and returns "none" anyway. Both cases are tested. |
| userRepositoryLocal.ts:255 | LogicalOperator | `!currentUserId \|\| currentUserId === userId` → `!currentUserId && currentUserId === userId` | b | Equivalent: the guard is a shortcut. For yourself or when signed out, the record lookup finds nothing (send rejects self-requests; no record has a null id) and returns "none" anyway. Both cases are tested. |
| userRepositoryLocal.ts:255 | ConditionalExpression | `currentUserId === userId` → `false` | b | Equivalent: the guard is a shortcut. For yourself or when signed out, the record lookup finds nothing (send rejects self-requests; no record has a null id) and returns "none" anyway. Both cases are tested. |
| userRepositoryLocal.ts:257 | ConditionalExpression | `record.status === 'declined'` → `false` | b/c | Unreachable `declined` state (finding 6): `declineFriendRequest` deletes the record, so no record is ever `declined`; not a test gap. |
| userRepositoryLocal.ts:257 | StringLiteral | `'declined'` → `""` | b/c | Unreachable `declined` state (finding 6): `declineFriendRequest` deletes the record, so no record is ever `declined`; not a test gap. |
| userRepositoryLocal.ts:263 | ArrayDeclaration | `[]` → `["Stryker was here"]` | b | Equivalent: the bogus id resolves to `undefined` in `users.get` and the `!!u` filter removes it. |
| userRepositoryLocal.ts:267 | ConditionalExpression | `record.addresseeId === userId` → `true` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:269 | MethodExpression | `friendIds …` → `friendIds.map(id => users.get(id)).filter((u): u is User => !!u)` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:269 | MethodExpression | `friendIds …` → `friendIds.map(id => users.get(id))` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:272 | ArrowFunction | `(a, b) => a.display_name.localeCompare(b.display_name)` → `() => undefined` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:276 | NoCoverage ArrayDeclaration | `[]` → `["Stryker was here"]` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:276 | ConditionalExpression | `!currentUserId` → `false` | b | Equivalent: signed out, no record has `addresseeId === null`, so the loop returns [] anyway (tested). |
| userRepositoryLocal.ts:277 | ArrayDeclaration | `[]` → `["Stryker was here"]` | b | Equivalent: the bogus id resolves to `undefined` in `users.get` and the `!!u` filter removes it. |
| userRepositoryLocal.ts:279 | ConditionalExpression | `record.status === 'pending' && record.addresseeId === currentUserId` → `true` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:279 | LogicalOperator | `record.status === 'pending' && record.addresseeId === currentUserId` → `record.status === 'pending' \|\| record.addresseeId === currentUserId` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:279 | ConditionalExpression | `record.status === 'pending'` → `true` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:279 | ConditionalExpression | `record.addresseeId === currentUserId` → `true` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:283 | MethodExpression | `requesterIds …` → `requesterIds.map(id => users.get(id)).filter((u): u is User => !!u)` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:283 | MethodExpression | `requesterIds …` → `requesterIds.map(id => users.get(id))` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:286 | ArrowFunction | `(a, b) => a.display_name.localeCompare(b.display_name)` → `() => undefined` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:290 | MethodExpression | `query.toLowerCase().trim()` → `query.toLowerCase()` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:291 | NoCoverage ArrayDeclaration | `[]` → `["Stryker was here"]` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:291 | ConditionalExpression | `!q` → `false` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:292 | MethodExpression | `[...users.values()] …` → `[...users.values()].filter(u => u.id !== currentUserId && u.display_na` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:293 | ConditionalExpression | `u.id !== currentUserId` → `true` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:294 | ArrowFunction | `(a, b) => a.display_name.localeCompare(b.display_name)` → `() => undefined` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:297 | NoCoverage BlockStatement | `{ …` → `{}` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:298 | NoCoverage ConditionalExpression | `!currentUserId \|\| currentUserId === userId` → `true` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:298 | NoCoverage ConditionalExpression | `!currentUserId \|\| currentUserId === userId` → `false` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:298 | NoCoverage LogicalOperator | `!currentUserId \|\| currentUserId === userId` → `!currentUserId && currentUserId === userId` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:298 | NoCoverage BooleanLiteral | `!currentUserId` → `currentUserId` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:298 | NoCoverage ConditionalExpression | `currentUserId === userId` → `false` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:298 | NoCoverage EqualityOperator | `currentUserId === userId` → `currentUserId !== userId` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:301 | NoCoverage ArrowFunction | `(u) => u.id` → `() => undefined` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:302 | NoCoverage MethodExpression | `mine.filter((u) => theirIds.has(u.id))` → `mine` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |
| userRepositoryLocal.ts:302 | NoCoverage ArrowFunction | `(u) => theirIds.has(u.id)` → `() => undefined` | a | Killed in run 2 by `userRepositoryLocal.friends.test.ts` (R2 / friend lists) |

### `src/ui/hooks/useCalendarGridViewModel.ts`

| file:line | Mutator | Original → mutant | Class | Action |
|---|---|---|---|---|
| useCalendarGridViewModel.ts:15 | NoCoverage BlockStatement | `{ …` → `{}` | b | Equivalent (unreachable): `new Date(string)` never throws; an invalid string gives NaN, handled by `isNaN` on the line before. |
| useCalendarGridViewModel.ts:21 | ConditionalExpression | `a.getFullYear() === b.getFullYear() && …` → `true` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:21 | LogicalOperator | `a.getFullYear() === b.getFullYear() && …` → `a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() \` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:21 | ConditionalExpression | `a.getFullYear() === b.getFullYear() && …` → `true` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:21 | LogicalOperator | `a.getFullYear() === b.getFullYear() && …` → `a.getFullYear() === b.getFullYear() \|\| a.getMonth() === b.getMonth()` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:21 | ConditionalExpression | `a.getFullYear() === b.getFullYear()` → `true` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:22 | ConditionalExpression | `a.getMonth() === b.getMonth()` → `true` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:23 | ConditionalExpression | `a.getDate() === b.getDate()` → `true` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:70 | MethodExpression | `events …` → `events.filter(e => { const d = parseEventDate(e.start_date); return d ` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:70 | MethodExpression | `events …` → `events` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:73 | NoCoverage BooleanLiteral | `false` → `true` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:75 | NoCoverage BlockStatement | `{ …` → `{}` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:78 | NoCoverage ArithmeticOperator | `aE - bE` → `aE + bE` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:84 | ArrowFunction | `(date: Date): boolean => …` → `() => undefined` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:85 | MethodExpression | `events.some((e) => { …` → `events.every(e => { const d = parseEventDate(e.start_date); return d &` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:85 | BlockStatement | `{ …` → `{}` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:87 | ConditionalExpression | `d && sameDay(d, date) && enrolledEventIds.includes(e.id)` → `true` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:87 | ConditionalExpression | `d && sameDay(d, date) && enrolledEventIds.includes(e.id)` → `false` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:87 | LogicalOperator | `d && sameDay(d, date) && enrolledEventIds.includes(e.id)` → `d && sameDay(d, date) \|\| enrolledEventIds.includes(e.id)` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:87 | ConditionalExpression | `d && sameDay(d, date)` → `true` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:87 | LogicalOperator | `d && sameDay(d, date)` → `d \|\| sameDay(d, date)` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:94 | ArithmeticOperator | `firstOfMonth.getDay() + 6` → `firstOfMonth.getDay() - 6` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:95 | ArithmeticOperator | `cm.month + 1` → `cm.month - 1` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:97 | ArithmeticOperator | `startOffset - 1` → `startOffset + 1` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:97 | ConditionalExpression | `i >= 0` → `false` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:97 | EqualityOperator | `i >= 0` → `i > 0` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:97 | BlockStatement | `{ …` → `{}` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:98 | UnaryOperator | `-i` → `+i` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:100 | EqualityOperator | `i <= daysInMonth` → `i < daysInMonth` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:103 | ArithmeticOperator | `7 - (days.length % 7)` → `7 + days.length % 7` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:103 | ArithmeticOperator | `days.length % 7` → `days.length * 7` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:103 | ArithmeticOperator | `(7 - (days.length % 7)) % 7` → `(7 - days.length % 7) * 7` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:104 | ConditionalExpression | `i <= remaining` → `false` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:104 | EqualityOperator | `i <= remaining` → `i < remaining` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:104 | BlockStatement | `{ …` → `{}` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |
| useCalendarGridViewModel.ts:105 | ArithmeticOperator | `cm.month + 1` → `cm.month - 1` | a | Killed in run 2 by `useCalendarGridViewModel.test.ts` (R4) |

### `src/ui/hooks/useManageFriendsViewModel.ts`

| file:line | Mutator | Original → mutant | Class | Action |
|---|---|---|---|---|
| useManageFriendsViewModel.ts:16 | NoCoverage BlockStatement | `{ …` → `{}` | c | Redundant defensive sort: both repositories already return friends by name (`userRepositoryLocal.ts:272`, `userRepositorySupabase.ts:295` `.order('display_name')`). Killing it would need a stubbed repository returning an order no real one produces; the user-visible order is tested ("friends list: two friends ... alphabetically"). |

### `app/(tabs)/index.tsx`

| file:line | Mutator | Original → mutant | Class | Action |
|---|---|---|---|---|
| index.tsx:71 | MethodExpression | `e.category.toLowerCase()` → `e.category.toUpperCase()` | a | Killed in run 2 by `HomeScreen.test.tsx` (R3) |
| index.tsx:73 | MethodExpression | `events.filter(matchesQuery)` → `events` | a | Killed in run 2 by `HomeScreen.test.tsx` (R3) |
| index.tsx:74 | ArrowFunction | `(e) => enrolledEventIds.includes(e.id)` → `() => undefined` | a | Killed in run 2 by `HomeScreen.test.tsx` (R3) |
| index.tsx:76 | ArrowFunction | `(e) => !enrolledEventIds.includes(e.id) && subscribedAssociationIds.in` → `() => undefined` | a | Killed in run 2 by `HomeScreen.test.tsx` (R3) |
| index.tsx:76 | ConditionalExpression | `!enrolledEventIds.includes(e.id) && subscribedAssociationIds.includes(` → `false` | a | Killed in run 2 by `HomeScreen.test.tsx` (R3) |
| index.tsx:76 | BooleanLiteral | `!enrolledEventIds.includes(e.id)` → `enrolledEventIds.includes(e.id)` | a | Killed in run 2 by `HomeScreen.test.tsx` (R3) |
| index.tsx:78 | ArrayDeclaration | `[...enrolled, ...fromSubscribed]` → `[]` | a | Killed in run 2 by `HomeScreen.test.tsx` (R3) |

### `src/model/event/Event.ts`

| file:line | Mutator | Original → mutant | Class | Action |
|---|---|---|---|---|
| Event.ts:27 | ConditionalExpression | `event.price_type === 'free'` → `false` | a | Killed in run 2 by `eventUtils.test.ts` (R1) |
| Event.ts:27 | StringLiteral | `'free'` → `""` | a | Killed in run 2 by `eventUtils.test.ts` (R1) |

### `src/model/notifications/notificationService.ts`

| file:line | Mutator | Original → mutant | Class | Action |
|---|---|---|---|---|
| notificationService.ts:41 | ConditionalExpression | `typeof d.type === 'string'` → `true` | b | Equivalent: `NOTIFICATION_TYPES.includes(d.type)` (SameValueZero against strings only) already rejects any non-string `type`; the `typeof` check only narrows the TypeScript type. |

### `src/ui/hooks/useChangePasswordViewModel.ts`

| file:line | Mutator | Original → mutant | Class | Action |
|---|---|---|---|---|
| useChangePasswordViewModel.ts:33 | EqualityOperator | `newPassword.length < MIN_PASSWORD_LENGTH` → `newPassword.length <= MIN_PASSWORD_LENGTH` | a | Killed in run 2 by `useChangePasswordViewModel.test.ts` (R11) |

### `src/ui/hooks/useSignInViewModel.ts`

| file:line | Mutator | Original → mutant | Class | Action |
|---|---|---|---|---|
| useSignInViewModel.ts:45 | EqualityOperator | `password.length < MIN_PASSWORD_LENGTH` → `password.length <= MIN_PASSWORD_LENGTH` | a | Killed in run 2 by `SignInScreen.test.tsx` (password policy) |

## Run 3 (25 Nov): the R6 and R15 GREEN code

**Scope added:** `src/ui/hooks/eventFormDates.ts` (new pure module), and these ranges of `src/ui/hooks/useAddEditEventViewModel.ts`:
- `94-100`: unmount cleanup;
- `110-118`: the edit load;
- `148-185`: the location search;
- `233-273`: `submit` validation.

That gives 591 mutants in total.

**Environment fix:** the Europe/Zurich test environment (`test-utils/jestEnvironmentEuropeZurich.js`) is wrapped with Stryker's `mixinJestEnvironment`. Without it, Stryker's initial run stops with "Missing coverage results" for the round-trip file. Outside Stryker the mixin is inert (coverage analysis is `off`). Evidence: [evidence/stryker-run3.txt](evidence/stryker-run3.txt).

| File | First pass (before gap tests) | Final run 3 | Killed / timeout / survived / no cov (final) |
|---|---|---|---|
| `eventFormDates.ts` | 79.17 | **93.06** | 67 / 0 / 5 / 0 |
| `useAddEditEventViewModel.ts` (ranges) | 75.18 | **94.16** | 128 / 1 / 8 / 0 |
| all other files (unchanged since run 2) | – | same as run 2 | – |
| **All files** | 88.49 | **94.59** | 547 / 12 / 29 / 3 |

**The 49 first-pass survivors in the new scope:**
- **36 were real gaps (c),** killed by new tests in new describe blocks (now class a):
  - **valid input is saved as typed:** prices `25`, `12.50`, `12,5`, `' 12.50 '` and a donation `5`; a valid end time;
  - **refusals:** a price with trailing letters (`12abc`), and a date with a trailing space, both refused with a field error;
  - **free events:** a free event ignores a leftover invalid amount;
  - **errors clear and are non-empty** once the form is fixed;
  - **edit mode:** changing only the start date, only the end date or only the end time saves the change; an untouched end in the 25 Oct fold keeps its instant;
  - **location search:**
    - the field keeps the typed text, and the request is sent trimmed;
    - a request deferred by the gap starts exactly when the 1000 ms gap ends (this kills `now - last` → `now + last`, which would spin through 0 ms timers);
    - the searching state shows while a request is in flight, and a short query ends it;
    - a slow response from before a short query can't overwrite the next query's results (this kills `++`/`--` on the request id).
- **12 are equivalent (b):**
  - **`eventFormDates.ts:21`** (4: removing the year, month or day check, or `||` → `&&` between year and month). An impossible day always changes at least two of year, month and day: an overflow day changes the day and the month, and month 13 or 00 changes the month and the year. So any two of the three checks are enough.
  - **`useAddEditEventViewModel.ts:97`** (`mountedRef = false` → `true` on unmount): a late result would only call `setState` on an unmounted component, which React 18 ignores. Nothing observable changes, because the debounce itself is cleared (tested).
  - **`:98` and `:175`** (`if (debounceRef.current)` → `true`): `clearTimeout(null)` does nothing.
  - **`:100`** (deps `[]` → `['Stryker was here']`): a constant dependency still runs the effect once.
  - **`:152`** (`last !== null` → `true`): for the first request, `now - null` equals `now`, far above 1000 ms.
  - **`:254`** (`endDateRaw || endTimeRaw` → `true`, or `&&`): with both fields empty, `buildISO('', '')` is null, and every case with exactly one field filled is rejected by the next check anyway.
  - **`:259`** (`hasError = true` → `false` for a bad start): the next line also returns when `!startISO`.
- **1 is an open spec question:** `eventFormDates.ts:52` (`!s` → `false`). A paid or donation event with an **empty** amount is saved with no price (`null`), as before; the mutant would refuse it instead. Which is right is the same spec question as **finding 22** (should "paid with no amount" be allowed at all?), so it's not pinned by a test.

**Proofs that two specific tests catch what they claim:** a temporary mutant, then a restore, with outputs in `evidence/r6-r15-green.txt`.
- **The finding 25 block:** with `formatLocalDate` set back to UTC, all 3 fail; restored, all 3 pass.
- **The stale-response test, after its approved timing edit:** with the request-id guard removed, it fails (Lauterbrunnen overwrites the suggestions); restored, it passes.

## Scope change (25 Nov, R14): the Home filter
The Home filter was extracted unchanged from `app/(tabs)/index.tsx:68-79` into `src/ui/hooks/filterHomeEvents.ts`, so it can be timed on its own (R14). `stryker.config.json` now mutates the new file instead of the old line range.

**Result:** `npx stryker run --mutate src/ui/hooks/filterHomeEvents.ts` gives **100%** (25 mutants: 20 killed, 5 timeouts, 0 survived), the same as run 2's 100% for `index.tsx:69-78` (24 mutants). The one extra mutant comes from the function's own declaration.

## Run 4 (25 Nov): the calendar day index (finding 35)
**Scope:** `src/ui/hooks/calendarDayIndex.ts` (new: `parseEventDate` moved there, plus `dayKey` and `buildDayIndex`) and `useCalendarGridViewModel.ts:40-41, 47-48, 56-56, 59-65, 70-70, 75-89`. These replace the old ranges `11-24, 54-55, 61-62, 69-79, 84-88, 93-107`, which the edit moved. `stryker.config.json` is updated.

**Result** (`npx stryker run --mutate <those entries>`): **98.28%** (58 mutants: 51 killed, 6 timeouts, 0 survived, 1 no coverage).
- `useCalendarGridViewModel.ts` ranges: 100%.
- `calendarDayIndex.ts`: 94.44%. The one uncovered mutant is the `catch` block in `parseEventDate` (`:12`), class **(b) equivalent**: `new Date(string)` never throws. It's the same mutant that was classified (b) at the old `useCalendarGridViewModel.ts:15` in run 2.

No class (c) gaps, so no new tests were needed. The differential properties (UTC and Europe/Zurich) and the helper unit tests are part of the killing set.

