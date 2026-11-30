/// <reference types="node" />
/**
 * R14: with N = 1000 events, the Home filter and the calendar month render path each complete in
 * ≤ 16 ms at p95 (one 60 fps frame). Spec: docs/testing/requirements.md (R14). Run with
 * `npm run test:perf` (jest.perf.config.js); excluded from the default `npm test`.
 *
 * Measured, not optimised: a failing budget is a finding. Timing: performance.now(), real timers,
 * 20 warm-up runs, then 200 measured runs; nearest-rank percentiles (test-utils/percentiles.ts).
 * Data: seeded generator (test-utils/perfData.ts, seed PERF_SEED). No network.
 *
 * Scenarios:
 *   - Home filter (filterHomeEvents, called directly): All / For You × query '' / 'mu'.
 *   - Calendar render path, what app/(tabs)/calendar.tsx runs per render, for the busiest month:
 *     calculateCalendarDays(month) + getEventsForDate(selected day) + hasEnrolledEventsOnDate(cell)
 *     for EVERY grid cell. The real hook is rendered once (renderHook); only the calls are timed.
 *   - Scaling (characterisation, no assertion): the calendar path at N = 250, 500, 1000, 2000.
 * Also reported, information only: a "device-adjusted" budget of 4 ms (16 / 4), because Node/V8 with
 * JIT on a laptop is likely several times faster than Hermes on a mid-range phone.
 * Set R14_WRITE_EVIDENCE=1 to (re)write docs/testing/evidence/r14-perf.txt (local runs only).
 */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { performance } from 'perf_hooks';
import { renderHook, waitFor } from '@testing-library/react-native';
import { makeEvents, pickIds, PERF_SEED } from '../../test-utils/perfData';
import { summarize, Summary } from '../../test-utils/percentiles';
import { pinDate, unpinDate } from '../../test-utils/pinnedDate';
import { filterHomeEvents } from '../../src/ui/hooks/filterHomeEvents';
import { SubscriptionFilter } from '../../src/model/enums/SubscriptionFilter';
import type { Event } from '../../src/model/event/Event';

const mockData: { events: Event[]; enrolled: string[] } = { events: [], enrolled: [] };
jest.mock('../../src/model/db/repositoryFactory', () => ({
  eventRepository: { getAllEvents: jest.fn(async () => mockData.events) },
  userRepository: {
    getCurrentUser: jest.fn(async () => ({ id: 'perf-user', university_id: 'uni-1' })),
    getEnrolledEventIds: jest.fn(async () => mockData.enrolled),
  },
  associationRepository: {},
}));
// eslint-disable-next-line import/first
import { useCalendarGridViewModel } from '../../src/ui/hooks/useCalendarGridViewModel';

const BUDGET_MS = 16;
const DEVICE_BUDGET_MS = 4;
const WARMUP = 20;
const RUNS = 200;
let sink = 0; // consumed results, so the timed work can't be optimised away

function measure(fn: () => number): Summary {
  for (let i = 0; i < WARMUP; i++) sink += fn();
  const samples: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    const t0 = performance.now();
    sink += fn();
    samples.push(performance.now() - t0);
  }
  return summarize(samples);
}

/** The month with the most events (parseable dates, local time) and its busiest day. */
function busiest(events: Event[]) {
  const months = new Map<string, number>();
  const days = new Map<string, number>();
  for (const e of events) {
    const d = new Date(e.start_date);
    if (!e.start_date || isNaN(d.getTime())) continue;
    const mk = `${d.getFullYear()}-${d.getMonth()}`;
    months.set(mk, (months.get(mk) ?? 0) + 1);
    const dk = `${mk}-${d.getDate()}`;
    days.set(dk, (days.get(dk) ?? 0) + 1);
  }
  const [mk] = [...months.entries()].sort((a, b) => b[1] - a[1])[0];
  const [year, month] = mk.split('-').map(Number);
  const [dk] = [...days.entries()].filter(([k]) => k.startsWith(`${mk}-`)).sort((a, b) => b[1] - a[1])[0];
  const day = Number(dk.split('-')[2]);
  return { cm: { year, month }, selected: new Date(year, month, day), eventsInMonth: months.get(mk)! };
}

async function calendarScenario(n: number) {
  mockData.events = makeEvents(n);
  mockData.enrolled = pickIds(mockData.events).enrolledEventIds;
  const hook = renderHook(() => useCalendarGridViewModel());
  await waitFor(() => {
    expect(hook.result.current.events).toHaveLength(n);
    expect(hook.result.current.enrolledEventIds).toHaveLength(mockData.enrolled.length);
  });
  const vm = hook.result.current;
  const { cm, selected, eventsInMonth } = busiest(mockData.events);
  const render = () => {
    const days = vm.calculateCalendarDays(cm);
    let work = days.length + vm.getEventsForDate(selected).length;
    for (const d of days) if (vm.hasEnrolledEventsOnDate(d)) work++;
    return work;
  };
  const cells = vm.calculateCalendarDays(cm).length;
  const summary = measure(render);
  hook.unmount();
  return { summary, cells, eventsInMonth, month: `${cm.year}-${String(cm.month + 1).padStart(2, '0')}` };
}

