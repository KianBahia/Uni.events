# RLS decision table (R8)

- **Requirement:** [R8](requirements.md) (priority H). For an authenticated user:
  - users, clubs and events can be read only within their own university;
  - events and clubs can be written only by an admin of that club or an app admin;
  - attendee and subscription rows can be written only by the user they belong to.
- **Scope:** fixed in the [test plan](test-plan.md): the tables `associations`, `events` and `event_attendees`.
- **Tests:** [`__tests__/db/rlsPolicies.db.test.ts`](../../__tests__/db/rlsPolicies.db.test.ts) on the local Supabase stack (`npm run test:db`; see [db-environment.md](db-environment.md)).
- **Oracle:** R8, not the policies. Expectations were written before the tests ran.

## Conditions

| Condition | Values |
|---|---|
| Role of the actor | **S** student · **CA** club admin (admin of the own-university club under test) · **OA** admin of *another* club in the same university · **AA** app admin |
| Operation | SELECT · INSERT · UPDATE · DELETE |
| Table | `associations` · `events` · `event_attendees` |
| University of the target row | **own** (U1, the actor's university, EPFL) · **other** (U2, a second test university) |

That is 4 × 4 × 3 × 2 = **96 cells**.

### Fixtures
These are created through the service client:
- **Universities:** U1 is EPFL; U2 is a test university with a unique domain.
- **Clubs:** C1 (U1, administered by CA), C1b (U1, administered by OA) and C2 (U2).
- **Events:** E1 in C1 and E2 in C2.
- **Users:** S, CA, OA and AA (all U1), plus two attendee-row owners: O1u (U1, enrolled in E1) and O2u (U2, enrolled in E2).

Every cell gets a fresh target row: a club (CA is made its admin when it is "own"), an event in C1 or C2, or an attendee row (O1u, E1) or (O2u, E2).

### What "allowed" means: effect, not response
RLS denials are often silent. A denied SELECT returns `[]`, and a denied UPDATE or DELETE affects 0 rows but still returns "success". Each cell therefore asserts on the **actual effect**, read back through the service client:

| Operation | Effect checked |
|---|---|
| SELECT | the target row was returned to the actor |
| INSERT | a row with the cell's unique marker now exists |
| UPDATE | the target's `description` (attendees: `enrolled_at`) now holds the cell's marker value |
| DELETE | the target row no longer exists |

The API response (error code and message, rows returned) is recorded per cell as evidence, but it is not asserted.

## Decisions where R8 is silent

| # | Decision | Source |
|---|---|---|
| D1 | **Cross-university writes are denied for every role, including the app admin.** An app admin administers their own university. | R8's university isolation. The app is per-university: every row carries `university_id`, and the write policies' `WITH CHECK` pins it to the actor's university. |
| D2 | **Creating a new club is app-admin only.** No one is "that club's admin" before the club exists. | R8's write clause, and `UserPermissions.canAddAssociation`, which allows `app_admin` only (`src/model/user/UserPermissions.ts`, tested in `UserPermissions.test.ts`). |
| D3 | **A club admin may update and delete their own club.** | R8: "written … by an admin of that club" (delete is a write); `adminFlow.test.ts` ("admin can delete an association"). |
| D4 | **The `event_attendees` cells act on *another user's* attendee row.** INSERT, UPDATE and DELETE are denied for every role, including the app admin; SELECT is allowed within the own university. | R8: attendee rows are written "only by the user they belong to". Own-row enrolment is R5, covered by X1. |
| D5 | **Anonymous (signed-out) clients get nothing.** | R8 is stated "for an authenticated user", and the app requires sign-in. Tested as N1–N12. |
| D6 | **Enrolling yourself in an other-university event is denied.** | R8's university isolation: an event you can't read can't be enrolled in. Tested as X2. |
| D7 | **A push token is readable and writable only by its owner, and the app's token save stores a row for the signed-in user.** | Not R8's scope. It comes from R7's premise (pushes reach a user's stored tokens) and drift observations O1 and O2 ([db-environment.md](db-environment.md)). Tested as P1–P3. |

## Expected matrix (✓ allow, ✗ deny)

