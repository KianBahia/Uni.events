# Coverage baseline

- **Date measured:** 2026-11-24
- **Starting point:** tag `st-baseline`, with the CalendarScreen date fix applied (all 356 tests passing)
- **Timezone:** pinned to UTC for the test run (`jest.globalSetup.js`)

## Commands

| | Command |
|---|---|
| Before (old config) | `npx jest --watchAll=false --coverage` |
| After (new config) | `npm run test:coverage` (= `jest --watchAll=false --coverage`) |

## Before vs after

| Metric | Before (inflated) | After (honest) |
|---|---|---|
| Lines | 67.87% (862 / 1270) | **48.56%** (862 / 1775) |
| Statements | 63.55% (954 / 1501) | **45.62%** (954 / 2091) |
| Branches | 55.33% (493 / 891) | **38.63%** (493 / 1276) |
| Functions | 62.35% (270 / 433) | **42.38%** (270 / 637) |
| Files measured | 54 | 105 |

The "before" figure was misleading. Without `collectCoverageFrom`, Jest only measured files that some test happened to import. The 51 files that no test touches were left out of the denominator entirely, rather than counted as 0%.

The covered counts are identical in both runs. Only the denominator changed.

## What is measured now

The new config measures `src/**/*.{ts,tsx}` and `app/**/*.{ts,tsx}`, excluding:
- `*.d.ts` files
- `__mocks__/` and `__tests__/`
- `src/locales/`
- these seven type-only files (interfaces and types only, no runtime code):
  - `src/model/association/Association.ts`
  - `src/model/association/associationRepository.ts`
  - `src/model/user/userRepository.ts`
  - `src/model/map/Location.ts`
  - `src/model/map/locationRepository.ts`
  - `src/model/authentication/auth.ts`
  - `src/model/event/eventRepository.ts`

## 10 worst files

52 files sit at 0% line coverage. The list below ranks by line coverage, then by the number of uncovered lines, so the largest untested files come first.

| # | File | Lines | Statements | Branches | Functions |
|---|---|---|---|---|---|
| 1 | `src/ui/hooks/useAddEditEventViewModel.ts` | 0% (0/83) | 0% | 0% | 0% |
| 2 | `src/ui/hooks/useAddEditAssociationViewModel.ts` | 0% (0/68) | 0% | 0% | 0% |
| 3 | `app/_layout.tsx` | 0% (0/45) | 0% | 0% | 0% |
| 4 | `src/ui/hooks/usePublicProfileViewModel.ts` | 0% (0/40) | 0% | 0% | 0% |
| 5 | `app/event-details/[id]/attendees.tsx` | 0% (0/32) | 0% | 0% | 0% |
| 6 | `src/ui/screens/admin/AddEditEventScreen.tsx` | 0% (0/30) | 0% | 0% | 0% |
| 7 | `app/profile/[userId].tsx` | 0% (0/26) | 0% | 0% | 0% |
| 8 | `src/ui/hooks/useManageEventsViewModel.ts` | 0% (0/26) | 0% | 0% | 0% |
| 9 | `src/ui/screens/admin/AssociationAdminScreen.tsx` | 0% (0/23) | 0% | 0% | 0% |
| 10 | `src/ui/screens/admin/AddEditAssociationScreen.tsx` | 0% (0/19) | 0% | 0% | 0% |

## Enforced thresholds

The global `coverageThreshold` in `package.json` is set to the "after" totals, rounded down. Coverage can now only go up: `npm run test:coverage` fails if any metric drops below its threshold.

| Metric | Threshold |
|---|---|
| Lines | 48 |
| Statements | 45 |
| Branches | 38 |
| Functions | 42 |
