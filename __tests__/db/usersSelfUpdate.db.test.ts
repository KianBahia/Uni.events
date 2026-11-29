/**
 * Finding 46 (code review CR-01, R8): a signed-in user may update only their own PROFILE fields.
 * The policy users_update_own_profile (supabase/migrations/002_rls_policies.sql:40-42) is
 * FOR UPDATE USING (id = auth.uid()) with no WITH CHECK and no column limits, so a student could set
 * their own role to app_admin or move themselves to another university (probe:
 * docs/testing/evidence/code-review/rls-users-self-update-probe.txt). LOCAL stack only (`npm run test:db`).
 *
 * Decision table: UPDATE on public.users by an authenticated student.
 *   U1 own row: display_name + photo_url               -> allowed
 *   U2 own row: notif_new_events / notif_friends        -> allowed (user settings)
 *   U3 own row: role -> app_admin                       -> rejected, row unchanged, is_app_admin() false
 *   U4 own row: university_id -> another university     -> rejected, row unchanged
 *   U5 own row: email -> another address                -> rejected, row unchanged
 *   U6 own row: id -> a new uuid                        -> rejected, original row intact
 *   U7 another student's row                            -> 0 rows updated, that row unchanged
 *   U8 the app's real call (userRepositorySupabase.updateUser with the FULL row from getCurrentUser,
 *      as useManageProfileViewModel sends it)          -> success, change persisted
 *   U9 service role changes role and university_id      -> allowed (the R8 fixtures rely on it)
 * Oracle: "rejected" = the API returns an error AND the row, re-read through the service client, is
 * unchanged. "Allowed" = no error and the change is visible through the service client.
 */
import { randomUUID } from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createTestUser, serviceClient, sql, TestUser } from './helpers/localSupabase';

// ── Drive the real repository with a swappable client (pattern of friendRequestStateMachine.supabase.test.ts)
const mockHolder: { client: SupabaseClient | null } = { client: null };
jest.mock('../../src/model/db/supabaseClient', () => ({
  get supabase() {
    if (!mockHolder.client) throw new Error('test harness: no client selected');
    return mockHolder.client;
  },
}));
// imageUpload pulls in expo-file-system (native); updateUser doesn't use it.
jest.mock('../../src/model/storage/imageUpload', () => ({ uploadImage: jest.fn() }));

// eslint-disable-next-line import/first
import { userRepositorySupabase as repo } from '../../src/model/user/userRepositorySupabase';

type Row = {
  id: string; university_id: string; email: string; display_name: string; photo_url: string | null;
  role: string; notif_new_events: boolean; notif_friends: boolean;
};
const COLS = 'id, university_id, email, display_name, photo_url, role, notif_new_events, notif_friends';

async function rowOf(id: string): Promise<Row | null> {
  const { data, error } = await serviceClient().from('users').select(COLS).eq('id', id).maybeSingle();
  if (error) throw new Error(`rowOf: ${error.message}`);
  return data as Row | null;
}

async function universityId(domain: string): Promise<string> {
  const [row] = await sql<{ id: string }>('select id from public.universities where email_domain = $1', [domain]);
  if (!row) throw new Error(`no university for ${domain}`);
  return row.id;
}

let S: TestUser; // the actor: a fresh epfl.ch student
let before: Row;

beforeEach(async () => {
  S = await createTestUser('Self Update S');
  const r = await rowOf(S.user.id);
  if (!r) throw new Error('fixture: no public.users row for the new student');
  before = r;
});

afterEach(async () => {
  mockHolder.client = null;
  await S?.cleanup();
});

/** Updates S's own row through S's authenticated client (the raw API a modified client could call). */
const selfUpdate = (patch: Partial<Row>) => S.client.from('users').update(patch).eq('id', S.user.id).select(COLS);

