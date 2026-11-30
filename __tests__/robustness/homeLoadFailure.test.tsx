/**
 * R13 (robustness): Home screen load() failure handling. TDD bug fix, red phase.
 * Spec: docs/testing/requirements.md (R13, finding 2). Technique: fault injection, with repository
 * methods mocked to reject.
 *
 * Bugs in app/(tabs)/index.tsx load()/onRefresh, and the tests that pin them:
 *   (a) getAllEvents / getCurrentUser rejects -> unhandled rejection, blank list    H1, H2, H5
 *   (b) load() rejects during pull-to-refresh -> spinner never stops               H3
 *   (c) only the user-dependent calls reject -> fetched events must still show     H4
 *   control: the happy path shows no error                                          H6
 *
 * Every test waits for the faulty call, flushes pending promises, then asserts synchronously,
 * so a failure is an assertion failure rather than a findBy timeout.
 *
 * Unhandled rejections: a process.on('unhandledRejection') probe was tried and does not fire
 * inside Jest's sandbox (0 events, listenerCount 0). It was removed rather than kept as a vacuous
 * assertion. Jest itself fails a test whose promise rejection goes unhandled, reporting the
 * injected error ("Network request failed"), so a leaked rejection still fails these tests.
 */
import React from 'react';
import { FlatList } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import '../../src/i18n'; // the Home screen relies on the app root to initialise i18n
import HomeTab from '../../app/(tabs)/index';
import { eventRepositoryLocal } from '../../src/model/event/eventRepositoryLocal';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';
import { pinDate, unpinDate } from '../../test-utils/pinnedDate';

// Finding 48: Home hides ended events; "now" is pinned before the seeded events (assertions unchanged).
beforeAll(() => pinDate('2025-11-01T00:00:00.000Z'));
afterAll(unpinDate);

const LOAD_ERROR = 'Failed to load events'; // errors.loading_events_generic
const RETRY = 'Retry'; // errors.retry
const SEEDED_EVENT = 'Satellite Symposium';
const failure = () => new Error('Network request failed');

/** Let pending promises settle before asserting. */
const flush = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });

beforeEach(() => {
  userRepositoryLocal.simulateLogin('user101');
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('R13 Home load() failure handling', () => {
  it('H1 getAllEvents rejects: error message with a retry action (a)', async () => {
    const spy = jest.spyOn(eventRepositoryLocal, 'getAllEvents').mockRejectedValue(failure());
    const { getByText } = render(<HomeTab />);
    await waitFor(() => expect(spy).toHaveBeenCalled());
    await flush();

    expect(getByText(LOAD_ERROR)).toBeTruthy();
    expect(getByText(RETRY)).toBeTruthy();
  });

  it('H2 getCurrentUser rejects: error message with a retry action (a)', async () => {
    const spy = jest.spyOn(userRepositoryLocal, 'getCurrentUser').mockRejectedValue(failure());
    const { getByText } = render(<HomeTab />);
    await waitFor(() => expect(spy).toHaveBeenCalled());
    await flush();

    expect(getByText(LOAD_ERROR)).toBeTruthy();
    expect(getByText(RETRY)).toBeTruthy();
  });

  it('H3 pull-to-refresh while load rejects: the refresh spinner stops (b)', async () => {
    const { findByText, UNSAFE_getByType } = render(<HomeTab />);
    await findByText(SEEDED_EVENT);

    const spy = jest.spyOn(eventRepositoryLocal, 'getAllEvents').mockRejectedValueOnce(failure());
    const refreshControl = () => UNSAFE_getByType(FlatList).props.refreshControl;
    act(() => {
      // In red, onRefresh itself rejects; swallow it here, because H3 is only about the spinner.
      refreshControl().props.onRefresh().catch(() => {});
    });
    await waitFor(() => expect(spy).toHaveBeenCalled());
    await flush();

    expect(refreshControl().props.refreshing).toBe(false);
  });

  it('H4 only getEnrolledEventIds rejects: the fetched events still render (c)', async () => {
    const spy = jest.spyOn(userRepositoryLocal, 'getEnrolledEventIds').mockRejectedValue(failure());
    const { getByText } = render(<HomeTab />);
    await waitFor(() => expect(spy).toHaveBeenCalled());
    await flush();

    expect(getByText(SEEDED_EVENT)).toBeTruthy();
  });

  it('H5 retry after a failure: second load succeeds, events render, error disappears (a)', async () => {
    const spy = jest.spyOn(eventRepositoryLocal, 'getAllEvents').mockRejectedValueOnce(failure());
    const { getByText, queryByText, findByText } = render(<HomeTab />);
    await waitFor(() => expect(spy).toHaveBeenCalled());
    await flush();
    expect(getByText(LOAD_ERROR)).toBeTruthy();

    fireEvent.press(getByText(RETRY));
    await findByText(SEEDED_EVENT);
    expect(queryByText(LOAD_ERROR)).toBeNull();
  });

  it('H6 control: the happy path shows events and no error', async () => {
    const { findByText, queryByText } = render(<HomeTab />);
    await findByText(SEEDED_EVENT);
    await flush();

    expect(queryByText(LOAD_ERROR)).toBeNull();
  });
});
