/**
 * Pin the wall clock (Date only) for tests whose result depends on "now", e.g. finding 48:
 * Home hides events that have already ended (src/ui/hooks/filterHomeEvents.ts).
 * Only Date is faked: timers, microtasks and performance stay real, so findBy*, waitFor and
 * performance.now() behave exactly as without the pin.
 */
const KEEP_REAL = [
  'hrtime', 'nextTick', 'performance', 'queueMicrotask',
  'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback',
  'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout',
] as const;

export function pinDate(iso: string): void {
  jest.useFakeTimers({ now: new Date(iso), doNotFake: [...KEEP_REAL] });
}

export function unpinDate(): void {
  jest.useRealTimers();
}
