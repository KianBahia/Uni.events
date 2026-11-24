# State-transition model: friend requests (R2)

- **Requirement:** [R2](requirements.md) (priority H).
- **Plan row:** [test-plan.md §2](test-plan.md#2-plan).
- **Implementations modelled:**
  - `src/model/user/userRepositoryLocal.ts:198-260`: the in-memory fake, used by the app by default and in CI.
  - `src/model/user/userRepositorySupabase.ts:190-275`: the production implementation.
  - `supabase/migrations/005_friend_requests.sql`: the table, with one row per (requester, addressee), status `pending | accepted | declined`, `requester <> addressee`.
- **Tests:**
  - Table data: [`test-utils/friendRequestStt.table.ts`](../../test-utils/friendRequestStt.table.ts).
  - Runner against the fake: [`__tests__/model/friendRequestStateMachine.test.ts`](../../__tests__/model/friendRequestStateMachine.test.ts).

## Test oracle

The oracle is requirement R2, not the code. Each cell below records whether R2 and the local code agree. In a few cells R2 says nothing; there, the expected outcome was taken from the code, and the cell gives the reason that is acceptable.

## States

States describe a pair of users (A, B). A is always the actor of the events. The state is observed through `getFriendshipStatus` from both sides.

| State | Meaning | A sees | B sees | Stored data |
|---|---|---|---|---|
| S0 | no relationship | `none` | `none` | no row |
| S1 | A has requested B | `pending_sent` | `pending_received` | row A→B, `pending` |
| S2 | B has requested A | `pending_received` | `pending_sent` | row B→A, `pending` |
| S3 | friends | `friends` | `friends` | one row (either direction), `accepted` |

The schema also allows `declined`, but neither implementation ever writes it: declining deletes the row ([requirements.md finding 6](requirements.md#6-findings-during-analysis)). It is therefore not a reachable state and is left out of the model.

## Events

| ID | Event | Call (logged in as) |
|---|---|---|
| E1 | A sends a request to B | `sendFriendRequest(B)` (A) |
| E2 | B sends a request to A (reverse) | `sendFriendRequest(A)` (B) |
| E3 | A accepts B's request | `acceptFriendRequest(B)` (A) |
| E4 | A declines B's request | `declineFriendRequest(B)` (A) |
| E5 | A removes B as a friend | `removeFriend(B)` (A) |
| I1 | A sends a request to self | `sendFriendRequest(A)` (A) |
| I2–I5 | Any action while logged out: send, accept, decline, remove | same calls, nobody logged in |

## Valid transitions

```mermaid
stateDiagram-v2
    S0: S0 none
    S1: S1 A→B pending
    S2: S2 B→A pending
    S3: S3 friends
    [*] --> S0
    S0 --> S1: E1 A sends
    S0 --> S2: E2 B sends
    S1 --> S3: E2 B sends (auto-accept)
    S2 --> S3: E1 A sends (auto-accept)
    S2 --> S3: E3 A accepts
    S2 --> S0: E4 A declines
    S3 --> S0: E5 A removes
```

Self-loops (repeat send, send while friends) and rejected events are omitted from the diagram. They are in the table.

## State × event table

**How to read the table:**
- **Next state:** the outcome. "rejected (reason)" means the call returns `{ success: false }` and the state is unchanged.
- **Derived from:** lines in `userRepositoryLocal.ts`.
- **R2 vs code:** whether requirement R2 states this outcome. "R2 silent" means it doesn't, and the expected value comes from the code.
- **Supabase:** whether `userRepositorySupabase.ts` behaves the same; ⚠ marks a difference.

| Cell | Start | Event | Next state | Derived from | R2 vs code | Supabase | Local Supabase (measured 24 Nov) |
|---|---|---|---|---|---|---|---|
| S0-E1 | S0 | E1 A sends | S1 | 203-209 (new pending row) | Agree | Same (196-201) | ✓ |
| S0-E2 | S0 | E2 B sends | S2 | 203-209 | Agree | Same | ✓ |
| S0-E3 | S0 | E3 A accepts | rejected (no pending request) | 222-224 | Agree ("accept with no pending request is rejected") | ⚠ Returns success, no-op (228-238: update matches 0 rows) | ✗ `{success: true}`, no change: `it.failing` (finding 7) |
| S0-E4 | S0 | E4 A declines | rejected (no pending request) | 232-235 | R2 silent on decline. Expected taken from code, by analogy with accept: a decline with nothing to decline is an invalid event, so rejecting it is consistent with R2's intent | ⚠ Returns success, no-op (241-251) | ✗ `{success: true}`, no change: `it.failing` (finding 7) |
| S0-E5 | S0 | E5 A removes | rejected (not friends) | 245-247 | Agree ("removing a non-friend is rejected") | ⚠ Returns success, no-op (254-265) | ✗ `{success: true}`, no change: `it.failing` (finding 7) |
| S1-E1 | S1 | E1 A sends again | S1 (success, idempotent) | 202, 211-217: existing row from A, not accepted/declined, falls through | R2 silent. Taken from code: a repeated send changes nothing and harms nothing, and the UI can retry safely | Same (225) | ✓ |
| S1-E2 | S1 | E2 B sends | S3 (auto-accept) | 212-213 | Agree ("a mutual request auto-accepts") | Same (206-213) | ✓ |
| S1-E3 | S1 | E3 A accepts | rejected (no pending request) | 222-224: looks for a B→A row; only A→B exists | Agree: there is no incoming request for A to accept | ⚠ Returns success, no-op | ✗ `{success: true}`, no change: `it.failing` (finding 7) |
| S1-E4 | S1 | E4 A declines | rejected (no pending request) | 232-235 | R2 silent on decline (as S0-E4) | ⚠ Returns success, no-op | ✗ `{success: true}`, no change: `it.failing` (finding 7) |
| S1-E5 | S1 | E5 A removes | rejected (not friends) | 246-247: row is `pending` | Agree | ⚠ Returns success, no-op (`.eq('status','accepted')`) | ✗ `{success: true}`, no change: `it.failing` (finding 7) |
| S2-E1 | S2 | E1 A sends | S3 (auto-accept) | 212-213 | Agree ("a mutual request auto-accepts") | Same | ✓ |
| S2-E2 | S2 | E2 B sends again | S2 (success, idempotent) | 211-217 | R2 silent (as S1-E1) | Same | ✓ |
| S2-E3 | S2 | E3 A accepts | S3 | 222, 226 | Agree | Same (228-238) | ✓ |
| S2-E4 | S2 | E4 A declines | S0 (row deleted) | 237 | Agree ("decline → none") | Same (241-251) | ✓ |
| S2-E5 | S2 | E5 A removes | rejected (not friends) | 246-247 | Agree | ⚠ Returns success, no-op | ✗ `{success: true}`, no change: `it.failing` (finding 7) |
| S3-E1 | S3 | E1 A sends | S3 (success, no-op) | 211 | R2 silent. Taken from code: sending to an existing friend is harmless, and success avoids a confusing error in the UI | Same (204) | ✓ |
| S3-E2 | S3 | E2 B sends | S3 (success, no-op) | 211 | R2 silent (as S3-E1) | Same | ✓ |
| S3-E3 | S3 | E3 A accepts | rejected (no pending request) | 223-224: row is `accepted` | Agree | ⚠ Returns success, no-op | ✗ `{success: true}`, no change: `it.failing` (finding 7) |
| S3-E4 | S3 | E4 A declines | rejected (no pending request) | 234-235 | R2 silent on decline (as S0-E4) | ⚠ Returns success, no-op | ✗ `{success: true}`, no change: `it.failing` (finding 7) |
| S3-E5 | S3 | E5 A removes | S0 (row deleted) | 249-250 | Agree ("remove → none") | Same (254-265) | ✓ |

### Invalid events

Each invalid event is applied from a state where the same action would otherwise succeed. A rejection therefore proves the guard works, not just that there was nothing to act on.

| Cell | Start | Event | Next state | Derived from | R2 vs code | Supabase | Local Supabase (measured 24 Nov) |
|---|---|---|---|---|---|---|---|
| I1 | S0 | A sends to self | rejected ("Cannot friend yourself") | 200 | Agree ("requests to self are rejected") | Same message (193). The DB check `requester_id <> addressee_id` is a second guard | ✓ |
| I2 | S0 | logged out: send | rejected (not logged in) | 199 | Agree (invalid event) | ⚠ Different message: `'Not authenticated'` vs `'No user is currently logged in'` (192) | ✓ rejected ('Not authenticated') |
| I3 | S2 | logged out: accept | rejected (not logged in) | 221 | Agree | ⚠ Different message (230) | ✓ rejected ('Not authenticated') |
| I4 | S2 | logged out: decline | rejected (not logged in) | 231 | Agree | ⚠ Different message (243) | ✓ rejected ('Not authenticated') |
| I5 | S3 | logged out: remove | rejected (not logged in) | 242 | Agree | ⚠ Different message (256) | ✓ rejected ('Not authenticated') |

## Results and adequacy

- **Size:** 4 states × 5 events = 20 cells, plus 5 invalid-event rows, for **25 cells**.
- **Tests:** 25 tests, one per cell, plus 1 guard test that fails if the table loses a cell or gains a duplicate.
- **Assertions per test:** the call result (success, or the exact rejection message), and the resulting state as seen by A and by B.
- **Adequacy criterion** ([test-plan.md](test-plan.md)): every state × event pair has a test. **Met**, with all 25 passing against `userRepositoryLocal` on 24 Nov.
- **R2 coverage:** 18 cells agree with an explicit clause of R2. In 7 cells R2 is silent: S1-E1, S2-E2, S3-E1, S3-E2 (repeat send, or send while friends) and S0-E4, S1-E4, S3-E4 (decline with nothing to decline). Those expectations are taken from the code with the reasons given above.

## Differences between the fake and Supabase

1. **9 invalid actions succeed in Supabase.**
   - **Cells:** S0-E3, S0-E4, S0-E5, S1-E3, S1-E4, S1-E5, S2-E5, S3-E3, S3-E4.
   - **Cause:** in `acceptFriendRequest`, `declineFriendRequest` and `removeFriend`, the Supabase implementation filters with `.eq(...)` and returns `{ success: true }` whenever the query has no error, even when 0 rows matched.
   - **Effect:** the state is unchanged, as in the fake, but the caller is told the action succeeded.
   - This is a **defect against R2**, which requires accepting with no pending request and removing a non-friend to be rejected. It is recorded as [requirements.md finding 7](requirements.md#6-findings-during-analysis).
2. **Logged-out message.** The Supabase implementation says `'Not authenticated'`, while the fake says `'No user is currently logged in'`. Both reject. R2 doesn't fix the message, so this is a consistency issue rather than a failure.
3. **`declined` is dead in both.** The `declined → pending` branch in `sendFriendRequest` (local 214-215, Supabase 216-222) is unreachable, because declining deletes the row.

**Observation (missing feature, not a defect against R2):** A cannot withdraw a request A has sent. In S1, E4 is rejected (it only handles incoming requests) and E5 is rejected (the pair are not friends). In Supabase, both are silent no-ops. Recorded as [requirements.md finding 8](requirements.md#6-findings-during-analysis).

## Results against the real Supabase repository (local stack, 24 Nov)

The identical table was run against the real `userRepositorySupabase` on the local Supabase stack, in [`__tests__/db/friendRequestStateMachine.supabase.test.ts`](../../__tests__/db/friendRequestStateMachine.supabase.test.ts) (`npm run test:db`).
- **Driving the real code:** the repository code runs unchanged; only its Supabase client is swapped per actor through `jest.mock`.
- **Each cell:** two fresh users, the start state inserted through the service client, the action as the actor, and the result plus the end state checked from both sides.
- **Run 1** (nothing marked as expected-to-fail yet) is saved verbatim in [evidence/r2-supabase-run1.txt](evidence/r2-supabase-run1.txt).

**Outcome:** 16 of the 25 cells pass. **All 9 cells predicted by finding 7 diverge, as confirmed, and no other cell does.** I2–I5 reject as R2 requires, but with the message `'Not authenticated'` instead of the fake's.

| Cell | Assertion that failed | Observed result | Rows before → after | Mechanism |
|---|---|---|---|---|
| S0-E3 | result (`success` expected false) | `{ success: true }` | none → none | accept: `update … eq(requester=B, addressee=A, status=pending)` matches 0 rows, which is reported as success |
| S1-E3 | result | `{ success: true }` | A→B pending → unchanged | same: the only row is A→B, so the B→A filter matches 0 rows |
| S3-E3 | result | `{ success: true }` | A→B accepted → unchanged | same: no pending B→A row |
| S0-E4 | result | `{ success: true }` | none → none | decline: `delete … eq(requester=B, addressee=A, status=pending)` deletes 0 rows, reported as success |
| S1-E4 | result | `{ success: true }` | A→B pending → unchanged | same |
| S3-E4 | result | `{ success: true }` | A→B accepted → unchanged | same |
| S0-E5 | result | `{ success: true }` | none → none | remove: `delete … or(pair) eq(status=accepted)` deletes 0 rows, reported as success |
| S1-E5 | result | `{ success: true }` | A→B pending → unchanged | same: the row is pending, not accepted |
| S2-E5 | result | `{ success: true }` | B→A pending → unchanged | same |

- **What failed:** in every diverging cell only the result assertion failed. The rows were unchanged, so the end state matched R2 from both sides.
- **What did not happen:** no cell hit an RLS denial or a database error that the repository hid. All 0-row matches came from the repository's own `.eq` filters, and the RLS policies allow both parties.
- **The silent-failure pattern:** a 0-row update or delete treated as success is the same mechanism suspected in O1 (`db-environment.md`). These 9 cells are run as `it.failing`, and they will flip to failures once the repository checks affected rows (or pre-checks the state, as the fake does).