const rows: Array<{ scenario: string; s: Summary; note?: string }> = [];
const scaling: Array<{ n: number; p95: number; cells: number }> = [];
const fmt = (x: number) => x.toFixed(3);
const verdict = (p95: number, budget: number) => (p95 <= budget ? 'within' : 'OVER');

describe('R14 Home filter, N = 1000 (filterHomeEvents)', () => {
  // Finding 48: Home hides ended events. "Now" is pinned (Date only; performance.now stays real) before
  // the fixture's 2026 dates, so every valid-dated event is a candidate and the workload doesn't drift.
  beforeAll(() => pinDate('2026-01-01T00:00:00.000Z'));
  afterAll(unpinDate);
  const events = makeEvents(1000);
  const { enrolledEventIds, subscribedAssociationIds } = pickIds(events);
  it.each([
    ['All, empty query', SubscriptionFilter.All, ''],
    ["All, query 'mu'", SubscriptionFilter.All, 'mu'],
    ['For You, empty query', SubscriptionFilter.Subscribed, ''],
    ["For You, query 'mu'", SubscriptionFilter.Subscribed, 'mu'],
  ])('%s: p95 ≤ 16 ms', (label, filter, query) => {
    const s = measure(() => filterHomeEvents(events, query, filter, enrolledEventIds, subscribedAssociationIds).length);
    const shown = filterHomeEvents(events, query, filter, enrolledEventIds, subscribedAssociationIds).length;
    rows.push({ scenario: `Home filter: ${label}`, s, note: `${shown} events shown` });
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ scenario: label, shown, ...s })}`);
    expect(s.p95).toBeLessThanOrEqual(BUDGET_MS);
  });
});

describe('R14 calendar month render path, N = 1000', () => {
  it('calculateCalendarDays + getEventsForDate + hasEnrolledEventsOnDate × every cell: p95 ≤ 16 ms', async () => {
    const r = await calendarScenario(1000);
    rows.push({ scenario: `Calendar render path (busiest month ${r.month}, ${r.cells} cells)`, s: r.summary, note: `${r.eventsInMonth} events in the month` });
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ scenario: 'calendar', month: r.month, cells: r.cells, eventsInMonth: r.eventsInMonth, ...r.summary })}`);
    expect(r.summary.p95).toBeLessThanOrEqual(BUDGET_MS);
  });
});

describe('R14 scaling of the calendar render path (characterisation, no budget assertion)', () => {
  it('p95 at N = 250, 500, 1000, 2000', async () => {
    for (const n of [250, 500, 1000, 2000]) {
      const r = await calendarScenario(n);
      scaling.push({ n, p95: r.summary.p95, cells: r.cells });
    }
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ scaling })}`);
    expect(scaling).toHaveLength(4);
  }, 60_000);
});

afterAll(() => {
  const env = `Node ${process.version}; CPU ${os.cpus()[0]?.model ?? 'unknown'} (${os.cpus().length} cores); OS ${os.platform()} ${os.release()} (${os.arch()})`;
  const lines = [
    `R14 performance budget (seed ${PERF_SEED}; ${WARMUP} warm-up + ${RUNS} measured runs; nearest-rank percentiles; times in ms)`,
    `Environment: ${env}`,
    `Date: ${new Date().toISOString()}`,
    '',
    '| Scenario | min | p50 | p95 | p99 | max | budget 16 ms | device-adjusted 4 ms (info) | note |',
    '|---|---|---|---|---|---|---|---|---|',
    ...rows.map(({ scenario, s, note }) =>
      `| ${scenario} | ${fmt(s.min)} | ${fmt(s.p50)} | ${fmt(s.p95)} | ${fmt(s.p99)} | ${fmt(s.max)} | ${verdict(s.p95, BUDGET_MS)} | ${verdict(s.p95, DEVICE_BUDGET_MS)} | ${note ?? ''} |`),
    '',
    'Scaling of the calendar render path (characterisation):',
    '| N | p95 (ms) | ratio to N=250 | grid cells |',
    '|---|---|---|---|',
    ...scaling.map(({ n, p95, cells }) => `| ${n} | ${fmt(p95)} | ${(p95 / scaling[0].p95).toFixed(2)} | ${cells} |`),
  ];
  // eslint-disable-next-line no-console
  console.log(lines.join('\n'));
  if (process.env.R14_WRITE_EVIDENCE === '1') {
    fs.writeFileSync(path.join(__dirname, '../../docs/testing/evidence/r14-perf.txt'), `${lines.join('\n')}\n`);
  }
  expect(Number.isFinite(sink)).toBe(true);
});
