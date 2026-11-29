/**
 * Finding 47 (code review CR-02, R2/R8): only the ADDRESSEE can turn a friend request into a
 * friendship. friend_requests_update (supabase/migrations/005_friend_requests.sql:26-28) is
 * USING (requester OR addressee) with no WITH CHECK, so the requester could accept their own request
 * (probe: docs/testing/evidence/code-review/rls-friend-request-self-accept-probe.txt). Two more ways to
 * the same forced friendship, found while planning the fix:
 *   (a) friend_requests_insert checks only requester_id = auth.uid(), so a request can be INSERTED
 *       already accepted;
 *   (b) an update that SWAPS requester_id and addressee_id makes the actor the addressee of the new row.
 * LOCAL stack only (`npm run test:db`). Model of the legal transitions: docs/testing/stt-friend-requests.md.
 *
 *   F1 A (requester) sets their own pending A->B row to accepted (raw API)   -> rejected, still pending
 *   F2 A inserts A->B with status accepted (raw API)                          -> rejected, no row
 *   F3 A swaps the parties on A->B and sets accepted (raw API)                -> rejected, unchanged
 *   F4 B (addressee) accepts via repo.acceptFriendRequest(A)                  -> success, accepted
 *   F5 B sends to A while A->B is pending (auto-accept, repo)                 -> success, accepted
 *   F6 A re-sends after the row is declined (repo)                            -> success, pending again
 *   F7 A sends a new request (repo)                                           -> success, pending
 *   F8 deletes: the requester deletes their own pending row (raw API); the addressee declines (repo);
 *      either side removes an accepted friendship (repo)                     -> success, no row left
 * F4-F8 are every write path the app uses (userRepositorySupabase.ts:193-266) plus the raw delete the
 * policy allows; they must keep working after the fix. The 25-cell STT suite
 * (friendRequestStateMachine.supabase.test.ts) stays the main regression net for the repository.
 * Oracle: "rejected" = the API returns an error AND the rows, re-read through the service client, are
 * as before.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { createTestUser, serviceClient, TestUser } from './helpers/localSupabase';

const mockHolder: { client: SupabaseClient | null } = { client: null };
jest.mock('../../src/model/db/supabaseClient', () => ({
  get supabase() {
    if (!mockHolder.client) throw new Error('test harness: no client selected');
    return mockHolder.client;
  },
}));
jest.mock('../../src/model/storage/imageUpload', () => ({ uploadImage: jest.fn() }));

// eslint-disable-next-line import/first
import { userRepositorySupabase as repo } from '../../src/model/user/userRepositorySupabase';

let A: TestUser;
let B: TestUser;

/** The rows between A and B, as 'A->B:pending' strings (service client, bypasses RLS). */
async function rows(): Promise<string[]> {
  const { data, error } = await serviceClient()
    .from('friend_requests')
    .select('requester_id, addressee_id, status')
    .or(`and(requester_id.eq.${A.user.id},addressee_id.eq.${B.user.id}),and(requester_id.eq.${B.user.id},addressee_id.eq.${A.user.id})`);
  if (error) throw new Error(`rows: ${error.message}`);
  const name = (id: string) => (id === A.user.id ? 'A' : 'B');
  return (data ?? []).map((r) => `${name(r.requester_id)}->${name(r.addressee_id)}:${r.status}`).sort();
}

/** Start row through the service client (not the subject under test). */
async function arrange(requester: TestUser, addressee: TestUser, status: 'pending' | 'accepted' | 'declined') {
  const { error } = await serviceClient().from('friend_requests')
    .insert({ requester_id: requester.user.id, addressee_id: addressee.user.id, status });
  if (error) throw new Error(`arrange: ${error.message}`);
}

const obs = (id: string, error: { code?: string; message: string } | null, after: string[]) =>
  // eslint-disable-next-line no-console
  console.log(`OBS ${JSON.stringify({ id, error: error ? `${error.code ?? ''} ${error.message}`.trim() : null, after })}`);

