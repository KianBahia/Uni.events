/**
 * R6: admin event form validation (src/ui/hooks/useAddEditEventViewModel.ts, submit()).
 * Spec (docs/testing/requirements.md R6): saving is refused, with a field error, when the title or
 * description is empty or whitespace-only, or when the start date/time is missing or invalid.
 *
 * Oracle: the EFFECT. Every row checks whether eventRepository.createEvent was called (and with what),
 * not only which error string is shown. Valid rows must save the exact instant the admin typed
 * (TZ=UTC for the whole run, jest.globalSetup.js).
 *
 * The end-date and price blocks are characterisation (not part of R6): a defect there is recorded as
 * it.failing with a finding number. No network: a strict fetch guard fails on any call.
 */
import { Alert } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { installStrictFetch } from '../../test-utils/strictFetch';

const mockCreateEvent = jest.fn();
const mockUpdateEvent = jest.fn();
jest.mock('../../src/model/db/repositoryFactory', () => ({
  eventRepository: {
    getNewUid: () => 'new-event-id',
    createEvent: (...a: unknown[]) => mockCreateEvent(...a),
    updateEvent: (...a: unknown[]) => mockUpdateEvent(...a),
    getEvent: jest.fn(async () => null),
  },
  userRepository: {
    getCurrentUser: jest.fn(async () => ({ id: 'admin-1', university_id: 'uni-1' })),
  },
}));
jest.mock('../../src/model/storage/imageUpload', () => ({ uploadImage: jest.fn() }));

// eslint-disable-next-line import/first
import { useAddEditEventViewModel } from '../../src/ui/hooks/useAddEditEventViewModel';

type VM = ReturnType<typeof useAddEditEventViewModel>;
type Fields = Record<string, string>;

let net: ReturnType<typeof installStrictFetch>;
beforeEach(() => {
  mockCreateEvent.mockReset().mockResolvedValue({ success: true });
  mockUpdateEvent.mockReset().mockResolvedValue({ success: true });
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  net = installStrictFetch();
});
afterEach(() => {
  expect(net.unexpected).toEqual([]);
  expect(net.mock).not.toHaveBeenCalled();
  net.restore();
  jest.restoreAllMocks();
});

const VALID = { title: 'Robotics night', description: 'Build a robot', startDateRaw: '2026-02-10', startTimeRaw: '18:00' };

async function submitWith(fields: Fields) {
  const hook = renderHook(() => useAddEditEventViewModel('club-1', null));
  act(() => {
    for (const [k, v] of Object.entries(fields)) hook.result.current.update(k as keyof VM['form'], v as never);
  });
  await act(async () => { await hook.result.current.submit(); });
  return hook.result.current;
}
const saved = () => mockCreateEvent.mock.calls[0]?.[0];

describe('R6 title and description: empty or whitespace-only is refused (EP)', () => {
  it.each([
    ['empty', ''],
    ['one space', ' '],
    ['tab and newline', '\t\n'],
  ])('title %s -> title error, nothing saved', async (_l, title) => {
    const vm = await submitWith({ ...VALID, title });
    expect(vm.titleError).not.toBeNull();
    expect(mockCreateEvent).not.toHaveBeenCalled();
  });

  it.each([
    ['empty', ''],
    ['one space', ' '],
    ['tab and newline', '\t\n'],
  ])('description %s -> description error, nothing saved', async (_l, description) => {
    const vm = await submitWith({ ...VALID, description });
    expect(vm.descError).not.toBeNull();
    expect(mockCreateEvent).not.toHaveBeenCalled();
  });

  it.each([
    ['single character', 'a', 'a'],
    ['padded with spaces (saved trimmed)', '  a  ', 'a'],
  ])('title %s -> saved once, title trimmed', async (_l, title, expected) => {
    const vm = await submitWith({ ...VALID, title });
    expect(vm.titleError).toBeNull();
    expect(mockCreateEvent).toHaveBeenCalledTimes(1);
    expect(saved().title).toBe(expected);
  });

  it.each([
    ['single character', 'a', 'a'],
    ['padded with spaces (saved trimmed)', '  a  ', 'a'],
  ])('description %s -> saved once, description trimmed', async (_l, description, expected) => {
    const vm = await submitWith({ ...VALID, description });
    expect(vm.descError).toBeNull();
    expect(mockCreateEvent).toHaveBeenCalledTimes(1);
    expect(saved().description).toBe(expected);
  });

  it('an empty form shows all three errors at once and saves nothing', async () => {
    const vm = await submitWith({});
    expect(vm.titleError).not.toBeNull();
    expect(vm.descError).not.toBeNull();
    expect(vm.dateError).not.toBeNull();
    expect(mockCreateEvent).not.toHaveBeenCalled();
  });
});

