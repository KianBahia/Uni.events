/**
 * R15: Nominatim request rate bounded (useAddEditEventViewModel.onLocationQueryChange and
 * nominatimLocationRepository.search). Spec (docs/testing/requirements.md R15): no request for
 * queries shorter than 3 characters (read as meaningful characters: whitespace does not count), and
 * at most one request per 600 ms typing burst, which keeps the app within Nominatim's usage limit of
 * 1 request/s. The 1 request/s claim is measured directly (sliding-window test).
 *
 * Jest fake timers make the timing deterministic. global.fetch is a strict jest.fn (test-utils/
 * strictFetch.ts): only nominatim.openstreetmap.org is answered, with canned JSON; anything else
 * fails the test. Nothing reaches the network.
 */
import { Alert } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { FakeResponse, FetchHandler, installStrictFetch, nominatimResponse } from '../../test-utils/strictFetch';

jest.mock('../../src/model/db/repositoryFactory', () => ({
  eventRepository: { getNewUid: () => 'x', createEvent: jest.fn(), updateEvent: jest.fn(), getEvent: jest.fn(async () => null) },
  userRepository: { getCurrentUser: jest.fn(async () => ({ id: 'admin-1', university_id: 'uni-1' })) },
}));
jest.mock('../../src/model/storage/imageUpload', () => ({ uploadImage: jest.fn() }));

// eslint-disable-next-line import/first
import { useAddEditEventViewModel } from '../../src/ui/hooks/useAddEditEventViewModel';

const queryOf = (url: string) => new URL(url).searchParams.get('q') ?? '';
let handler: FetchHandler | null;
let net: ReturnType<typeof installStrictFetch>;
let callTimes: number[];

