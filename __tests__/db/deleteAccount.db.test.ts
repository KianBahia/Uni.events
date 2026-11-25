/**
 * R10: account deletion removes all of the user's data. Tests the real `delete-account` edge function
 * (supabase/functions/delete-account), served by the LOCAL Supabase stack at /functions/v1/delete-account.
 * Run with `npm run test:db`. Spec: docs/testing/requirements.md (R10).
 *
 * Oracle independent of the function's own table list: beforeAll discovers, from pg_catalog, EVERY
 * foreign key that references public.users or auth.users. The user-owned set is built from that, the
 * victim (V) and a bystander (B) are seeded into every public table, and counts are taken per
 * discovered (table, column), including GoTrue's own auth.* tables.
 *
 *   D1 V deletes itself with its own JWT: 200 {success:true}; 0 rows for V everywhere; auth user gone;
 *      old password no longer signs in
 *   D2 isolation: B's rows are unchanged, except rows shared with V (they go with V)
 *   D3 no Authorization header: 401, nothing deleted (records which layer rejected)
 *   D4 garbage JWT: 401, nothing deleted (records which layer rejected)
 *   D5 a body naming B as the target is ignored: only the caller (V) is deleted, B intact
 *   D6 the dead token after deletion: a clean non-2xx error, no crash
 *   D7 V is the only admin of a club with events: the club and its events remain; only V's admin link goes
 *   D8 fault injection (local only): a failure in a middle step gives a non-2xx error naming the step,
 *      and a retry after the fault is removed completes the deletion. The partial state in between is
 *      recorded as evidence (OBS line), not asserted.
 */
import { randomUUID } from 'crypto';
import { accessToken, anonClient, createTestUser, invokeFunction, serviceClient, sql, TestUser } from './helpers/localSupabase';

const FN = 'delete-account';
const svc = () => serviceClient();

interface Fk { tbl: string; col: string; ref: string }
let FKS: Fk[] = [];
/** Public user-owned tables (other than users itself) and how to seed a row for (owner, other user). */
const PUBLIC_RECIPES: Record<string, string> = {
  event_attendees: 'attend E',
  user_association_subscriptions: 'subscribe C',
  association_admins: 'admin of C',
  user_follows: 'follows (both directions with the other user)',
  friend_requests: 'friend request (V->B shared; B->X own)',
  push_tokens: 'push token',
};

const quoteTable = (t: string) => (t.includes('.') ? t.split('.').map((p) => `"${p}"`).join('.') : `public."${t}"`);

async function countsFor(userId: string): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const fk of FKS) {
    const [{ n }] = await sql<{ n: number }>(`select count(*)::int as n from ${quoteTable(fk.tbl)} where "${fk.col}" = $1`, [userId]);
    out[`${fk.tbl}.${fk.col}`] = n;
  }
  const [{ n }] = await sql<{ n: number }>('select count(*)::int as n from auth.users where id = $1', [userId]);
  out['auth.users.id'] = n;
  return out;
}

/** B's rows per (table, column) that do NOT involve V in any user-referencing column of that row. */
async function ownRowsNotInvolving(userId: string, otherId: string): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const fk of FKS) {
    const userCols = FKS.filter((f) => f.tbl === fk.tbl).map((f) => `"${f.col}"`);
    const notOther = userCols.map((c) => `${c} is distinct from $2`).join(' and ');
    const [{ n }] = await sql<{ n: number }>(
      `select count(*)::int as n from ${quoteTable(fk.tbl)} where "${fk.col}" = $1 and ${notOther}`,
      [userId, otherId]
    );
    out[`${fk.tbl}.${fk.col}`] = n;
  }
  return out;
}

const allZero = (c: Record<string, number>) => Object.fromEntries(Object.keys(c).map((k) => [k, 0]));

// ── Per-test fixtures ──────────────────────────────────────────────────
let V: TestUser, B: TestUser, X: TestUser;
let U1: string, C: string, E: string;
const extraClubs: string[] = [];

async function newClub(label: string): Promise<string> {
  const { data, error } = await svc().from('associations').insert({ university_id: U1, name: `r10-${label}-${randomUUID()}` }).select('id').single();
  if (error) throw new Error(`club: ${error.message}`);
  return data.id;
}
async function newEvent(clubId: string, label: string): Promise<string> {
  const { data, error } = await svc()
    .from('events')
    .insert({ university_id: U1, association_id: clubId, title: `r10-${label}-${randomUUID()}`, start_date: '2030-01-01T10:00:00Z' })
    .select('id')
    .single();
  if (error) throw new Error(`event: ${error.message}`);
  return data.id;
}
async function must(p: PromiseLike<{ error: { message: string } | null }>, what: string) {
  const { error } = await p;
  if (error) throw new Error(`seed ${what}: ${error.message}`);
}