beforeEach(async () => {
  A = await createTestUser('Policy A');
  B = await createTestUser('Policy B');
});

afterEach(async () => {
  mockHolder.client = null;
  await A?.cleanup(); // friend_requests rows cascade with the users
  await B?.cleanup();
});

describe('finding 47 (CR-02): only the addressee can make a friendship', () => {
  it('F1 the requester cannot accept their own pending request', async () => {
    await arrange(A, B, 'pending');
    const { error } = await A.client.from('friend_requests').update({ status: 'accepted' })
      .eq('requester_id', A.user.id).eq('addressee_id', B.user.id).select('id');
    const after = await rows();
    obs('F1', error, after);
    expect(error).not.toBeNull();
    expect(after).toEqual(['A->B:pending']);
  });

  it('F2 the requester cannot insert a request that is already accepted (a)', async () => {
    const { error } = await A.client.from('friend_requests')
      .insert({ requester_id: A.user.id, addressee_id: B.user.id, status: 'accepted' });
    const after = await rows();
    obs('F2', error, after);
    expect(error).not.toBeNull();
    expect(after).toEqual([]);
  });

  it('F3 the requester cannot swap the parties and accept in one update (b)', async () => {
    await arrange(A, B, 'pending');
    const { error } = await A.client.from('friend_requests')
      .update({ requester_id: B.user.id, addressee_id: A.user.id, status: 'accepted' })
      .eq('requester_id', A.user.id).eq('addressee_id', B.user.id).select('id');
    const after = await rows();
    obs('F3', error, after);
    expect(error).not.toBeNull();
    expect(after).toEqual(['A->B:pending']);
  });
});

describe('finding 47 (CR-02): the legal transitions keep working', () => {
  it('F4 the addressee accepts (repo.acceptFriendRequest)', async () => {
    await arrange(A, B, 'pending');
    mockHolder.client = B.client;
    expect(await repo.acceptFriendRequest(A.user.id)).toEqual({ success: true });
    expect(await rows()).toEqual(['A->B:accepted']);
  });

  it('F5 the addressee sending back auto-accepts (repo.sendFriendRequest)', async () => {
    await arrange(A, B, 'pending');
    mockHolder.client = B.client;
    expect(await repo.sendFriendRequest(A.user.id)).toEqual({ success: true });
    expect(await rows()).toEqual(['A->B:accepted']);
  });

  it('F6 the requester re-sends after a decline: declined -> pending (repo.sendFriendRequest)', async () => {
    await arrange(A, B, 'declined');
    mockHolder.client = A.client;
    expect(await repo.sendFriendRequest(B.user.id)).toEqual({ success: true });
    expect(await rows()).toEqual(['A->B:pending']);
  });

  it('F7 a new request is created pending (repo.sendFriendRequest)', async () => {
    mockHolder.client = A.client;
    expect(await repo.sendFriendRequest(B.user.id)).toEqual({ success: true });
    expect(await rows()).toEqual(['A->B:pending']);
  });

  it('F8a the requester can delete their own pending request (raw API)', async () => {
    await arrange(A, B, 'pending');
    const { error } = await A.client.from('friend_requests').delete().eq('requester_id', A.user.id).eq('addressee_id', B.user.id);
    expect(error).toBeNull();
    expect(await rows()).toEqual([]);
  });

  it('F8b the addressee declines (repo.declineFriendRequest)', async () => {
    await arrange(A, B, 'pending');
    mockHolder.client = B.client;
    expect(await repo.declineFriendRequest(A.user.id)).toEqual({ success: true });
    expect(await rows()).toEqual([]);
  });

  it.each([['A', 'B'], ['B', 'A']] as const)('F8c %s removes the accepted friendship with %s (repo.removeFriend)', async (actor, other) => {
    await arrange(A, B, 'accepted');
    const u = { A, B };
    mockHolder.client = u[actor].client;
    expect(await repo.removeFriend(u[other].user.id)).toEqual({ success: true });
    expect(await rows()).toEqual([]);
  });
});
