# LO1: Requirements and test approaches

This document covers the requirements for Uni.Events (R1–R19): their range and level, and how a test approach was chosen for each.

**Why this evidence:** the requirements were written *before* the tests ([log.md](log.md) entry 8, 24 Nov), each with its own oracle. So the clearest evidence for LO1 is the requirements document itself, together with what happened when the chosen approaches met the code:
- the findings they produced;
- the ones they missed, which the code review found later.

**Source of truth:** [requirements.md](requirements.md), sections 2–3 (the requirements), 5 (the limitations) and 6 (the findings). This document summarises them; it doesn't copy them.

## 1.1 Range of requirements (functional, measurable quality attributes, qualitative)

The 19 requirements were chosen to cover three different kinds of requirement. Each needs a different kind of oracle:
- **Functional:** the oracle is an expected output for a given input or state.
- **Measurable quality attributes:** the oracle is a threshold on a measured number (time, rate) or a security rule.
- **Qualitative:** the oracle has to be turned into something countable (missing keys, contrast ratios, missing labels), or left to inspection.

| Kind | Requirements | Example of the oracle |
|---|---|---|
| **Functional** (8) | R1 price formatting, R2 friend-request lifecycle, R3 Home search and "For You", R4 calendar grid, R5 enrolment and friends-only attendee names, R6 admin event-form validation, R7 new-event push fan-out, R19 reset password from the e-mailed link | R2: a 4-state × 5-event table, where every invalid action is rejected ([stt-friend-requests.md](stt-friend-requests.md)) |
| **Security** (4) | R8 RLS university isolation and write rights, R9 unsupported e-mail domain rejected, R10 account deletion removes all data, R11 password change re-authenticates | R8: an allow/deny cell per role × table × operation × university ([rls-decision-table.md](rls-decision-table.md)) |
| **Robustness** (2) | R12 malformed notification payloads ignored, R13 backend/geocoder failure handled | R13: on an injected error, the screen shows an error or empty state and no promise rejection is left unhandled |
| **Measurable quality: performance and efficiency** (2) | R14 Home filter and calendar render path ≤ 16 ms at p95 with 1000 events; R15 Nominatim rate ≤ 1 request per second | R14: p95 over 200 timed runs ≤ 16 ms (one 60 fps frame). R15: at most 1 request in any 1000 ms window |
| **Qualitative** (3) | R16 i18n complete across 6 locales, R17 dark mode consistent and persisted, R18 interactive elements have accessibility labels | R16: identical key sets, no empty values and 0 hard-coded user-visible literals. R17: WCAG contrast ≥ 4.5:1 / 3:1. R18: every interactive element has a name and a role |

**Notes on the range:**
- **R19 is new.** It is a requirement for a feature that didn't exist yet (`TODO.md`), so it could be built test-first as the TDD worked example ([log.md](log.md) entries 12–16).
- **Most attributes were made measurable.** R17 and R18 sound subjective, but each was given a countable part (contrast ratios, a render-based audit) as well as a manual part (screenshots, a screen-reader pass). That way, at least part of each can run in CI.