/** Seeds V and B into every public user-owned table (plus shared rows between them). */
async function seed() {
  const v = V.user.id, b = B.user.id, x = X.user.id;
  await must(svc().from('event_attendees').insert([{ event_id: E, user_id: v }, { event_id: E, user_id: b }]), 'event_attendees');
  await must(svc().from('user_association_subscriptions').insert([{ user_id: v, association_id: C }, { user_id: b, association_id: C }]), 'subscriptions');
  await must(svc().from('association_admins').insert([{ user_id: v, association_id: C }, { user_id: b, association_id: C }]), 'association_admins');
  await must(
    svc().from('user_follows').insert([
      { follower_id: v, following_id: b },
      { follower_id: b, following_id: v },
      { follower_id: b, following_id: x },
    ]),
    'user_follows'
  );
  await must(
    svc().from('friend_requests').insert([
      { requester_id: v, addressee_id: b, status: 'pending' },
      { requester_id: b, addressee_id: x, status: 'pending' },
    ]),
    'friend_requests'
  );
  await must(
    svc().from('push_tokens').insert([
      { user_id: v, token: `ExponentPushToken[r10-${randomUUID()}]` },
      { user_id: b, token: `ExponentPushToken[r10-${randomUUID()}]` },
    ]),
    'push_tokens'
  );
}

async function safeDelete(u?: TestUser) {
  if (!u) return;
  await svc().auth.admin.deleteUser(u.user.id).catch(() => undefined); // already gone in most tests
}

beforeAll(async () => {
  FKS = await sql<Fk>(`
    select c.conrelid::regclass::text as tbl, a.attname as col, c.confrelid::regclass::text as ref
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
    where c.contype = 'f' and c.confrelid in ('public.users'::regclass, 'auth.users'::regclass)
    order by 1, 2`);
  // eslint-disable-next-line no-console
  console.log(`OBS ${JSON.stringify({ id: 'discovered', fks: FKS.map((f) => `${f.tbl}.${f.col} -> ${f.ref}`) })}`);
  const [u1] = await sql<{ id: string }>("select id from public.universities where email_domain = 'epfl.ch'");
  U1 = u1.id;
});

beforeEach(async () => {
  V = await createTestUser('R10 victim');
  B = await createTestUser('R10 bystander');
  X = await createTestUser('R10 third');
  C = await newClub('C');
  E = await newEvent(C, 'E');
});

afterEach(async () => {
  await sql('drop trigger if exists r10_fault on public.association_admins');
  await sql('drop function if exists public.r10_fail_admin_delete()');
  for (const u of [V, B, X]) await safeDelete(u);
  for (const id of [C, ...extraClubs.splice(0)]) await svc().from('associations').delete().eq('id', id);
});

