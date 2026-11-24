/**
 * R2: state-transition testing of the friend-request lifecycle, run against userRepositoryLocal.
 *
 * Model, table derivation and fake-vs-Supabase comparison: docs/testing/stt-friend-requests.md
 * The table itself is test-utils/friendRequestStt.table.ts. It is shared so the identical
 * table can later be run against userRepositorySupabase.
 *
 * Each cell: fresh repository, then setup steps into the start state, then the event. Asserts:
 *   1. the call result (success, or the expected rejection message)
 *   2. the resulting pair state as seen by A and as seen by B
 */
import {
  Action,
  Actor,
  EVENTS,
  Rejection,
  SETUP,
  STT_TABLE,
  Step,
  VIEW,
} from '../../test-utils/friendRequestStt.table';
import { ERROR_USER_NOT_LOGGED_IN } from '../../src/model/user/UserErrorConstants';
import type { userRepositoryLocal as RepoType } from '../../src/model/user/userRepositoryLocal';

type Repo = typeof RepoType;
type Result = { success: true } | { success: false; error: Error };

const USER: Record<Actor, string> = { A: 'user101', B: 'user202' };

/** Error messages of userRepositoryLocal for each rejection reason. */
const LOCAL_MESSAGES: Record<Rejection, string> = {
  NOT_LOGGED_IN: ERROR_USER_NOT_LOGGED_IN,
  SELF: 'Cannot friend yourself',
  NO_PENDING: 'No pending request found',
  NOT_FRIENDS: 'Not friends',
};

let repo: Repo;

// userRepositoryLocal is a module-level singleton with no reset API. Re-requiring it
// after resetModules gives every test fresh in-memory state, so tests are independent.
beforeEach(() => {
  jest.resetModules();
  repo = require('../../src/model/user/userRepositoryLocal').userRepositoryLocal;
});

function call(action: Action, targetId: string): Promise<Result> {
  switch (action) {
    case 'send':
      return repo.sendFriendRequest(targetId);
    case 'accept':
      return repo.acceptFriendRequest(targetId);
    case 'decline':
      return repo.declineFriendRequest(targetId);
    case 'remove':
      return repo.removeFriend(targetId);
  }
}

function run(step: Step): Promise<Result> {
  repo.simulateLogin(step.actor ? USER[step.actor] : null);
  return call(step.action, USER[step.target]);
}

async function observe(): Promise<{ a: string; b: string }> {
  repo.simulateLogin(USER.A);
  const a = await repo.getFriendshipStatus(USER.B);
  repo.simulateLogin(USER.B);
  const b = await repo.getFriendshipStatus(USER.A);
  return { a, b };
}

describe('R2 friend-request state machine (userRepositoryLocal)', () => {
  it('table has exactly one row per cell: 4 states x 5 events + 5 invalid = 25', () => {
    const keys = STT_TABLE.map(([, start, event]) => `${start}:${event}`);
    expect(STT_TABLE).toHaveLength(25);
    expect(new Set(keys).size).toBe(25);
    for (const s of ['S0', 'S1', 'S2', 'S3'])
      for (const e of ['E1', 'E2', 'E3', 'E4', 'E5']) expect(keys).toContain(`${s}:${e}`);
  });

  it.each(STT_TABLE)('%s: %s + %s', async (_id, start, event, expected) => {
    // Arrange: drive a fresh repository into the start state via the public API
    for (const step of SETUP[start]) {
      const r = await run(step);
      expect(r.success).toBe(true);
    }
    expect(await observe()).toEqual(VIEW[start]);

    // Act
    const result = await run(EVENTS[event].step);

    // Assert: result
    if (expected.rejected === null) {
      expect(result).toEqual({ success: true });
    } else {
      expect(result.success).toBe(false);
      if (!result.success) expect(result.error.message).toBe(LOCAL_MESSAGES[expected.rejected]);
    }
    // Assert: resulting state from both users' points of view
    expect(await observe()).toEqual(VIEW[expected.next]);
  });
});
