/**
 * R3: Home search and "For You" filter, on the pure filterHomeEvents (src/ui/hooks/filterHomeEvents.ts).
 * Spec (docs/testing/requirements.md R3): with "All Events", the events whose title or category
 * contains the query, case-insensitively; with "For You", the user's enrolled events first, then
 * non-enrolled events from subscribed clubs.
 * EP cross-product: filter {All, For You} x query {empty, title hit, category hit, case-variant hit,
 * no hit}, plus the For You ordering rules and a fast-check property (seed 20261127, 200 runs).
 */
import fc from 'fast-check';
import { filterHomeEvents } from '../../src/ui/hooks/filterHomeEvents';
import { SubscriptionFilter } from '../../src/model/enums/SubscriptionFilter';
import type { Event } from '../../src/model/event/Event';
import { pinDate, unpinDate } from '../../test-utils/pinnedDate';

// "Now" is pinned for the whole file (finding 48: Home hides ended events). It is before the
// fixture's 2026-06-01, so the EP, ordering and property tests below see only upcoming events.
// Pinned at module load, not in beforeAll: "R3 For You ordering" computes its result while the
// describe block is collected, which runs before any beforeAll.
const NOW = '2026-05-15T12:00:00.000Z';
pinDate(NOW);
afterAll(unpinDate);

const ev = (id: string, title: string, category: string, association_id: string): Event => ({
  id, title, category, association_id, university_id: 'uni-1', description: '', image_url: null, tags: [],
  start_date: '2026-06-01T10:00:00Z', end_date: null, location_name: null, location_lat: null, location_lng: null,
  price_type: 'free', price_amount: null, price_currency: null, created_at: '2026-01-01T00:00:00Z',
});

// a: enrolled, subscribed club | b: subscribed club only | c: enrolled, unsubscribed club | d: neither
const EVENTS = [
  ev('a', 'Robot Night', 'TECH', 'c-sub'),
  ev('b', 'Jazz Evening', 'MUSIC', 'c-sub'),
  ev('c', 'Chess Cup', 'GAMES', 'c-other'),
  ev('d', 'Yoga Morning', 'SPORTS', 'c-other'),
];
const ENROLLED = ['c', 'a']; // deliberately not in event order: the output must follow the events' order
const SUBSCRIBED = ['c-sub'];
const ids = (es: Event[]) => es.map((e) => e.id);
const run = (filter: SubscriptionFilter, query: string) => ids(filterHomeEvents(EVENTS, query, filter, ENROLLED, SUBSCRIBED));

describe('R3 EP: filter x query', () => {
  it.each([
    ['All', 'empty', SubscriptionFilter.All, '', ['a', 'b', 'c', 'd']],
    ['All', 'title hit', SubscriptionFilter.All, 'robot', ['a']],
    ['All', 'category hit', SubscriptionFilter.All, 'music', ['b']],
    ['All', 'case-variant hit', SubscriptionFilter.All, 'ROBOT', ['a']],
    ['All', 'no hit', SubscriptionFilter.All, 'zzz', []],
    ['For You', 'empty', SubscriptionFilter.Subscribed, '', ['a', 'c', 'b']],
    ['For You', 'title hit', SubscriptionFilter.Subscribed, 'robot', ['a']],
    ['For You', 'category hit', SubscriptionFilter.Subscribed, 'music', ['b']],
    ['For You', 'case-variant hit', SubscriptionFilter.Subscribed, 'ROBOT', ['a']],
    ['For You', 'no hit', SubscriptionFilter.Subscribed, 'zzz', []],
  ])('%s, %s query (%j) -> %j', (_f, _q, filter, query, expected) => {
    expect(run(filter, query)).toEqual(expected);
  });
});

describe('R3 For You ordering', () => {
  const forYou = run(SubscriptionFilter.Subscribed, '');
  it('enrolled events first, in their original order, then non-enrolled events from subscribed clubs', () => {
    expect(forYou).toEqual(['a', 'c', 'b']);
  });
  it('an enrolled event from an unsubscribed club still shows', () => {
    expect(forYou).toContain('c');
  });
  it('nothing is duplicated (an enrolled event from a subscribed club appears once)', () => {
    expect(new Set(forYou).size).toBe(forYou.length);
    expect(forYou.filter((id) => id === 'a')).toHaveLength(1);
  });
  it('an event that is neither enrolled nor from a subscribed club is excluded', () => {
    expect(forYou).not.toContain('d');
  });
});