describe('R6 start date/time: missing (EP)', () => {
  it.each([
    ['date missing', '', '18:00'],
    ['time missing', '2026-02-10', ''],
    ['both missing', '', ''],
  ])('%s -> date error, nothing saved', async (_l, startDateRaw, startTimeRaw) => {
    const vm = await submitWith({ ...VALID, startDateRaw, startTimeRaw });
    expect(vm.dateError).not.toBeNull();
    expect(mockCreateEvent).not.toHaveBeenCalled();
  });
});

describe('R6 start date/time: valid boundaries save the exact instant typed (BVA, TZ=UTC)', () => {
  it.each([
    ['first minute of the day', '2026-02-10', '00:00', '2026-02-10T00:00:00.000Z'],
    ['last minute of the day', '2026-02-10', '23:59', '2026-02-10T23:59:00.000Z'],
    ['leap day', '2028-02-29', '12:00', '2028-02-29T12:00:00.000Z'],
  ])('%s %s %s -> saved once as %s', async (_l, startDateRaw, startTimeRaw, iso) => {
    const vm = await submitWith({ ...VALID, startDateRaw, startTimeRaw });
    expect(vm.dateError).toBeNull();
    expect(mockCreateEvent).toHaveBeenCalledTimes(1);
    expect(saved().start_date).toBe(iso);
  });
});

// RED (R6): the four impossible dates roll over into the next month (finding 23) and 24:00 becomes
// midnight of the next day (finding 24); buildISO only rejects NaN. The other rows already pass.
describe('R6 start date/time: invalid values are refused (BVA)', () => {
  it.each([
    ['day 30 in February', '2026-02-30', '10:00'],
    ['day 31 in February', '2026-02-31', '10:00'],
    ['day 31 in April', '2026-04-31', '10:00'],
    ['29 February in a non-leap year', '2027-02-29', '10:00'],
    ['day 32', '2026-02-32', '10:00'],
    ['month 13', '2026-13-01', '10:00'],
    ['month without leading zero', '2026-2-10', '10:00'],
    ['hour 24:00', '2026-02-10', '24:00'],
    ['hour 24:30', '2026-02-10', '24:30'],
    ['minute 60', '2026-02-10', '23:60'],
    ['hour without leading zero', '2026-02-10', '9:00'],
    ['time with seconds', '2026-02-10', '10:00:00'],
    ['leading space in the date', ' 2026-02-10', '10:00'],
  ])('%s (%s %s) -> date error, nothing saved', async (_l, startDateRaw, startTimeRaw) => {
    const vm = await submitWith({ ...VALID, startDateRaw, startTimeRaw });
    // eslint-disable-next-line no-console
    if (mockCreateEvent.mock.calls.length) console.log(`OBS ${JSON.stringify({ startDateRaw, startTimeRaw, savedStart: saved().start_date })}`);
    expect(vm.dateError).not.toBeNull();
    expect(mockCreateEvent).not.toHaveBeenCalled();
  });
});

describe('characterisation (not R6): end date', () => {
  // Fixed (finding 30). RED run 1: start 18:00, end 17:00 was saved.
  it('an end before the start is refused', async () => {
    const vm = await submitWith({ ...VALID, endDateRaw: '2026-02-10', endTimeRaw: '17:00' });
    // eslint-disable-next-line no-console
    if (mockCreateEvent.mock.calls.length) console.log(`OBS ${JSON.stringify({ case: 'end-before-start', savedStart: saved().start_date, savedEnd: saved().end_date })}`);
    expect(vm.dateError).not.toBeNull();
    expect(mockCreateEvent).not.toHaveBeenCalled();
  });

  // Fixed (finding 31). RED run 1: saved with end_date null.
  it('an end date with no end time is refused with an error, not silently dropped', async () => {
    const vm = await submitWith({ ...VALID, endDateRaw: '2026-02-11', endTimeRaw: '' });
    // eslint-disable-next-line no-console
    if (mockCreateEvent.mock.calls.length) console.log(`OBS ${JSON.stringify({ case: 'end-date-without-time', savedEnd: saved().end_date })}`);
    expect(vm.dateError).not.toBeNull();
    expect(mockCreateEvent).not.toHaveBeenCalled();
  });
});