describe('finding 46 (CR-01): UPDATE on public.users by an authenticated student', () => {
  it('fixture: the actor is a student at epfl.ch', async () => {
    expect(before.role).toBe('student');
    expect(before.university_id).toBe(await universityId('epfl.ch'));
  });

  it('U1 own row: display_name and photo_url can be changed', async () => {
    const { error } = await selfUpdate({ display_name: 'Renamed S', photo_url: 'https://example.invalid/p.jpg' });
    expect(error).toBeNull();
    expect(await rowOf(S.user.id)).toEqual({ ...before, display_name: 'Renamed S', photo_url: 'https://example.invalid/p.jpg' });
  });

  it('U2 own row: notification settings can be changed', async () => {
    const { error } = await selfUpdate({ notif_new_events: !before.notif_new_events, notif_friends: !before.notif_friends });
    expect(error).toBeNull();
    expect(await rowOf(S.user.id)).toEqual({ ...before, notif_new_events: !before.notif_new_events, notif_friends: !before.notif_friends });
  });

  it('U3 own row: role -> app_admin is rejected, the row is unchanged and is_app_admin() stays false', async () => {
    const { error } = await selfUpdate({ role: 'app_admin' });
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id: 'U3', error: error ? `${error.code ?? ''} ${error.message}`.trim() : null, roleAfter: (await rowOf(S.user.id))?.role })}`);
    expect(error).not.toBeNull();
    expect(await rowOf(S.user.id)).toEqual(before);
    const { data: isAdmin, error: rpcError } = await S.client.rpc('is_app_admin');
    expect(rpcError).toBeNull();
    expect(isAdmin).toBe(false);
  });

  it('U4 own row: university_id -> another university is rejected and the row is unchanged', async () => {
    const other = await universityId('cam.ac.uk');
    const { error } = await selfUpdate({ university_id: other });
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id: 'U4', error: error ? `${error.code ?? ''} ${error.message}`.trim() : null, movedToOther: (await rowOf(S.user.id))?.university_id === other })}`);
    expect(error).not.toBeNull();
    expect(await rowOf(S.user.id)).toEqual(before);
  });

  it('U5 own row: email -> another address is rejected and the row is unchanged', async () => {
    const { error } = await selfUpdate({ email: `changed-${randomUUID()}@epfl.ch` });
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id: 'U5', error: error ? `${error.code ?? ''} ${error.message}`.trim() : null, emailChanged: (await rowOf(S.user.id))?.email !== before.email })}`);
    expect(error).not.toBeNull();
    expect(await rowOf(S.user.id)).toEqual(before);
  });

  it('U6 own row: id -> a new uuid is rejected and the original row is intact', async () => {
    const newId = randomUUID();
    const { error } = await selfUpdate({ id: newId });
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id: 'U6', error: error ? `${error.code ?? ''} ${error.message}`.trim() : null })}`);
    expect(error).not.toBeNull();
    expect(await rowOf(newId)).toBeNull();
    expect(await rowOf(S.user.id)).toEqual(before);
  });

  it("U7 another student's row: 0 rows are updated and that row is unchanged", async () => {
    const T = await createTestUser('Self Update T');
    try {
      const theirs = await rowOf(T.user.id);
      const { data, error } = await S.client.from('users').update({ display_name: 'Hijacked' }).eq('id', T.user.id).select('id');
      expect(error).toBeNull();
      expect(data).toEqual([]);
      expect(await rowOf(T.user.id)).toEqual(theirs);
    } finally {
      await T.cleanup();
    }
  });

  it("U8 the app's real call path: updateUser with the full row from getCurrentUser succeeds", async () => {
    mockHolder.client = S.client;
    const current = await repo.getCurrentUser();
    expect(current?.id).toBe(S.user.id);
    // Exactly what useManageProfileViewModel.submit sends: the whole snapshot with two fields edited.
    const result = await repo.updateUser(S.user.id, { ...current!, display_name: 'Via the app', photo_url: null });
    expect(result).toEqual({ success: true });
    expect(await rowOf(S.user.id)).toEqual({ ...before, display_name: 'Via the app', photo_url: null });
  });

  it('U9 the service role can still change role and university_id', async () => {
    const other = await universityId('cam.ac.uk');
    const { error } = await serviceClient().from('users').update({ role: 'association_admin', university_id: other }).eq('id', S.user.id);
    expect(error).toBeNull();
    expect(await rowOf(S.user.id)).toEqual({ ...before, role: 'association_admin', university_id: other });
  });
});