describe('R3 property (fast-check, seed 20261127, 200 runs)', () => {
  const WORDS = ['Robot', 'Jazz', 'Chess', 'Yoga', 'Music', 'Talk'];
  const arbEvents = fc.uniqueArray(fc.integer({ min: 0, max: 99 }), { maxLength: 25 }).chain((nums) =>
    fc.tuple(...nums.map((n) => fc.record({
      title: fc.constantFrom(...WORDS), category: fc.constantFrom('TECH', 'MUSIC', 'GAMES'), club: fc.integer({ min: 1, max: 4 }),
    }).map((r) => ev(`e${n}`, `${r.title} ${n}`, r.category, `club-${r.club}`)))));
  it('the output is a subset of the input with no duplicates; All with an empty query is the input unchanged', () => {
    fc.assert(
      fc.property(arbEvents, fc.array(fc.boolean(), { maxLength: 25 }), fc.subarray([1, 2, 3, 4]), fc.constantFrom('', 'o', 'ROB', 'music', 'zzz'),
        fc.constantFrom(SubscriptionFilter.All, SubscriptionFilter.Subscribed),
        (events, enrolledFlags, clubs, query, filter) => {
          const enrolled = events.filter((_, i) => enrolledFlags[i]).map((e) => e.id);
          const out = filterHomeEvents(events, query, filter, enrolled, clubs.map((c) => `club-${c}`));
          expect(out.every((e) => events.includes(e))).toBe(true);
          expect(new Set(out).size).toBe(out.length);
          if (filter === SubscriptionFilter.All && query === '') expect(out).toEqual(events);
        }),
      { numRuns: 200, seed: 20261127 }
    );
  });
});

/**
 * Finding 48: Home ("All" and "For You") shows only events that have not ended yet.
 * Spec: end = end_date, or start_date when end_date is null; shown iff end >= now (an event that has
 * started but not ended is shown; end == now is still shown, only end < now is hidden). Unparseable
 * dates are shown (nothing is hidden on bad data). The Calendar is not affected.
 * Technique: EP over end time {past, future, == now} x end source {end_date, start_date fallback},
 * plus the boundary and an unparseable class; each case under All and For You. Now = NOW (pinned).
 */
describe('F48 Home hides events that have ended', () => {
  const at = (offsetMs: number) => new Date(Date.parse(NOW) + offsetMs).toISOString();
  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;
  // Enrolled and from a subscribed club, so "For You" would show it if it were not past.
  const timed = (id: string, start_date: string, end_date: string | null): Event =>
    ({ ...ev(id, `Timed ${id}`, 'TECH', 'c-sub'), start_date, end_date });
  const show = (e: Event, filter: SubscriptionFilter) =>
    ids(filterHomeEvents([e], '', filter, [e.id], ['c-sub']));
  const FILTERS: Array<[string, SubscriptionFilter]> = [['All', SubscriptionFilter.All], ['For You', SubscriptionFilter.Subscribed]];

  const CASES: Array<[string, string, string | null, boolean]> = [
    ['ended yesterday (enrolled)', at(-DAY - 2 * HOUR), at(-DAY), false],
    ['ends in 1 minute', at(-HOUR), at(MIN), true],
    ['started 1 hour ago, still running', at(-HOUR), at(HOUR), true],
    ['boundary: end == now (shown)', at(-HOUR), at(0), true],
    ['no end time, start in the past', at(-MIN), null, false],
    ['no end time, start == now (shown)', at(0), null, true],
    ['no end time, start in the future', at(DAY), null, true],
    ['unparseable dates (shown, unchanged)', 'not-a-date', null, true],
  ];

  describe.each(FILTERS)('%s', (_name, filter) => {
    it.each(CASES)('%s', (_label, start, end, shown) => {
      expect(show(timed('t', start, end), filter)).toEqual(shown ? ['t'] : []);
    });
  });

  describe('mixed list: past events drop out, query and For You ordering unchanged', () => {
    const MIXED = [
      timed('past-enrolled', at(-2 * DAY), at(-DAY)),
      ev('a', 'Robot Night', 'TECH', 'c-sub'),
      timed('past-sub', at(-HOUR), null),
      ev('b', 'Jazz Evening', 'MUSIC', 'c-sub'),
      ev('c', 'Chess Cup', 'GAMES', 'c-other'),
      { ...ev('past-robot', 'Robot Old', 'TECH', 'c-sub'), start_date: at(-DAY), end_date: null },
      ev('d', 'Yoga Morning', 'SPORTS', 'c-other'),
    ];
    const ENROLLED_MIXED = ['past-enrolled', 'c', 'a'];
    const go = (filter: SubscriptionFilter, query: string) =>
      ids(filterHomeEvents(MIXED, query, filter, ENROLLED_MIXED, SUBSCRIBED));
    it.each([
      ['All, empty query', SubscriptionFilter.All, '', ['a', 'b', 'c', 'd']],
      ['All, query "robot"', SubscriptionFilter.All, 'robot', ['a']],
      ['For You, empty query', SubscriptionFilter.Subscribed, '', ['a', 'c', 'b']],
      ['For You, query "robot"', SubscriptionFilter.Subscribed, 'robot', ['a']],
    ])('%s', (_label, filter, query, expected) => {
      expect(go(filter, query)).toEqual(expected);
    });
  });
});