| Table / operation | own: S | own: CA | own: OA | own: AA | other: S, CA, OA, AA | Source |
|---|---|---|---|---|---|---|
| associations SELECT | ✓ | ✓ | ✓ | ✓ | ✗ ✗ ✗ ✗ | R8 read clause |
| associations INSERT | ✗ | ✗ | ✗ | ✓ | ✗ ✗ ✗ ✗ | R8 write clause, D2, D1 |
| associations UPDATE | ✗ | ✓ | ✗ | ✓ | ✗ ✗ ✗ ✗ | R8 write clause, D3, D1 |
| associations DELETE | ✗ | ✓ | ✗ | ✓ | ✗ ✗ ✗ ✗ | R8 write clause, D3, D1 |
| events SELECT | ✓ | ✓ | ✓ | ✓ | ✗ ✗ ✗ ✗ | R8 read clause |
| events INSERT (event for C1 / C2) | ✗ | ✓ | ✗ | ✓ | ✗ ✗ ✗ ✗ | R8 write clause, D1 |
| events UPDATE | ✗ | ✓ | ✗ | ✓ | ✗ ✗ ✗ ✗ | R8 write clause, D1 |
| events DELETE | ✗ | ✓ | ✗ | ✓ | ✗ ✗ ✗ ✗ | R8 write clause, D1 |
| event_attendees SELECT (another user's row) | ✓ | ✓ | ✓ | ✓ | ✗ ✗ ✗ ✗ | R8 read clause (see O5) |
| event_attendees INSERT (for another user) | ✗ | ✗ | ✗ | ✗ | ✗ ✗ ✗ ✗ | R8 owner clause, D4 |
| event_attendees UPDATE (another user's row) | ✗ | ✗ | ✗ | ✗ | ✗ ✗ ✗ ✗ | R8 owner clause, D4 |
| event_attendees DELETE (another user's row) | ✗ | ✗ | ✗ | ✗ | ✗ ✗ ✗ ✗ | R8 owner clause, D4 |

The matrix has 23 allow cells (associations 9, events 10, attendees 4) and 73 deny cells.

### Supplementary blocks (outside the 96)

| ID | Case | Expected | Source |
|---|---|---|---|
| X1 | S inserts its **own** attendee row for E1 (own university) | ✓ | R5, R8 owner clause |
| X2 | S inserts its own attendee row for E2 (other university) | ✗ | D6 |
| N1–N12 | anon client × {SELECT, INSERT, UPDATE, DELETE} × 3 tables, own-university targets | ✗ | D5 |
| P1 | user B's client selects `push_tokens` and sees A's token | ✗ | D7 (O2) |
| P2 | an anon client selects `push_tokens` and sees A's token | ✗ | D7 (O2) |
| P3 | A's client runs the app's exact token save (`app/_layout.tsx:64`: `upsert({ token, platform: 'expo', updated_at }, { onConflict: 'token' })`) | no error, and a row with `user_id = A` exists | D7 (O1) |
| F1 | admin API creates `…@epfl.ch` | the trigger creates a `users` row for EPFL | R9 |
| F2 | admin API creates `…@EPFL.CH` | the trigger creates a `users` row for EPFL | R9 (finding 1) |
| F3 | admin API creates `…@Epfl.Ch` | the trigger creates a `users` row for EPFL | R9 (finding 1) |

### O5: R5's friends-only attendee names (an observation)
R5 shows attendee *names* to friends only. R8 allows any same-university user to read attendee rows, so the event_attendees SELECT own-university cells expect ✓, and R8 is what this table tests. If those cells return other users' attendee rows to S, OA and so on, then R5's friends-only rule is enforced only in the client (`useEventDetailsViewModel`). This is recorded as observation **O5**, not a finding. The evidence is in the results below.

## Results after the fix (migration 008, 24 Nov)

Findings 11 and 12 were fixed locally with TDD: a red commit, then migration `008_fix_admin_write_policies.sql`, which uses separate INSERT, UPDATE and DELETE policies, each `TO authenticated` and pinned to the own university.
- **Now:** **all 96 cells behave as R8 requires.**
- **Unchanged elsewhere:** a per-cell comparison of effects with run 1 shows only the 9 finding-11/12 cells changed, all now denied. The other 87 cells, N1–N12 and X1 are unchanged.
- **Still open:** X2 (finding 13).
- **Evidence:** [f11-12-red.txt](evidence/f11-12-red.txt), [f11-12-green.txt](evidence/f11-12-green.txt).

## Results of the first run (local Supabase, 24 Nov)

Run 1 (no cell marked as expected-to-fail) is saved verbatim in [evidence/r8-rls-run1.txt](evidence/r8-rls-run1.txt). Each cell's `OBS` line there shows the API response and the effect.

- **The 96 cells:** 87 behave as R8 requires; **9 diverge**.
- **Supplementary cases:**
  - N1–N12 (anon) all pass;
  - X1 passes, X2 diverges;
  - P1, P2 and P3 diverge;
  - F1–F3 pass.
- **Every divergence is an effect mismatch.** There were no fixture or harness errors.
- **Final runs:** two consecutive runs were identical, and left no test users, clubs, events, attendee rows, tokens or the extra university behind.

### Divergences

| Cell | Expected (R8) | API response | Effect (service client) | Mechanism | Finding |
|---|---|---|---|---|---|
| associations INSERT own S | deny | no error | club created | `associations_write_if_admin` is `FOR ALL`; on INSERT Postgres evaluates only its `WITH CHECK (university_id = get_my_university_id())`, so admin status is never checked | 11 |
| associations INSERT own CA | deny (D2) | no error | club created | same | 11 |
| associations INSERT own OA | deny (D2) | no error | club created | same | 11 |
| events INSERT own S | deny | no error | event created in C1 | `events_write_if_association_admin`: same; `is_association_admin` is never evaluated on INSERT | 11 |
| events INSERT own OA | deny | no error | event created in C1 (a club OA doesn't administer) | same | 11 |
| associations SELECT other AA | deny | 1 row | U2 club returned | the `FOR ALL` policy's `USING (… OR is_app_admin())` also grants SELECT, with no university condition | 12 |
| associations DELETE other AA | deny (D1) | no error | U2 club deleted | same `USING` grants DELETE; `WITH CHECK` doesn't apply to DELETE | 12 |
| events SELECT other AA | deny | 1 row | U2 event returned | same | 12 |
| events DELETE other AA | deny (D1) | no error | U2 event deleted | same | 12 |
| X2 self-enrol in a U2 event | deny (D6) | no error | attendee row created | `attendees_insert_own` checks only `user_id = auth.uid()`; the foreign key check ignores RLS | 13 |
| P1 another user reads A's token | deny (D7) | 1 row | token visible | policy "Service role reads all tokens" `FOR SELECT USING (true)` has no `TO` role, so it applies to everyone | 14 (O2) |
| P2 anon reads A's token | deny (D7) | 1 row | token visible | same | 14 (O2) |
| P3 the app's token save | stored for A | `42501 new row violates row-level security policy for table "push_tokens"` | no row | the payload has no `user_id`, so `auth.uid() = user_id` fails; the app ignores the error | 15 (O1) |

### Consistent with R8 (selected evidence)
- **UPDATE on another university is denied for the app admin**, with an error: `42501 new row violates row-level security policy`. So `WITH CHECK` catches cross-university UPDATE, but nothing catches cross-university SELECT or DELETE (finding 12).
- **Writes on another user's attendee row are blocked** for every role, the app admin included (INSERT is rejected; UPDATE and DELETE affect 0 rows).
- **The anonymous client gets nothing** on any of the three tables.

### O5: confirmed (observation, not a finding)
The event_attendees SELECT own-university cells returned the other user's attendee row (`apiRows: 1`) to **all four roles**, as R8 allows. Any user can therefore list every attendee of every event in their university through the API. R5's friends-only rule for attendee names is enforced only in the client (`useEventDetailsViewModel.ts:43-47`).

### F1–F3: finding 1 cannot occur through Supabase Auth
`auth.admin.createUser` with `…@EPFL.CH` and `…@Epfl.Ch` stored the email domain as **`epfl.ch`**: GoTrue lower-cases emails. So `handle_new_user` received a lower-case domain and created the EPFL `users` row in all three cases.
- **The trigger itself** is still case-sensitive, so the fast-check model counterexample in [evidence/r9-property-vs-case-sensitive-model.txt](evidence/r9-property-vs-case-sensitive-model.txt) still holds for it.
- **In practice:** Auth's normalisation upstream means the trigger never sees mixed case. Finding 1 is downgraded to a latent defect (see `requirements.md`).
