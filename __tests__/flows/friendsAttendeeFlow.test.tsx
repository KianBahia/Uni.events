/**
 * R5: enrolment and friends-only attendee names. Integration-level flow tests over the fake
 * repositories. Requirement: docs/testing/requirements.md (R5); plan: docs/testing/test-plan.md.
 *
 * Clauses of R5 and the tests that assert them:
 *   C1 enrolling adds the user to the attendees exactly once   A1, A2, C3
 *   C2 unenrolling removes them                                 A3, C3
 *   C3 the event page names only attendees who are friends     B1-B6, C2, C4
 *   C4 ...excluding the viewer                                  B3, B6, C3
 *
 * Attendee partitions for C3/C4 (viewer = Alex): friend (B1), non-friend (B2), self (B3),
 * pending request sent by the viewer (B4) or received by the viewer (B5). Pending is the
 * boundary between friend and non-friend, so both directions are tested.
 *
 * Where R5 is silent, the expected outcome is taken from the code (userRepositoryLocal.ts
 * 133-152, useEventDetailsViewModel.ts 43-47, app/event-details/[id]/index.tsx 43-46, 143-144):
 *   A2 second enrol is rejected ("Already enrolled…"); A4 unenrol when not enrolled is rejected;
 *   A5 enrol/unenrol while logged out is rejected; B7 names are sorted alphabetically;
 *   C4 more than two friends are summarised as "A, B +N more".
 *
 * Not duplicated (already asserted elsewhere):
 *   - __tests__/flows/enrollmentFlow.test.ts: enrolled id listed / removed; enrolled user in attendees.
 *   - __tests__/screens/EventDetailsScreen.test.tsx: enrol button visible; "Enrolled" state; a loose
 *     "Attending|first to attend" match.
 *
 * Isolation: static imports. afterEach resets enrolments on event 3 and every friend request
 * through the public API, and beforeEach asserts the clean state so any leak fails loudly.
 */
import React from 'react';
import { fireEvent, render, renderHook, waitFor } from '@testing-library/react-native';
import EventDetailsScreen from '../../app/event-details/[id]/index';
import { useEventDetailsViewModel } from '../../src/ui/hooks/useEventDetailsViewModel';
import { userRepositoryLocal as repo } from '../../src/model/user/userRepositoryLocal';
import { ERROR_USER_NOT_LOGGED_IN } from '../../src/model/user/UserErrorConstants';

const EVENT = '3'; // "Free Pizza & Networking", no seeded enrolments
const ALEX = 'user101'; // viewer
const BELLA = 'user202';
const CHARLIE = 'user303';
const ADMIN = 'admin1'; // display name "Admin User"
const ALL = [ALEX, BELLA, CHARLIE, ADMIN, 'assocAdmin1'];

// ── helpers (public API only) ─────────────────────────────────────────

async function enrol(userId: string) {
  repo.simulateLogin(userId);
  const r = await repo.subscribeToEvent(EVENT);
  expect(r.success).toBe(true);
}

async function befriend(a: string, b: string) {
  repo.simulateLogin(a);
  expect((await repo.sendFriendRequest(b)).success).toBe(true);
  repo.simulateLogin(b);
  expect((await repo.acceptFriendRequest(a)).success).toBe(true);
}

async function request(from: string, to: string) {
  repo.simulateLogin(from);
  expect((await repo.sendFriendRequest(to)).success).toBe(true);
}

async function attendeeIds(): Promise<string[]> {
  return (await repo.getUsersEnrolledInEvent(EVENT)).map((u) => u.id);
}

async function resetState() {
  for (const u of ALL) {
    repo.simulateLogin(u);
    await repo.unsubscribeFromEvent(EVENT); // rejected if not enrolled, which is fine here
  }
  for (const x of ALL) {
    for (const y of ALL) {
      if (x === y) continue;
      repo.simulateLogin(x);
      await repo.removeFriend(y);
      await repo.declineFriendRequest(y);
    }
  }
}

/** Render the view model as Alex and wait until its async load has settled. */
async function loadAsAlex() {
  repo.simulateLogin(ALEX);
  const hook = renderHook(() => useEventDetailsViewModel(EVENT));
  await waitFor(() => expect(hook.result.current.state.status).toBe('success'));
  const state = hook.result.current.state;
  if (state.status !== 'success') throw new Error('not loaded');
  return state;
}

beforeEach(async () => {
  expect(await attendeeIds()).toEqual([]);
  expect(await repo.getFriends(ALEX)).toEqual([]);
  repo.simulateLogin(ALEX);
});

afterEach(async () => {
  jest.restoreAllMocks();
  await resetState();
  repo.simulateLogin(ALEX);
});

// ── A. Repository flow: C1, C2 ───────────────────────────────────────