**Evidence:**
- [requirements.md §2](requirements.md#2-requirements): the table with the Type column;
- [requirements.md §3](requirements.md#3-requirement-details): the per-requirement details and oracles;
- [log.md](log.md) entry 8.

## 1.2 Level of requirements (system, integration, unit)

Each requirement was assigned the lowest level at which its oracle can be observed honestly.

**The rule:**
- **Unit:** a pure function or a single view model. Oracles that need only the logic go here.
- **Integration:** a screen with its view model and the in-memory repositories, with external calls mocked at the module boundary. Oracles that need the wiring go here.
- **System:** real Postgres, RLS, Auth, Storage and edge functions on a local Supabase, or the running app. Oracles that only the real backend can give go here.

| Req | Level in requirements.md | Where it is actually tested | Note |
|---|---|---|---|
| R1 | Unit | [`model/eventUtils.test.ts`](../../__tests__/model/eventUtils.test.ts) | |
| R2 | Unit | [`model/friendRequestStateMachine.test.ts`](../../__tests__/model/friendRequestStateMachine.test.ts) (the fake), **plus System**: [`db/friendRequestStateMachine.supabase.test.ts`](../../__tests__/db/friendRequestStateMachine.supabase.test.ts) | The same table at two levels exposed finding 7 (the fake and Supabase disagree in 9 cells). |
| R3 | Integration | [`hooks/filterHomeEvents.test.ts`](../../__tests__/hooks/filterHomeEvents.test.ts), [`screens/HomeScreen.test.tsx`](../../__tests__/screens/HomeScreen.test.tsx) | The filter was extracted into a pure function (testability change 2), so it is now unit-testable. |
| R4 | Unit | [`hooks/useCalendarGridViewModel*.test.ts`](../../__tests__/hooks/useCalendarGridViewModel.test.ts) | |
| R5 | Integration | [`flows/friendsAttendeeFlow.test.tsx`](../../__tests__/flows/friendsAttendeeFlow.test.tsx) | |
| R6 | Unit | [`hooks/useAddEditEventViewModel.validation.test.ts`](../../__tests__/hooks/useAddEditEventViewModel.validation.test.ts) | |
| R7 | System | [`db/notifyNewEvent.db.test.ts`](../../__tests__/db/notifyNewEvent.db.test.ts) | The real edge function, with a capture server instead of Expo. |
| R8 | System | [`db/rlsPolicies.db.test.ts`](../../__tests__/db/rlsPolicies.db.test.ts), [`db/usersSelfUpdate.db.test.ts`](../../__tests__/db/usersSelfUpdate.db.test.ts) | |
| R9 | Integration | [`model/userRepositorySupabase.domainGate.test.ts`](../../__tests__/model/userRepositorySupabase.domainGate.test.ts), **plus System**: [`db/domainTrigger.db.test.ts`](../../__tests__/db/domainTrigger.db.test.ts) | The system level confirmed finding 1 is latent: Auth normalises e-mails before the trigger sees them. |
| R10 | System | [`db/deleteAccount.db.test.ts`](../../__tests__/db/deleteAccount.db.test.ts), [`db/deleteAccountStorage.db.test.ts`](../../__tests__/db/deleteAccountStorage.db.test.ts) | |
| R11 | Integration | [`hooks/useChangePasswordViewModel.test.ts`](../../__tests__/hooks/useChangePasswordViewModel.test.ts) | |
| R12 | Unit | [`model/notificationPayloadGuard.test.ts`](../../__tests__/model/notificationPayloadGuard.test.ts), [`screens/RootLayoutNotificationTap.test.tsx`](../../__tests__/screens/RootLayoutNotificationTap.test.tsx) | The cold-start tap (Q1) would need System level on a device: **not done**. |
| R13 | Integration | [`robustness/backendFailures.test.tsx`](../../__tests__/robustness/backendFailures.test.tsx), [`robustness/homeLoadFailure.test.tsx`](../../__tests__/robustness/homeLoadFailure.test.tsx) | |
| R14 | Unit | [`perf/r14Budget.perf.test.ts`](../../__tests__/perf/r14Budget.perf.test.ts), [`perf/r14FirstRender.perf.test.ts`](../../__tests__/perf/r14FirstRender.perf.test.ts) | Node/V8, not on a phone (see LO4). |
| R15 | Unit | [`hooks/useAddEditEventViewModel.nominatimRate.test.ts`](../../__tests__/hooks/useAddEditEventViewModel.nominatimRate.test.ts) | |
| R16 | Unit (static) | [`i18n/localeCompleteness.test.ts`](../../__tests__/i18n/localeCompleteness.test.ts) | |
| R17 | System | [`theme/*.test.ts(x)`](../../__tests__/theme/contrast.test.ts), plus the manual screenshots [app/14–20](evidence/screenshots/app/14-settings-dark.png) | The automated part runs at unit level; the system part is manual. |
| R18 | System | [`a11y/screensAudit.test.tsx`](../../__tests__/a11y/screensAudit.test.tsx) | The render audit runs at integration level; the screen-reader pass is **not done**. |
| R19 | Integration | [`hooks/useResetPasswordViewModel.test.ts`](../../__tests__/hooks/useResetPasswordViewModel.test.ts), [`screens/ResetPasswordScreen.test.tsx`](../../__tests__/screens/ResetPasswordScreen.test.tsx), [`navigation/authGate.test.ts`](../../__tests__/navigation/authGate.test.ts) | |

**By level, as listed in requirements.md:** 8 unit (one of them static), 6 integration and 5 system.

**Why two requirements moved up a level:**
- **R2 and R9 gained a system-level test** once the local Supabase existed ([log.md](log.md) entries 23, 28–29).
- **The reason:** the unit- and integration-level tests run against fakes or mocks, which can't show what the real backend does.

**Evidence:**
- [requirements.md §2](requirements.md#2-requirements) (Level column);
- [test-plan.md §1, test levels](test-plan.md#test-levels);
- [db-environment.md](db-environment.md).

## 1.3 Identifying test approaches for chosen attributes

Each requirement's technique was chosen from the *shape* of its attribute, not from a fixed recipe.

| Attribute shape | Technique | Requirements |
|---|---|---|
| Input domains with sharp edges (dates, prices, domains, lengths, payloads) | Equivalence partitioning and boundary values | R1, R3, R6, R9, R11, R12, R15, R19 |
| A lifecycle with states and illegal actions | State-transition testing | R2 |
| Rules that are a function of several conditions (role × table × operation × university) | Decision table | R8, plus storage (finding 17) |
| Large input spaces where a *property* must always hold (calendar days, filters, the edit round trip, domain case) | Property-based testing (fast-check, fixed seeds) | R3, R4, R6, R9 |
| A rewrite that must not change behaviour | Differential testing (the old implementation as oracle) | R4, R14 (finding 35) |
| Dependencies that can't be made to fail on demand | Fault injection and fakes (`strictFetch`, capture server, failing chains) | R5, R7, R10, R13, R15 |
| Time-based behaviour (debounce, rate, timeout) | Fake timers | R4, R13, R15 |
| A time budget | Repeated timing with percentiles, on two machines | R14 |
| Whole-codebase properties (i18n, colour literals) | Static analysis by TypeScript AST scan | R16, R17 |
| Accessibility and contrast | WCAG contrast computation and a render-based a11y audit | R17, R18 |
| Security rules that live in SQL and edge functions | DB tests on local Supabase | R2, R7, R8, R9, R10 |
| A new feature | TDD red → green | R19, plus every bug fix |

**Where the full mapping lives:** [test-techniques.md](test-techniques.md) has the full catalogue, with a definition, the reason, the test files and counts, and the findings for each technique. It ends with a requirement × technique traceability matrix.

**Evidence:**
- [test-techniques.md](test-techniques.md#traceability-matrix-requirement--technique);
- [test-plan.md §2](test-plan.md#2-plan) (the Technique column);
- [test-plan.md §1, tools per technique](test-plan.md#tools-per-technique).

## 1.4 Assessing the appropriateness of the chosen approaches

The test of whether an approach was appropriate is whether it found what it was aimed at, and whether something else had to find what it missed.

**Where the chosen approach was the right one:**

| Approach | What it found that a simpler approach would have missed | Evidence |
|---|---|---|
| The same STT table on the fake **and** the real repository (R2) | Finding 7: Supabase reports success for 9 invalid actions that the fake rejects | [evidence/r2-supabase-run1.txt](evidence/r2-supabase-run1.txt), [log.md](log.md) entry 29 |
| The RLS decision table (R8) | Findings 11, 12 and 13 (over-broad write policies, cross-university reads, cross-university enrolment) and 14–15 (push tokens) | [rls-decision-table.md](rls-decision-table.md), [evidence/r8-rls-run1.txt](evidence/r8-rls-run1.txt), entry 30 |
| PBT with shrinking (R9, R6) | Finding 1 (shrunk to `epfl.cH`) and finding 25 (an edit round trip moves an event a day earlier in Europe/Zurich) | [evidence/r9-property-vs-case-sensitive-model.txt](evidence/r9-property-vs-case-sensitive-model.txt), [evidence/r6-r15-red.txt](evidence/r6-r15-red.txt) |
| Timing on **two machines** (R14) | Finding 35: 8.80 ms locally but 18.81 ms on the 2-core CI runner, over the 16 ms budget | [requirements.md R14](requirements.md#3-requirement-details), [screenshot 66](evidence/screenshots/ci-and-prod/66-pr16-perf-ci-log.png) |
| Fake timers with call counting (R15) | Findings 26–29: 17 requests in 10 s with 2 per 1000 ms window, where at most 1 is allowed | [evidence/r6-r15-red.txt](evidence/r6-r15-red.txt) |
| A capture server for push (R7) | Findings 19–21, including a high-severity hole: anyone with the public key could push any text | [evidence/r7-run1.txt](evidence/r7-run1.txt) |
| AST scans and contrast computation (R16–R18) | Findings 36–43, as counts: 194 hard-coded strings, 76 colour literals, 3 contrast failures, 13 of 14 screens with a11y defects | [evidence/r16-r18-red.txt](evidence/r16-r18-red.txt) |

**Where the approach fell short (stated honestly):**
- **The R8 scope.** The decision table was scoped to `associations`, `events` and `event_attendees`. [test-plan.md §7](test-plan.md#7-evaluation-of-the-plan) recorded the other policies as an *accepted risk*, and that risk was real: the code review found **finding 46** (a student could make themselves app admin through `users`) and **finding 47** (a user could accept their own friend request). Both were fixed test-first in PR #19 and applied to production on 29 Nov. The lesson is that a decision table is only as complete as its *table list* ([code-review.md §5](code-review.md#5-links-between-review-and-testing)).
- **R2's table drove only the app's own calls.** It used the repository, so it never sent the raw requests an attacker would (finding 47).
- **R1's planned property test** (`model/eventPrice.property.test.ts` in [test-plan.md](test-plan.md#3-traceability-matrix)) was never written. R1 is covered by EP/BVA and mutation testing only.
- **The qualitative audits measure but don't fix.** R16–R18 stay **Partial**: their checks are recorded as `it.failing`, and findings 36–43 are open.
- **Manual parts were not done:** the cold-start notification tap (R12, Q1) and the screen-reader pass (R18).
- **R9 stays Partial** because finding 1 is latent and its fix was deliberately not applied.

**Evidence:**
- [requirements.md §5](requirements.md#5-limitations-of-this-approach) and [§6](requirements.md#6-findings-during-analysis);
- [code-review.md §5](code-review.md#5-links-between-review-and-testing);
- [log.md](log.md) entries 29, 30, 61, 65 and 71.