describe('characterisation (not R6): price', () => {
  const PAID = { ...VALID, priceType: 'paid' };

  // Fixed (finding 32). RED run 1: price_amount NaN was saved.
  it("a non-numeric amount ('abc') is refused, never saved as NaN", async () => {
    await submitWith({ ...PAID, priceAmount: 'abc' });
    // eslint-disable-next-line no-console
    if (mockCreateEvent.mock.calls.length) console.log(`OBS ${JSON.stringify({ case: 'price-abc', savedAmount: String(saved().price_amount) })}`);
    expect(mockCreateEvent).not.toHaveBeenCalled();
  });

  // Fixed (finding 33). RED run 1: price_amount -5 was saved.
  it("a negative amount ('-5') is refused", async () => {
    await submitWith({ ...PAID, priceAmount: '-5' });
    // eslint-disable-next-line no-console
    if (mockCreateEvent.mock.calls.length) console.log(`OBS ${JSON.stringify({ case: 'price-negative', savedAmount: saved().price_amount })}`);
    expect(mockCreateEvent).not.toHaveBeenCalled();
  });

  // Fixed (finding 34). RED run 1: price_amount 1 was saved.
  it("a Swiss decimal comma ('1,50') is saved as 1.5 or refused, never as 1", async () => {
    await submitWith({ ...PAID, priceAmount: '1,50' });
    const amount = mockCreateEvent.mock.calls.length ? saved().price_amount : 'refused';
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ case: 'price-comma', savedAmount: amount })}`);
    expect([1.5, 'refused']).toContain(amount);
  });
});

// GREEN addition (Stryker run 3, class (c) gaps; new block, the tests above are unchanged): valid
// values are saved as typed, errors clear once fixed, and a free event ignores the price field.
describe('R6 (mutation gaps): valid input is saved as typed, and errors clear once fixed', () => {
  it.each([
    ['whole francs', 'paid', '25', 25],
    ['two decimals', 'paid', '12.50', 12.5],
    ['decimal comma', 'paid', '12,5', 12.5],
    ['surrounding spaces', 'paid', ' 12.50 ', 12.5],
    ['donation', 'donation', '5', 5],
  ])('price %s (%s %j) is saved as %d', async (_l, priceType, priceAmount, expected) => {
    const vm = await submitWith({ ...VALID, priceType, priceAmount });
    expect(vm.priceError).toBeNull();
    expect(mockCreateEvent).toHaveBeenCalledTimes(1);
    expect(saved().price_amount).toBe(expected);
  });

  it.each([
    ['letters', 'abc'],
    ['trailing letters', '12abc'],
  ])('price with %s (%j) is refused and the price field shows an error', async (_l, priceAmount) => {
    const vm = await submitWith({ ...VALID, priceType: 'paid', priceAmount });
    expect(vm.priceError).toEqual(expect.any(String));
    expect(vm.priceError).not.toBe('');
    expect(mockCreateEvent).not.toHaveBeenCalled();
  });

  it('a free event ignores a leftover invalid amount (switched from paid) and saves no price', async () => {
    const vm = await submitWith({ ...VALID, priceType: 'free', priceAmount: 'abc' });
    expect(vm.priceError).toBeNull();
    expect(mockCreateEvent).toHaveBeenCalledTimes(1);
    expect(saved().price_amount).toBeNull();
  });

  it("a date with a trailing space ('2026-02-10 ') is refused", async () => {
    const vm = await submitWith({ ...VALID, startDateRaw: '2026-02-10 ' });
    expect(vm.dateError).not.toBeNull();
    expect(mockCreateEvent).not.toHaveBeenCalled();
  });

  it('a valid end after the start is saved as the exact instant typed', async () => {
    const vm = await submitWith({ ...VALID, endDateRaw: '2026-02-10', endTimeRaw: '20:00' });
    expect(vm.dateError).toBeNull();
    expect(mockCreateEvent).toHaveBeenCalledTimes(1);
    expect(saved().end_date).toBe('2026-02-10T20:00:00.000Z');
  });

  it('field errors are non-empty messages, and all clear once the form is fixed and saved', async () => {
    const hook = renderHook(() => useAddEditEventViewModel('club-1', null));
    act(() => hook.result.current.update('priceType', 'paid'));
    act(() => hook.result.current.update('priceAmount', 'abc'));
    await act(async () => { await hook.result.current.submit(); });
    for (const e of [hook.result.current.titleError, hook.result.current.descError, hook.result.current.dateError, hook.result.current.priceError]) {
      expect(typeof e).toBe('string');
      expect((e as string).length).toBeGreaterThan(0);
    }
    expect(mockCreateEvent).not.toHaveBeenCalled();
    act(() => {
      for (const [k, v] of Object.entries({ ...VALID, priceAmount: '5' })) hook.result.current.update(k as keyof VM['form'], v as never);
    });
    await act(async () => { await hook.result.current.submit(); });
    expect(hook.result.current.titleError).toBeNull();
    expect(hook.result.current.descError).toBeNull();
    expect(hook.result.current.dateError).toBeNull();
    expect(hook.result.current.priceError).toBeNull();
    expect(mockCreateEvent).toHaveBeenCalledTimes(1);
  });
});
