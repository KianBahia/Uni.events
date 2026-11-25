/// <reference types="node" />
/**
 * R14, honest worst case after the finding 35 fix: the FIRST calendar render after a data change.
 * The fix builds a day index once per data change (useMemo in useCalendarGridViewModel), so the
 * existing render-path test (r14Budget.perf.test.ts) no longer pays for it. In the app the index IS
 * rebuilt on the render right after the events or enrolments change, so this scenario times all of it:
 *   buildDayIndex(1000 events) + calculateCalendarDays(busiest month)
 *   + getEventsForDate(busiest day) + hasEnrolledEventsOnDate × every grid cell,
 * composed exactly as the hook does (bucket copy sorted enrolled-first; enrolledDays lookup).
 * Same data (seeded), same timing method (20 warm-up + 200 runs, nearest-rank p95), budget p95 ≤ 16 ms.
 * With R14_WRITE_EVIDENCE=1 it appends its row to docs/testing/evidence/r14-perf.txt (written by
 * r14Budget.perf.test.ts, which runs first: jest.perf.config.js uses an alphabetical sequencer).
 */
import * as fs from 'fs';
import * as path from 'path';
import { performance } from 'perf_hooks';
import { renderHook, waitFor } from '@testing-library/react-native';
import { makeEvents, pickIds } from '../../test-utils/perfData';
import { summarize, Summary } from '../../test-utils/percentiles';
import { buildDayIndex, dayKey, parseEventDate } from '../../src/ui/hooks/calendarDayIndex';
import type { Event } from '../../src/model/event/Event';

jest.mock('../../src/model/db/repositoryFactory', () => ({
  eventRepository: { getAllEvents: jest.fn(async () => []) },
  userRepository: { getCurrentUser: jest.fn(async () => null), getEnrolledEventIds: jest.fn(async () => []) },
  associationRepository: {},
}));
// eslint-disable-next-line import/first
import { useCalendarGridViewModel } from '../../src/ui/hooks/useCalendarGridViewModel';

const BUDGET_MS = 16;
const DEVICE_BUDGET_MS = 4;
let sink = 0;

function measure(fn: () => number): Summary {
  for (let i = 0; i < 20; i++) sink += fn();
  const samples: number[] = [];
  for (let i = 0; i < 200; i++) {
    const t0 = performance.now();
    sink += fn();
    samples.push(performance.now() - t0);
  }
  return summarize(samples);
}

/** The month with the most events (local time) and its busiest day, as in r14Budget.perf.test.ts. */
function busiest(events: Event[]) {
  const months = new Map<string, number>();
  const days = new Map<string, number>();
  for (const e of events) {
    const d = parseEventDate(e.start_date);
    if (!e.start_date || !d) continue;
    const mk = `${d.getFullYear()}-${d.getMonth()}`;
    months.set(mk, (months.get(mk) ?? 0) + 1);
    days.set(`${mk}-${d.getDate()}`, (days.get(`${mk}-${d.getDate()}`) ?? 0) + 1);
  }
  const [mk] = [...months.entries()].sort((a, b) => b[1] - a[1])[0];
  const [year, month] = mk.split('-').map(Number);
  const [dk] = [...days.entries()].filter(([k]) => k.startsWith(`${mk}-`)).sort((a, b) => b[1] - a[1])[0];
  return { cm: { year, month }, selected: new Date(year, month, Number(dk.split('-')[2])) };
}

describe('R14 calendar: first render after a data change, N = 1000 (finding 35 worst case)', () => {
  it('buildDayIndex + calculateCalendarDays + getEventsForDate + hasEnrolledEventsOnDate × every cell: p95 ≤ 16 ms', async () => {
    const events = makeEvents(1000);
    const { enrolledEventIds } = pickIds(events);
    const { cm, selected } = busiest(events);
    const hook = renderHook(() => useCalendarGridViewModel());
    await waitFor(() => expect(hook.result.current.calculateCalendarDays).toBeDefined());
    const { calculateCalendarDays } = hook.result.current;

    const s = measure(() => {
      const index = buildDayIndex(events, enrolledEventIds); // rebuilt: the data just changed
      const days = calculateCalendarDays(cm);
      const list = [...(index.byDay.get(dayKey(selected)) ?? [])].sort(
        (a, b) => (index.enrolledSet.has(a.id) ? 0 : 1) - (index.enrolledSet.has(b.id) ? 0 : 1));
      let work = days.length + list.length;
      for (const d of days) if (index.enrolledDays.has(dayKey(d))) work++;
      return work;
    });
    hook.unmount();

    const row = `| Calendar FIRST render after a data change (index rebuild + render path) | ${s.min.toFixed(3)} | ${s.p50.toFixed(3)} | ${s.p95.toFixed(3)} | ${s.p99.toFixed(3)} | ${s.max.toFixed(3)} | ${s.p95 <= BUDGET_MS ? 'within' : 'OVER'} | ${s.p95 <= DEVICE_BUDGET_MS ? 'within' : 'OVER'} | worst case: index built from 1000 events |`;
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ scenario: 'calendar-first-render', ...s })}\n${row}`);
    if (process.env.R14_WRITE_EVIDENCE === '1') {
      fs.appendFileSync(path.join(__dirname, '../../docs/testing/evidence/r14-perf.txt'),
        `\nFirst render after a data change (r14FirstRender.perf.test.ts, same method):\n| Scenario | min | p50 | p95 | p99 | max | budget 16 ms | device-adjusted 4 ms (info) | note |\n|---|---|---|---|---|---|---|---|---|\n${row}\n`);
    }
    expect(Number.isFinite(sink)).toBe(true);
    expect(s.p95).toBeLessThanOrEqual(BUDGET_MS);
  });
});