beforeEach(() => {
  jest.useFakeTimers();
  callTimes = [];
  handler = async (url) => nominatimResponse([`Result for ${queryOf(url)}`]);
  net = installStrictFetch(() => (handler ? (url, init) => { callTimes.push(Date.now()); return handler!(url, init); } : null));
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});
afterEach(() => {
  expect(net.unexpected).toEqual([]);
  net.restore();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

function setup() {
  const hook = renderHook(() => useAddEditEventViewModel('club-1', null));
  const type = (q: string) => act(() => { hook.result.current.onLocationQueryChange(q); });
  const advance = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
  return { hook, type, advance };
}
const calls = () => net.mock.mock.calls.map((c) => queryOf(String(c[0])));

describe('R15 query length (BVA)', () => {
  it("'ab' (2 characters) sends no request", async () => {
    const { type, advance } = setup();
    type('ab');
    await advance(2000);
    expect(net.mock).not.toHaveBeenCalled();
  });

  it("'abc' (3 characters) sends exactly 1 request, 600 ms later", async () => {
    const { type, advance } = setup();
    type('abc');
    await advance(600);
    expect(calls()).toEqual(['abc']);
  });

  it("'abc' then 'ab' within 600 ms sends nothing more and clears the suggestions", async () => {
    const { hook, type, advance } = setup();
    type('Lausanne');
    await advance(600);
    expect(hook.result.current.locationSuggestions).toHaveLength(1);
    type('abc');
    await advance(300);
    type('ab');
    await advance(2000);
    expect(calls()).toEqual(['Lausanne']);
    expect(hook.result.current.locationSuggestions).toEqual([]);
  });

  // RED (R15, finding 26): the length check counts whitespace.
  it.each([
    ['three spaces', '   '],
    ['two letters and a trailing space', 'ab '],
  ])('%s (%j: under 3 meaningful characters) sends no request', async (_l, q) => {
    const { type, advance } = setup();
    type(q);
    await advance(2000);
    expect(net.mock).not.toHaveBeenCalled();
  });
});

describe('R15 debounce timing (BVA, fake timers)', () => {
  it('599 ms after the last key: no request; at 600 ms: exactly 1', async () => {
    const { type, advance } = setup();
    type('abc');
    await advance(599);
    expect(net.mock).not.toHaveBeenCalled();
    await advance(1);
    expect(calls()).toEqual(['abc']);
  });

  it('typing a, ab, abc, abcd, abcde 100 ms apart sends 1 request, for abcde, 600 ms after the last key', async () => {
    const { type, advance } = setup();
    const t0 = Date.now();
    for (const q of ['a', 'ab', 'abc', 'abcd']) { type(q); await advance(100); }
    type('abcde'); // last key at t0 + 400
    await advance(599);
    expect(net.mock).not.toHaveBeenCalled();
    await advance(1);
    expect(calls()).toEqual(['abcde']);
    expect(callTimes).toEqual([t0 + 400 + 600]);
  });
});

describe('R15 request shape', () => {
  it('goes to nominatim.openstreetmap.org with the query URI-encoded, limit=5 and a User-Agent', async () => {
    const { type, advance } = setup();
    type('Café & Bar');
    await advance(600);
    expect(net.mock).toHaveBeenCalledTimes(1);
    const [rawUrl, init] = net.mock.mock.calls[0] as [string, { headers?: Record<string, string> }];
    const url = new URL(rawUrl);
    expect(url.hostname).toBe('nominatim.openstreetmap.org');
    expect(url.searchParams.get('q')).toBe('Café & Bar');
    expect(rawUrl).toContain(`q=${encodeURIComponent('Café & Bar')}`);
    expect(url.searchParams.get('limit')).toBe('5');
    expect(init?.headers?.['User-Agent']).toBeTruthy();
  });
});

// RED (finding 27): a 600 ms debounce allows a request every ~650 ms. Run 1: max 2 per 1000 ms window,
// min gap 650 ms, 17 calls in 10 s. The requirement's own justification does not hold.
describe('R15 the 1 request/s claim (sliding-window measurement)', () => {
  it('a user typing one character every 650 ms for 10 s never causes more than 1 request in any 1000 ms window', async () => {
    const { type, advance } = setup();
    const t0 = Date.now();
    let q = 'abc';
    type(q);
    while (Date.now() - t0 < 10_000) {
      await advance(650);
      q += 'x';
      type(q);
    }
    await advance(1000); // let the last debounce fire
    const times = callTimes.map((t) => t - t0);
    const maxInWindow = Math.max(0, ...times.map((s) => times.filter((t) => t >= s && t < s + 1000).length));
    const gaps = times.slice(1).map((t, i) => t - times[i]);
    const minGap = gaps.length ? Math.min(...gaps) : null;
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ case: 'rate-650ms-typing-10s', calls: times.length, maxPer1000msWindow: maxInWindow, minGapMs: minGap, firstTimesMs: times.slice(0, 4) })}`);
    expect(maxInWindow).toBeLessThanOrEqual(1);
  });
});

// RED (finding 28): no stale-response guard; the last response to ARRIVE wins.
describe('R15 stale responses', () => {
  it("a slow 'Lau' response arriving after 'Lausanne' does not overwrite Lausanne's suggestions", async () => {
    const { hook, type, advance } = setup();
    let releaseLau: (r: FakeResponse) => void = () => undefined;
    handler = (url) => {
      if (queryOf(url) === 'Lau') return new Promise<FakeResponse>((resolve) => { releaseLau = resolve; });
      return Promise.resolve(nominatimResponse(['Lausanne, Vaud']));
    };
    type('Lau');
    await advance(600); // 'Lau' request is in flight
    type('Lausanne');
    // GREEN edit (timing only, approved): requests are now at least 1000 ms apart (finding 27), so
    // 'Lausanne' starts 1000 ms after 'Lau' instead of 600 ms. Was: advance(600).
    await advance(1000); // 'Lausanne' answers
    expect(hook.result.current.locationSuggestions.map((l) => l.name)).toEqual(['Lausanne, Vaud']);
    await act(async () => { releaseLau(nominatimResponse(['Lauterbrunnen'])); await Promise.resolve(); });
    await advance(0);
    expect(hook.result.current.locationSuggestions.map((l) => l.name)).toEqual(['Lausanne, Vaud']);
  });
});

// RED (finding 29): the debounce timer is not cleared on unmount. Run 1: 1 request, 1 timer left.
describe('R15 unmount during the debounce', () => {
  it('unmounting during the 600 ms wait sends no request and leaves no pending timer', async () => {
    const { hook, type, advance } = setup();
    const baseline = jest.getTimerCount();
    type('abc');
    await advance(300);
    hook.unmount();
    const afterUnmount = jest.getTimerCount();
    await advance(1000);
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ case: 'unmount', baselineTimers: baseline, timersAfterUnmount: afterUnmount, fetchCalls: net.mock.mock.calls.length })}`);
    expect(net.mock).not.toHaveBeenCalled(); // main check
    expect(afterUnmount).toBe(baseline);
  });
});

