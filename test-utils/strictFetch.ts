// No-network guard for hook tests. Replaces global.fetch with a jest.fn that never reaches the
// network: calls to nominatim.openstreetmap.org go to `handler` (if one is given), anything else is
// recorded in `unexpected` and rejected. Tests assert `unexpected` is empty in afterEach.

export const NOMINATIM_PREFIX = 'https://nominatim.openstreetmap.org/';

export interface FakeResponse {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}

export type FetchHandler = (url: string, init?: { headers?: Record<string, string> }) => Promise<FakeResponse>;

export function nominatimResponse(names: string[], ok = true, status = 200): FakeResponse {
  return {
    ok,
    status,
    json: async () => names.map((n, i) => ({ lat: String(46.5 + i), lon: String(6.6 + i), display_name: n })),
  };
}

export function installStrictFetch(getHandler: () => FetchHandler | null = () => null) {
  const g = globalThis as unknown as { fetch: unknown };
  const original = g.fetch;
  const unexpected: string[] = [];
  const mock = jest.fn(async (input: unknown, init?: { headers?: Record<string, string> }) => {
    const url = String(input);
    const handler = getHandler();
    if (handler && url.startsWith(NOMINATIM_PREFIX)) return handler(url, init);
    unexpected.push(url);
    throw new Error(`Unexpected network call in a test: ${url}`);
  });
  g.fetch = mock;
  return {
    mock,
    unexpected,
    restore: () => { g.fetch = original; },
  };
}
