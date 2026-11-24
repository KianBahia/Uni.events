/**
 * R2: the friend-request state table run against the REAL userRepositorySupabase on the LOCAL
 * Supabase stack (127.0.0.1). Run with `npm run test:db`. Model: docs/testing/stt-friend-requests.md.
 * Table: test-utils/friendRequestStt.table.ts (shared with the fake-repository test).
 *
 * The repository code is driven as-is. Its supabase singleton is swapped per step (signed in as A,
 * as B, or nobody) through a jest.mock of src/model/db/supabaseClient, so no app change is needed.
 * Each cell uses two fresh users (A, B), sets up the start state through the service client, applies
 * the action through the repository as the actor, and checks the result and the end state from both
 * users' side.
 *
 * Oracle: requirement R2 (same as the fake test). Cells where Supabase diverges are listed in
 * DIVERGES and run as it.failing (requirements finding 7). The list comes from the observed
 * first run (docs/testing/evidence/r2-supabase-run1.txt), not from the prediction.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { Action, Actor, EVENTS, Rejection, State, STT_TABLE, VIEW } from '../../test-utils/friendRequestStt.table';
import { anonClient, createTestUser, serviceClient, TestUser } from './helpers/localSupabase';

// ── Drive the real repository with a swappable client ────────────────────
const mockHolder: { client: SupabaseClient | null } = { client: null };
jest.mock('../../src/model/db/supabaseClient', () => ({
  get supabase() {
    if (!mockHolder.client) throw new Error('test harness: no client selected');
    return mockHolder.client;
  },
}));
// imageUpload pulls in expo-file-system (native); friend requests don't use it.
jest.mock('../../src/model/storage/imageUpload', () => ({ uploadImage: jest.fn() }));

// eslint-disable-next-line import/first
import { userRepositorySupabase as repo } from '../../src/model/user/userRepositorySupabase';

/**
 * Cells where Supabase diverges from R2 (finding 7), as observed in the first run
 * (docs/testing/evidence/r2-supabase-run1.txt). Each one failed only on the RESULT: it got
 * { success: true } where R2 requires a rejection. The rows were unchanged: an update or delete
 * matched 0 rows (filtered by .eq, not by RLS) and the repository reported it as success.
 *   finding 7: S0-E3, S1-E3, S3-E3 (accept with no incoming pending request)
 *   finding 7: S0-E4, S1-E4, S3-E4 (decline with no incoming pending request)
 *   finding 7: S0-E5, S1-E5, S2-E5 (remove a non-friend)
 */
const DIVERGES = new Set<string>([
  'S0-E3', 'S1-E3', 'S3-E3',
  'S0-E4', 'S1-E4', 'S3-E4',
  'S0-E5', 'S1-E5', 'S2-E5',
]);

/** userRepositorySupabase's messages per rejection reason (undefined = it has none of its own). */
const SUPABASE_MESSAGES: Record<Rejection, string | undefined> = {
  NOT_LOGGED_IN: 'Not authenticated',
  SELF: 'Cannot friend yourself',
  NO_PENDING: undefined,
  NOT_FRIENDS: undefined,
};

type Result = { success: true } | { success: false; error: Error };

let A: TestUser;
let B: TestUser;
const users = (): Record<Actor, TestUser> => ({ A, B });

function as(actor: Actor | null) {
  mockHolder.client = actor ? users()[actor].client : anonClient();
}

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

async function observe() {
  as('A');
  const a = await repo.getFriendshipStatus(B.user.id);
  as('B');
  const b = await repo.getFriendshipStatus(A.user.id);
  return { a, b };
}

async function rowsBetween() {
  const { data, error } = await serviceClient()
    .from('friend_requests')
    .select('requester_id, addressee_id, status')
    .or(
      `and(requester_id.eq.${A.user.id},addressee_id.eq.${B.user.id}),and(requester_id.eq.${B.user.id},addressee_id.eq.${A.user.id})`
    );
  if (error) throw new Error(`rowsBetween: ${error.message}`);
  const name = (id: string) => (id === A.user.id ? 'A' : 'B');
  return (data ?? []).map((r) => `${name(r.requester_id)}->${name(r.addressee_id)}:${r.status}`).sort();
}

/** Start state through the service client (bypasses RLS; not the subject under test). */
async function arrange(start: State) {
  const row = (requester: TestUser, addressee: TestUser, status: 'pending' | 'accepted') => ({
    requester_id: requester.user.id,
    addressee_id: addressee.user.id,
    status,
  });
  const rows = { S0: [], S1: [row(A, B, 'pending')], S2: [row(B, A, 'pending')], S3: [row(A, B, 'accepted')] }[start];
  if (rows.length) {
    const { error } = await serviceClient().from('friend_requests').insert(rows);
    if (error) throw new Error(`arrange ${start}: ${error.message}`);
  }
}

beforeEach(async () => {
  A = await createTestUser('Stt A');
  B = await createTestUser('Stt B');
});

afterEach(async () => {
  mockHolder.client = null;
  await A?.cleanup();
  await B?.cleanup();
});

describe('R2 friend-request state machine (userRepositorySupabase, local Supabase)', () => {
  it('table has exactly one row per cell: 4 states x 5 events + 5 invalid = 25', () => {
    const keys = STT_TABLE.map(([, start, event]) => `${start}:${event}`);
    expect(STT_TABLE).toHaveLength(25);
    expect(new Set(keys).size).toBe(25);
  });

  for (const [id, start, event, expected] of STT_TABLE) {
    const run = DIVERGES.has(id) ? it.failing : it;
    run(`${id}: ${start} + ${event}${DIVERGES.has(id) ? ' (finding 7)' : ''}`, async () => {
      // Arrange
      await arrange(start);
      expect(await observe()).toEqual(VIEW[start]);
      const before = await rowsBetween();

      // Act, as the actor, through the real repository
      const step = EVENTS[event].step;
      as(step.actor);
      const target = step.target === 'A' ? A.user.id : B.user.id;
      const result = await call(step.action, target);
      const after = await rowsBetween();
      // Evidence line for the silent-failure analysis (not an assertion)
      // eslint-disable-next-line no-console
      console.log(`OBS ${JSON.stringify({ id, result: result.success ? 'success' : `rejected: ${result.error.message}`, before, after })}`);

      // Assert: result
      if (expected.rejected === null) {
        expect(result).toEqual({ success: true });
      } else {
        expect(result.success).toBe(false);
        const message = SUPABASE_MESSAGES[expected.rejected];
        if (!result.success && message !== undefined) expect(result.error.message).toBe(message);
      }
      // Assert: end state from both users' side
      expect(await observe()).toEqual(VIEW[expected.next]);
    });
  }
});