describe('R5 A: enrolment through the repository', () => {
  it('A1 enrol adds the user to the attendees and the count goes 0 -> 1 (C1)', async () => {
    expect(await attendeeIds()).toHaveLength(0);
    expect(await repo.subscribeToEvent(EVENT)).toEqual({ success: true });
    expect(await attendeeIds()).toEqual([ALEX]);
  });

  it('A2 enrolling twice is rejected and leaves exactly one attendee entry (C1)', async () => {
    await repo.subscribeToEvent(EVENT);
    const second = await repo.subscribeToEvent(EVENT);
    expect(second.success).toBe(false);
    if (!second.success) expect(second.error.message).toBe(`Already enrolled in event: ${EVENT}`);
    expect(await attendeeIds()).toEqual([ALEX]);
  });

  it('A3 unenrol removes the user and the count goes 1 -> 0 (C2)', async () => {
    await repo.subscribeToEvent(EVENT);
    expect(await attendeeIds()).toHaveLength(1);
    expect(await repo.unsubscribeFromEvent(EVENT)).toEqual({ success: true });
    expect(await attendeeIds()).toEqual([]);
  });

  it('A4 unenrol when not enrolled is rejected and changes nothing (R5 silent; from code)', async () => {
    await enrol(BELLA);
    repo.simulateLogin(ALEX);
    const r = await repo.unsubscribeFromEvent(EVENT);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.message).toBe(`Not enrolled in event: ${EVENT}`);
    expect(await attendeeIds()).toEqual([BELLA]);
  });

  it('A5 enrol and unenrol while logged out are rejected and change nothing (R5 silent; from code)', async () => {
    await enrol(BELLA);
    repo.simulateLogin(null);
    for (const r of [await repo.subscribeToEvent(EVENT), await repo.unsubscribeFromEvent(EVENT)]) {
      expect(r.success).toBe(false);
      if (!r.success) expect(r.error.message).toBe(ERROR_USER_NOT_LOGGED_IN);
    }
    expect(await attendeeIds()).toEqual([BELLA]);
  });
});

// ── B. Name partitions through the view model: C3, C4 ────────────────

describe('R5 B: friend attendee names by attendee partition (viewer = Alex)', () => {
  it('B1 friend: named', async () => {
    await befriend(ALEX, BELLA);
    await enrol(BELLA);
    const s = await loadAsAlex();
    expect(s.friendAttendeeNames).toEqual(['Bella']);
  });

  it('B2 non-friend: counted but not named', async () => {
    await enrol(ADMIN);
    const s = await loadAsAlex();
    expect(s.attendees.map((u) => u.id)).toEqual([ADMIN]);
    expect(s.friendAttendeeNames).toEqual([]);
  });

  it('B3 self: the viewer is counted but not named', async () => {
    await enrol(ALEX);
    const s = await loadAsAlex();
    expect(s.attendees.map((u) => u.id)).toEqual([ALEX]);
    expect(s.friendAttendeeNames).toEqual([]);
  });

  it('B4 pending request sent by the viewer: not named (boundary)', async () => {
    await request(ALEX, CHARLIE);
    await enrol(CHARLIE);
    const s = await loadAsAlex();
    expect(s.friendAttendeeNames).toEqual([]);
  });

  it('B5 pending request received by the viewer: not named (boundary)', async () => {
    await request(CHARLIE, ALEX);
    await enrol(CHARLIE);
    const s = await loadAsAlex();
    expect(s.friendAttendeeNames).toEqual([]);
  });

  it('B6 all partitions at once: only the friend is named; all are counted', async () => {
    await befriend(ALEX, BELLA);
    await request(ALEX, CHARLIE);
    for (const u of [ALEX, BELLA, CHARLIE, ADMIN]) await enrol(u);
    const s = await loadAsAlex();
    expect(s.attendees).toHaveLength(4);
    expect(s.friendAttendeeNames).toEqual(['Bella']);
  });

  it('B7 several friends are named in alphabetical order (R5 silent; from code)', async () => {
    for (const f of [CHARLIE, ADMIN, BELLA]) await befriend(ALEX, f);
    for (const f of [CHARLIE, ADMIN, BELLA]) await enrol(f); // insertion order is not alphabetical
    const s = await loadAsAlex();
    expect(s.friendAttendeeNames).toEqual(['Admin User', 'Bella', 'Charlie']);
  });
});

// ── C. End to end through the event details screen: C1-C4 ───────────

describe('R5 C: event details screen (viewer = Alex)', () => {
  beforeEach(() => {
    jest.spyOn(require('expo-router'), 'useLocalSearchParams').mockReturnValue({ id: EVENT });
  });

  it('C1 no attendees: invites the viewer to be first, offers enrolment', async () => {
    const { findByText, getByText } = render(<EventDetailsScreen />);
    await findByText('Be the first to attend');
    expect(getByText('Enrol in event')).toBeTruthy();
  });

  it('C2 friend and non-friend attending: count includes both, only the friend is named', async () => {
    await befriend(ALEX, BELLA);
    await enrol(BELLA);
    await enrol(ADMIN);
    repo.simulateLogin(ALEX);
    const { findByText, queryByText } = render(<EventDetailsScreen />);
    await findByText('2 Attending · Bella');
    expect(queryByText(/Admin User/)).toBeNull();
  });

  it('C3 enrol then unenrol through the UI updates the count; the viewer is never named', async () => {
    await befriend(ALEX, BELLA);
    await enrol(BELLA);
    await enrol(ADMIN);
    repo.simulateLogin(ALEX);
    const { findByText, getByText, queryByText } = render(<EventDetailsScreen />);
    await findByText('2 Attending · Bella');

    fireEvent.press(getByText('Enrol in event'));
    await findByText('3 Attending · Bella');
    expect(getByText('Enrolled')).toBeTruthy();
    expect(queryByText(/Alex/)).toBeNull();
    expect(await attendeeIds()).toContain(ALEX);

    fireEvent.press(getByText('Enrolled'));
    await findByText('2 Attending · Bella');
    expect(getByText('Enrol in event')).toBeTruthy();
    expect(await attendeeIds()).not.toContain(ALEX);
  });

  it('C4 more than two friends are summarised as "A, B +N more" (R5 silent; from code)', async () => {
    for (const f of [CHARLIE, ADMIN, BELLA]) {
      await befriend(ALEX, f);
      await enrol(f);
    }
    repo.simulateLogin(ALEX);
    const { findByText } = render(<EventDetailsScreen />);
    await findByText('3 Attending · Admin User, Bella +1 more');
  });
});
