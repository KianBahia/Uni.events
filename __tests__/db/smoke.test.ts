/**
 * DB environment smoke test (LOCAL Supabase only; `npm run test:db` after `supabase start`).
 * Proves that the migrations and seed are applied and that RLS is on, before the R2, R7, R8 and
 * R10 DB tests build on this environment. See docs/testing/db-environment.md.
 *
 *   S1 schema + seed: the service client can read the epfl.ch university row
 *   S2 trigger + RLS: a new auth user gets a public.users row (visible to the service client),
 *      but an anonymous client cannot read any users
 */
import { anonClient, createTestUser, serviceClient, TestUser } from './helpers/localSupabase';

describe('local Supabase smoke test', () => {
  it('S1 schema and seed are applied: universities contains epfl.ch', async () => {
    const { data, error } = await serviceClient()
      .from('universities')
      .select('name, email_domain')
      .eq('email_domain', 'epfl.ch');
    expect(error).toBeNull();
    expect(data).toEqual([{ name: 'EPFL', email_domain: 'epfl.ch' }]);
  });

  describe('S2 trigger and RLS', () => {
    let testUser: TestUser;

    beforeAll(async () => {
      testUser = await createTestUser('Smoke Test');
    });

    afterAll(async () => {
      await testUser?.cleanup();
    });

    it('the handle_new_user trigger created the public.users row (seen by the service client)', async () => {
      const { data, error } = await serviceClient()
        .from('users')
        .select('id, email, role')
        .eq('id', testUser.user.id);
      expect(error).toBeNull();
      expect(data).toEqual([{ id: testUser.user.id, email: testUser.email, role: 'student' }]);
    });

    it('an anonymous client cannot read users (RLS is on)', async () => {
      const { data, error } = await anonClient().from('users').select('id');
      expect(error).toBeNull(); // RLS filters rows silently rather than erroring
      expect(data).toEqual([]);
    });
  });
});