describe('R10 delete-account', () => {
  it('discovered user-owned tables all have a seeding recipe (oracle guard)', () => {
    const publicTables = [...new Set(FKS.filter((f) => !f.tbl.startsWith('auth.')).map((f) => f.tbl))].filter((t) => t !== 'users');
    expect(publicTables.length).toBeGreaterThan(0);
    for (const t of publicTables) expect(Object.keys(PUBLIC_RECIPES)).toContain(t);
  });

  it('D1 the victim deletes itself: 200, no rows anywhere, auth user gone, old password rejected', async () => {
    await seed();
    const before = await countsFor(V.user.id);
    for (const t of Object.keys(PUBLIC_RECIPES)) {
      expect(Object.entries(before).some(([k, n]) => k.startsWith(`${t}.`) && n > 0)).toBe(true); // seeded everywhere
    }

    const res = await invokeFunction(FN, { token: await accessToken(V.client) });
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id: 'D1', status: res.status, body: res.body, before })}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true });

    const after = await countsFor(V.user.id);
    expect(after).toEqual(allZero(after));
    const { error: getErr } = await svc().auth.admin.getUserById(V.user.id);
    expect(getErr).not.toBeNull();
    const { error: signInErr } = await anonClient().auth.signInWithPassword({ email: V.email, password: V.password });
    expect(signInErr).not.toBeNull();
  });

  it('D2 isolation: the bystander keeps every row not shared with the victim', async () => {
    await seed();
    const expected = await ownRowsNotInvolving(B.user.id, V.user.id);
    const res = await invokeFunction(FN, { token: await accessToken(V.client) });
    expect(res.status).toBe(200);
    const after = await countsFor(B.user.id);
    for (const [k, n] of Object.entries(expected)) expect({ [k]: after[k] }).toEqual({ [k]: n });
    expect(after['auth.users.id']).toBe(1);
  });

  it('D3 no Authorization header: 401 and nothing deleted', async () => {
    await seed();
    const before = await countsFor(V.user.id);
    const res = await invokeFunction(FN, {});
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id: 'D3', status: res.status, body: res.body })}`);
    expect(res.status).toBe(401);
    expect(await countsFor(V.user.id)).toEqual(before);
  });

  it('D4 garbage JWT: 401 and nothing deleted', async () => {
    await seed();
    const before = await countsFor(V.user.id);
    const res = await invokeFunction(FN, { token: 'not.a.jwt' });
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id: 'D4', status: res.status, body: res.body })}`);
    expect(res.status).toBe(401);
    expect(await countsFor(V.user.id)).toEqual(before);
  });

  it('D5 a body naming the bystander is ignored: only the caller is deleted', async () => {
    await seed();
    const expectedB = await ownRowsNotInvolving(B.user.id, V.user.id);
    const res = await invokeFunction(FN, {
      token: await accessToken(V.client),
      body: { user_id: B.user.id, userId: B.user.id, id: B.user.id },
    });
    expect(res.status).toBe(200);
    expect(await countsFor(V.user.id)).toEqual(allZero(await countsFor(V.user.id)));
    const afterB = await countsFor(B.user.id);
    for (const [k, n] of Object.entries(expectedB)) expect({ [k]: afterB[k] }).toEqual({ [k]: n });
    expect(afterB['auth.users.id']).toBe(1);
  });

  it('D6 the dead token after deletion is rejected cleanly (non-2xx JSON error)', async () => {
    // The old JWT is still validly SIGNED until it expires, so the gateway's verify_jwt lets it
    // through. The function's own getUser() must reject it, because the user no longer exists.
    // That is the point of this case.
    const token = await accessToken(V.client);
    expect((await invokeFunction(FN, { token })).status).toBe(200);
    const again = await invokeFunction(FN, { token });
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id: 'D6', status: again.status, body: again.body })}`);
    expect(again.status).toBe(401);
    expect(again.body).toEqual(expect.objectContaining({ error: expect.any(String) }));
  });

  it('D7 the only admin of a club deletes their account: club and events remain, only the admin link goes', async () => {
    const club = await newClub('D7');
    extraClubs.push(club);
    const ev = await newEvent(club, 'D7');
    await must(svc().from('association_admins').insert({ user_id: V.user.id, association_id: club }), 'D7 admin');

    const res = await invokeFunction(FN, { token: await accessToken(V.client) });
    expect(res.status).toBe(200);
    const [{ clubs }] = await sql<{ clubs: number }>('select count(*)::int as clubs from public.associations where id = $1', [club]);
    const [{ events }] = await sql<{ events: number }>('select count(*)::int as events from public.events where id = $1', [ev]);
    const [{ admins }] = await sql<{ admins: number }>('select count(*)::int as admins from public.association_admins where association_id = $1', [club]);
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id: 'D7', clubRemains: clubs, eventRemains: events, remainingAdmins: admins })}`);
    expect(clubs).toBe(1);
    expect(events).toBe(1);
    expect(admins).toBe(0); // reported: the club is left without any admin
  });

  it('D8 fault injection: a failing middle step returns a non-2xx error naming it, and a retry completes', async () => {
    await seed();
    // LOCAL ONLY: a temporary trigger makes deleting V's association_admins row fail.
    await sql(`create or replace function public.r10_fail_admin_delete() returns trigger language plpgsql as $$
      begin
        if old.user_id = '${V.user.id}'::uuid then raise exception 'R10 fault injection'; end if;
        return old;
      end $$`);
    await sql('create trigger r10_fault before delete on public.association_admins for each row execute function public.r10_fail_admin_delete()');

    const token = await accessToken(V.client);
    const failed = await invokeFunction(FN, { token });
    expect(failed.status).toBeGreaterThanOrEqual(400);
    expect(String(failed.body?.error ?? '')).toContain('association_admins');

    // Partial state between the failure and the retry: recorded as evidence, NOT asserted.
    const partial = await countsFor(V.user.id);
    const { error: signInErr } = await anonClient().auth.signInWithPassword({ email: V.email, password: V.password });
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id: 'D8-partial', status: failed.status, body: failed.body, partial, victimCanStillSignIn: !signInErr })}`);

    await sql('drop trigger if exists r10_fault on public.association_admins');
    await sql('drop function if exists public.r10_fail_admin_delete()');

    const retry = await invokeFunction(FN, { token });
    expect(retry.status).toBe(200);
    const after = await countsFor(V.user.id);
    expect(after).toEqual(allZero(after));
  });
});