describe('R15 errors leave a usable form', () => {
  it.each([
    ['fetch rejects', () => Promise.reject(new Error('offline'))],
    ['response not ok (HTTP 503)', () => Promise.resolve(nominatimResponse([], false, 503))],
  ])('%s -> no suggestions, and searching is false again', async (_l, failing) => {
    const { hook, type, advance } = setup();
    handler = failing as FetchHandler;
    type('abc');
    await advance(600);
    await advance(0);
    expect(net.mock).toHaveBeenCalledTimes(1);
    expect(hook.result.current.locationSuggestions).toEqual([]);
    expect(hook.result.current.isLocationSearching).toBe(false);
  });
});

// GREEN addition (Stryker run 3, class (c) gaps; new block, the tests above are unchanged).
describe('R15 (mutation gaps): field text, spinner, gap timing, and stale results after a short query', () => {
  it('the field keeps the text as typed, and the request uses it without surrounding spaces', async () => {
    const { hook, type, advance } = setup();
    type('  Lausanne  ');
    expect(hook.result.current.form.locationQuery).toBe('  Lausanne  ');
    await advance(600);
    expect(calls()).toEqual(['Lausanne']);
  });

  it('a request deferred by the 1000 ms gap starts exactly when the gap ends', async () => {
    const { type, advance } = setup();
    const t0 = Date.now();
    type('Lau');
    await advance(600); // first request at t0 + 600
    type('Lausanne'); // its debounce ends at t0 + 1200, inside the gap
    await advance(1000);
    expect(callTimes.map((t) => t - t0)).toEqual([600, 1600]);
    expect(calls()).toEqual(['Lau', 'Lausanne']);
  });

  it('shows the searching state while a request is in flight; a short query ends it and clears suggestions', async () => {
    const { hook, type, advance } = setup();
    let release: (r: FakeResponse) => void = () => undefined;
    handler = () => new Promise<FakeResponse>((resolve) => { release = resolve; });
    type('Lausanne');
    await advance(600);
    expect(hook.result.current.isLocationSearching).toBe(true);
    type('La');
    expect(hook.result.current.isLocationSearching).toBe(false);
    await act(async () => { release(nominatimResponse(['Lausanne, Vaud'])); await Promise.resolve(); });
    await advance(0);
    expect(hook.result.current.locationSuggestions).toEqual([]);
  });

  it("a slow response from before a short query cannot overwrite the next query's results", async () => {
    const { hook, type, advance } = setup();
    let releaseLau: (r: FakeResponse) => void = () => undefined;
    handler = (url) => {
      if (queryOf(url) === 'Lau') return new Promise<FakeResponse>((resolve) => { releaseLau = resolve; });
      return Promise.resolve(nominatimResponse(['Lausanne, Vaud']));
    };
    type('Lau');
    await advance(600); // 'Lau' in flight
    type('La'); // short: cancels it
    type('Laus');
    await advance(1000); // 'Laus' request (after the gap) answers
    expect(hook.result.current.locationSuggestions.map((l) => l.name)).toEqual(['Lausanne, Vaud']);
    await act(async () => { releaseLau(nominatimResponse(['Lauterbrunnen'])); await Promise.resolve(); });
    await advance(0);
    expect(hook.result.current.locationSuggestions.map((l) => l.name)).toEqual(['Lausanne, Vaud']);
  });
});
