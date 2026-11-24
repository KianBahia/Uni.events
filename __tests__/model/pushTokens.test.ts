/**
 * Findings 14 and 15: the app's push-token save (src/model/notifications/pushTokens.ts).
 * TDD red phase. Spec: docs/testing/requirements.md (findings 14, 15); DB-level counterpart:
 * __tests__/db/rlsPolicies.db.test.ts P3-P4.
 *
 *   T1 signed in: the upsert carries that user's user_id (finding 15: it was missing)
 *   T2 signed out: nothing is written, and the result says skipped
 *   T3 the save fails: the error is surfaced (result) and logged (console.warn), not ignored
 *   T4 sign-out cleanup: removePushToken() deletes the token saved in this session for this user,
 *      with no token or permission lookup, and then forgets it, so a second call does nothing
 *
 * The module keeps the last saved token in memory, so each test loads a fresh copy of the module
 * and of the mocked Supabase client (jest.resetModules), keeping the tests independent.
 */
type PushTokens = typeof import('../../src/model/notifications/pushTokens');

let mod: PushTokens;
let supabase: any;
let upsert: jest.Mock;
let deletes: Array<Record<string, string>>;
let upsertResult: { error: { code?: string; message: string } | null };

function signedInAs(id: string | null) {
  supabase.auth.getUser.mockResolvedValue({ data: { user: id ? { id } : null }, error: null });
}

beforeEach(() => {
  jest.resetModules();
  supabase = require('../../src/model/db/supabaseClient').supabase;
  mod = require('../../src/model/notifications/pushTokens');
  upsertResult = { error: null };
  deletes = [];
  upsert = jest.fn(async () => upsertResult);
  jest.spyOn(supabase, 'from').mockImplementation((() => ({
    upsert,
    delete: () => {
      const filter: Record<string, string> = {};
      const chain = {
        eq: (col: string, val: string) => {
          filter[col] = val;
          if (Object.keys(filter).length === 2) {
            deletes.push({ ...filter });
            return Promise.resolve({ error: null });
          }
          return chain;
        },
      };
      return chain;
    },
  })) as any);
  signedInAs('u1');
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('push-token save (findings 14/15)', () => {
  it('T1 signed in: the upsert includes the user id, token and platform, upserting on token', async () => {
    await mod.savePushToken('ExponentPushToken[t1]');
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: 'u1', token: 'ExponentPushToken[t1]', platform: 'expo' }),
      { onConflict: 'token' }
    );
  });

  it('T2 signed out: nothing is written and the result says skipped', async () => {
    signedInAs(null);
    const result = await mod.savePushToken('ExponentPushToken[t2]');
    expect(supabase.from).not.toHaveBeenCalled();
    expect(result).toEqual({ success: false, skipped: true });
  });

  it('T3 a failed save is surfaced in the result and logged, not ignored', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    upsertResult = { error: { code: '42501', message: 'new row violates row-level security policy for table "push_tokens"' } };
    const result = await mod.savePushToken('ExponentPushToken[t3]');
    expect(result.success).toBe(false);
    expect(result).toEqual({ success: false, error: expect.any(Error) });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('push'), expect.stringContaining('row-level security'));
  });

  it('T4 sign-out cleanup deletes the saved token for this user, then forgets it', async () => {
    await mod.savePushToken('ExponentPushToken[t4]');
    await mod.removePushToken();
    expect(deletes).toEqual([{ token: 'ExponentPushToken[t4]', user_id: 'u1' }]);

    await mod.removePushToken(); // the token was forgotten after the successful remove
    expect(deletes).toHaveLength(1);
  });
});
