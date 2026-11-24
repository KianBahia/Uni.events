/**
 * State-transition table for the friend-request lifecycle (requirement R2).
 * Model and derivation: docs/testing/stt-friend-requests.md
 *
 * Kept outside __tests__/ so Jest doesn't treat it as a suite. It is pure data, so
 * the same table can drive any UserRepository implementation:
 *   - __tests__/model/friendRequestStateMachine.test.ts  (userRepositoryLocal, CI)
 *   - planned: __tests__/db/ run against userRepositorySupabase on a local Supabase
 *
 * The oracle is R2, not the code: where R2 is silent, the doc records where the
 * expected outcome came from.
 */
import type { FriendshipStatus } from '../src/model/user/userRepository';

/** States of the pair (A, B). A is the actor of the events below. */
export type State = 'S0' | 'S1' | 'S2' | 'S3';

/** How each state looks from A's side and from B's side (getFriendshipStatus). */
export const VIEW: Record<State, { a: FriendshipStatus; b: FriendshipStatus }> = {
  S0: { a: 'none', b: 'none' },
  S1: { a: 'pending_sent', b: 'pending_received' }, // A -> B pending
  S2: { a: 'pending_received', b: 'pending_sent' }, // B -> A pending
  S3: { a: 'friends', b: 'friends' },
};

export type Actor = 'A' | 'B';
export type Action = 'send' | 'accept' | 'decline' | 'remove';

/** One repository call, made by `actor` (null = nobody logged in) on `target`. */
export interface Step {
  actor: Actor | null;
  action: Action;
  target: Actor;
}

/** Public-API steps that bring a fresh repository into each start state. */
export const SETUP: Record<State, Step[]> = {
  S0: [],
  S1: [{ actor: 'A', action: 'send', target: 'B' }],
  S2: [{ actor: 'B', action: 'send', target: 'A' }],
  S3: [
    { actor: 'A', action: 'send', target: 'B' },
    { actor: 'B', action: 'accept', target: 'A' },
  ],
};

/** Valid-model events (E1–E5) and invalid events (I1–I5). */
export type EventId = 'E1' | 'E2' | 'E3' | 'E4' | 'E5' | 'I1' | 'I2' | 'I3' | 'I4' | 'I5';

export const EVENTS: Record<EventId, { label: string; step: Step }> = {
  E1: { label: 'A sends to B', step: { actor: 'A', action: 'send', target: 'B' } },
  E2: { label: 'B sends to A (reverse)', step: { actor: 'B', action: 'send', target: 'A' } },
  E3: { label: "A accepts B's request", step: { actor: 'A', action: 'accept', target: 'B' } },
  E4: { label: "A declines B's request", step: { actor: 'A', action: 'decline', target: 'B' } },
  E5: { label: 'A removes B', step: { actor: 'A', action: 'remove', target: 'B' } },
  I1: { label: 'A sends to self', step: { actor: 'A', action: 'send', target: 'A' } },
  I2: { label: 'logged out: send to B', step: { actor: null, action: 'send', target: 'B' } },
  I3: { label: 'logged out: accept B', step: { actor: null, action: 'accept', target: 'B' } },
  I4: { label: 'logged out: decline B', step: { actor: null, action: 'decline', target: 'B' } },
  I5: { label: 'logged out: remove B', step: { actor: null, action: 'remove', target: 'B' } },
};

/** Rejection reasons. Each implementation maps these to its own error message. */
export type Rejection = 'NOT_LOGGED_IN' | 'SELF' | 'NO_PENDING' | 'NOT_FRIENDS';

export interface Expected {
  /** Resulting state of the pair. */
  next: State;
  /** null = the call must succeed; otherwise it must be rejected for this reason. */
  rejected: Rejection | null;
}

export type Row = [id: string, start: State, event: EventId, expected: Expected];

const ok = (next: State): Expected => ({ next, rejected: null });
const no = (next: State, rejected: Rejection): Expected => ({ next, rejected });

/** One row per cell: 4 states x 5 events = 20 cells, plus 5 invalid-event rows = 25. */
export const STT_TABLE: Row[] = [
  // S0: none
  ['S0-E1', 'S0', 'E1', ok('S1')],
  ['S0-E2', 'S0', 'E2', ok('S2')],
  ['S0-E3', 'S0', 'E3', no('S0', 'NO_PENDING')],
  ['S0-E4', 'S0', 'E4', no('S0', 'NO_PENDING')],
  ['S0-E5', 'S0', 'E5', no('S0', 'NOT_FRIENDS')],
  // S1: A -> B pending
  ['S1-E1', 'S1', 'E1', ok('S1')],
  ['S1-E2', 'S1', 'E2', ok('S3')],
  ['S1-E3', 'S1', 'E3', no('S1', 'NO_PENDING')],
  ['S1-E4', 'S1', 'E4', no('S1', 'NO_PENDING')],
  ['S1-E5', 'S1', 'E5', no('S1', 'NOT_FRIENDS')],
  // S2: B -> A pending
  ['S2-E1', 'S2', 'E1', ok('S3')],
  ['S2-E2', 'S2', 'E2', ok('S2')],
  ['S2-E3', 'S2', 'E3', ok('S3')],
  ['S2-E4', 'S2', 'E4', ok('S0')],
  ['S2-E5', 'S2', 'E5', no('S2', 'NOT_FRIENDS')],
  // S3: friends
  ['S3-E1', 'S3', 'E1', ok('S3')],
  ['S3-E2', 'S3', 'E2', ok('S3')],
  ['S3-E3', 'S3', 'E3', no('S3', 'NO_PENDING')],
  ['S3-E4', 'S3', 'E4', no('S3', 'NO_PENDING')],
  ['S3-E5', 'S3', 'E5', ok('S0')],
  // Invalid events, each from a state where the action would otherwise succeed
  ['I1', 'S0', 'I1', no('S0', 'SELF')],
  ['I2', 'S0', 'I2', no('S0', 'NOT_LOGGED_IN')],
  ['I3', 'S2', 'I3', no('S2', 'NOT_LOGGED_IN')],
  ['I4', 'S2', 'I4', no('S2', 'NOT_LOGGED_IN')],
  ['I5', 'S3', 'I5', no('S3', 'NOT_LOGGED_IN')],
];
