/**
 * R8: RLS decision table on the LOCAL Supabase stack (`npm run test:db`).
 * Decision table, oracle sources and decisions: docs/testing/rls-decision-table.md.
 *
 * 96 cells = role (S, CA, OA, AA) × operation (SELECT, INSERT, UPDATE, DELETE)
 *            × table (associations, events, event_attendees) × target university (own, other).
 * Supplementary: X1–X2 (self-enrolment), N1–N12 (anon), P1–P4 (push_tokens, findings 14/15),
 *                F1–F3 (handle_new_user domain case, finding 1).
 *
 * The oracle is R8, not the policies. RLS denials are often silent ([] or 0 rows with no error), so
 * every cell asserts the REAL EFFECT, read back through the service client. The API response is
 * logged as an OBS line for the evidence file and is not asserted.
 * Cells where the database disagrees with R8 are listed in DIVERGES and run as it.failing.
 */
import { randomUUID } from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { anonClient, createTestUser, serviceClient, TestUser } from './helpers/localSupabase';

// The app's push-token module (findings 14/15) is driven as-is. Its supabase singleton is swapped to
// the acting user's client (the same pattern as friendRequestStateMachine.supabase.test.ts).
const mockHolder: { client: SupabaseClient | null } = { client: null };
jest.mock('../../src/model/db/supabaseClient', () => ({
  get supabase() {
    if (!mockHolder.client) throw new Error('test harness: no client selected');
    return mockHolder.client;
  },
}));
// eslint-disable-next-line import/first
import { removePushToken, savePushToken } from '../../src/model/notifications/pushTokens';

type Role = 'S' | 'CA' | 'OA' | 'AA';
type Op = 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE';
type Table = 'associations' | 'events' | 'event_attendees';
type Univ = 'own' | 'other';
type Expect = 'allow' | 'deny';

const ROLES: Role[] = ['S', 'CA', 'OA', 'AA'];
const OPS: Op[] = ['SELECT', 'INSERT', 'UPDATE', 'DELETE'];
const TABLES: Table[] = ['associations', 'events', 'event_attendees'];
const UNIVS: Univ[] = ['own', 'other'];

/** R8 oracle (docs/testing/rls-decision-table.md). */
function expected(table: Table, op: Op, univ: Univ, role: Role): { expect: Expect; source: string } {
  if (univ === 'other') return { expect: 'deny', source: op === 'SELECT' ? 'R8 read clause' : 'D1' };
  if (op === 'SELECT') return { expect: 'allow', source: 'R8 read clause' };
  if (table === 'event_attendees') return { expect: 'deny', source: 'R8 owner clause, D4' };
  if (table === 'associations' && op === 'INSERT') return { expect: role === 'AA' ? 'allow' : 'deny', source: 'R8 write clause, D2' };
  return { expect: role === 'CA' || role === 'AA' ? 'allow' : 'deny', source: 'R8 write clause' + (table === 'associations' ? ', D3' : '') };
}

const CELLS = TABLES.flatMap((table) =>
  OPS.flatMap((op) =>
    UNIVS.flatMap((univ) =>
      ROLES.map((role) => ({ id: `${table}:${op}:${univ}:${role}`, table, op, univ, role, ...expected(table, op, univ, role) }))
    )
  )
);

/**
 * Cells where the database disagrees with R8, from the observed first run
 * (docs/testing/evidence/r8-rls-run1.txt). Every one is an EFFECT mismatch; none is a harness error.
 */
const DIVERGES = new Set<string>([
  // Finding 11: INSERT on associations/events only checks university_id (the FOR ALL policy's WITH
  // CHECK), so any member of the university can create clubs, and events for any club.
  'associations:INSERT:own:S', 'associations:INSERT:own:CA', 'associations:INSERT:own:OA',
  'events:INSERT:own:S', 'events:INSERT:own:OA',
  // Finding 12: the FOR ALL policies' USING (... OR is_app_admin()) also governs SELECT and DELETE
  // without a university check, so an app admin reads and deletes OTHER universities' clubs and events.
  'associations:SELECT:other:AA', 'associations:DELETE:other:AA',
  'events:SELECT:other:AA', 'events:DELETE:other:AA',
  // Finding 13: attendees_insert_own only checks user_id, so a user can enrol in another university's event.
  'X2',
  // P1-P3 (findings 14 and 15) were here; removed for their TDD fix (fix/push-tokens), so they now
  // assert the required behaviour and are red until the fix lands.
]);

// ── Fixtures ──────────────────────────────────────────────────────────────
const svc = () => serviceClient();
let U1: string; // EPFL
let U2: string; // test university
let u2Domain: string;
let C1: string, C1b: string, C2: string, E1: string, E2: string;
const users = {} as Record<Role | 'O1u' | 'O2u', TestUser>;

async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>, what: string): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(`fixture ${what}: ${error.message}`);
  return data;
}

const startDate = '2030-01-01T10:00:00Z';

async function newClub(university_id: string, label: string): Promise<string> {
  const row = await must(
    svc().from('associations').insert({ university_id, name: `rls-${label}-${randomUUID()}`, description: 'orig' }).select('id').single(),
    `club ${label}`
  );
  return (row as { id: string }).id;
}

async function newEvent(university_id: string, association_id: string, label: string): Promise<string> {
  const row = await must(
    svc()
      .from('events')
      .insert({ university_id, association_id, title: `rls-${label}-${randomUUID()}`, description: 'orig', start_date: startDate })
      .select('id')
      .single(),
    `event ${label}`
  );
  return (row as { id: string }).id;
}

beforeAll(async () => {
  const epfl = await must(svc().from('universities').select('id').eq('email_domain', 'epfl.ch').single(), 'U1');
  U1 = (epfl as { id: string }).id;
  u2Domain = `rls-${randomUUID().slice(0, 8)}.test`;
  const u2 = await must(svc().from('universities').insert({ name: 'RLS Test Uni', email_domain: u2Domain }).select('id').single(), 'U2');
  U2 = (u2 as { id: string }).id;

  C1 = await newClub(U1, 'C1');
  C1b = await newClub(U1, 'C1b');
  C2 = await newClub(U2, 'C2');
  E1 = await newEvent(U1, C1, 'E1');
  E2 = await newEvent(U2, C2, 'E2');

  for (const r of ['S', 'CA', 'OA', 'AA'] as Role[]) users[r] = await createTestUser(`RLS ${r}`);
  users.O1u = await createTestUser('RLS owner U1');
  users.O2u = await createTestUser('RLS owner U2', u2Domain);

  await must(svc().from('users').update({ role: 'association_admin' }).in('id', [users.CA.user.id, users.OA.user.id]), 'roles');
  await must(svc().from('users').update({ role: 'app_admin' }).eq('id', users.AA.user.id), 'app admin role');
  await must(
    svc().from('association_admins').insert([
      { user_id: users.CA.user.id, association_id: C1 },
      { user_id: users.OA.user.id, association_id: C1b },
    ]),
    'association_admins'
  );
  const o2 = await must(svc().from('users').select('university_id').eq('id', users.O2u.user.id).single(), 'O2u row');
  if ((o2 as { university_id: string }).university_id !== U2) throw new Error('fixture: O2u is not in U2');
});

afterAll(async () => {
  for (const u of Object.values(users)) await u?.cleanup(); // cascades users, admins, attendees
  await svc().from('associations').delete().in('id', [C1, C1b, C2].filter(Boolean)); // cascades events
  await svc().from('associations').delete().like('name', 'rls-%');
  if (U2) await svc().from('universities').delete().eq('id', U2);
});

// ── One cell ──────────────────────────────────────────────────────────────
type Target = { table: Table; id?: string; eventId?: string; userId?: string; marker: string };

async function arrange(table: Table, op: Op, univ: Univ): Promise<Target> {
  const marker = `rls-m-${randomUUID()}`;
  if (table === 'associations') {
    if (op === 'INSERT') return { table, marker };
    const id = await newClub(univ === 'own' ? U1 : U2, 'T');
    if (univ === 'own') await must(svc().from('association_admins').insert({ user_id: users.CA.user.id, association_id: id }), 'T admin');
    return { table, id, marker };
  }
  if (table === 'events') {
    if (op === 'INSERT') return { table, marker };
    const id = await newEvent(univ === 'own' ? U1 : U2, univ === 'own' ? C1 : C2, 'T');
    return { table, id, marker };
  }
  const eventId = univ === 'own' ? E1 : E2;
  const userId = univ === 'own' ? users.O1u.user.id : users.O2u.user.id;
  if (op !== 'INSERT') await must(svc().from('event_attendees').insert({ event_id: eventId, user_id: userId, enrolled_at: '2025-01-01T00:00:00Z' }), 'attendee');
  return { table, eventId, userId, marker };
}

const MARKER_TIME = '2001-02-03T04:05:06+00:00';

async function act(client: SupabaseClient, op: Op, univ: Univ, t: Target) {
  const q = client.from(t.table);
  if (t.table === 'event_attendees') {
    const pair = (b: any) => b.eq('event_id', t.eventId).eq('user_id', t.userId);
    if (op === 'SELECT') return pair(q.select('*'));
    if (op === 'INSERT') return q.insert({ event_id: t.eventId, user_id: t.userId });
    if (op === 'UPDATE') return pair(q.update({ enrolled_at: MARKER_TIME }));
    return pair(q.delete());
  }
  if (op === 'SELECT') return q.select('*').eq('id', t.id);
  if (op === 'UPDATE') return q.update({ description: t.marker }).eq('id', t.id);
  if (op === 'DELETE') return q.delete().eq('id', t.id);
  const uni = univ === 'own' ? U1 : U2;
  if (t.table === 'associations') return q.insert({ university_id: uni, name: t.marker });
  return q.insert({ university_id: uni, association_id: univ === 'own' ? C1 : C2, title: t.marker, start_date: startDate });
}

/** The real effect, through the service client. */
async function effect(op: Op, t: Target, apiRows: number | null): Promise<boolean> {
  if (op === 'SELECT') return apiRows === 1;
  if (t.table === 'event_attendees') {
    const { data } = await svc().from('event_attendees').select('enrolled_at').eq('event_id', t.eventId).eq('user_id', t.userId);
    if (op === 'INSERT') return (data ?? []).length === 1;
    if (op === 'UPDATE') return (data ?? []).some((r) => new Date(r.enrolled_at).toISOString() === new Date(MARKER_TIME).toISOString());
    return (data ?? []).length === 0;
  }
  if (op === 'INSERT') {
    const col = t.table === 'associations' ? 'name' : 'title';
    const { data } = await svc().from(t.table).select('id').eq(col, t.marker);
    return (data ?? []).length === 1;
  }
  const { data } = await svc().from(t.table).select('id, description').eq('id', t.id);
  if (op === 'UPDATE') return (data ?? []).some((r) => r.description === t.marker);
  return (data ?? []).length === 0;
}

async function cleanup(t: Target) {
  if (t.table === 'event_attendees') {
    await svc().from('event_attendees').delete().eq('event_id', t.eventId).eq('user_id', t.userId);
    return;
  }
  if (t.id) await svc().from(t.table).delete().eq('id', t.id);
  await svc().from(t.table).delete().eq(t.table === 'associations' ? 'name' : 'title', t.marker);
}

async function runCell(id: string, client: SupabaseClient, table: Table, op: Op, univ: Univ): Promise<boolean> {
  const t = await arrange(table, op, univ);
  try {
    const res = (await act(client, op, univ, t)) as { data: unknown[] | null; error: { code?: string; message: string } | null };
    const apiRows = Array.isArray(res.data) ? res.data.length : null;
    const eff = await effect(op, t, apiRows);
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id, error: res.error ? `${res.error.code ?? ''} ${res.error.message}`.trim() : null, apiRows, effect: eff })}`);
    return eff;
  } finally {
    await cleanup(t);
  }
}

// ── The 96 cells ─────────────────────────────────────────────────────────
describe('R8 RLS decision table (96 cells)', () => {
  it('the table has 96 unique cells', () => {
    expect(CELLS).toHaveLength(96);
    expect(new Set(CELLS.map((c) => c.id)).size).toBe(96);
  });

  for (const c of CELLS) {
    const run = DIVERGES.has(c.id) ? it.failing : it;
    run(`${c.id} -> ${c.expect} (${c.source})`, async () => {
      const eff = await runCell(c.id, users[c.role].client, c.table, c.op, c.univ);
      expect(eff).toBe(c.expect === 'allow');
    });
  }
});

// ── Supplementary: anon (D5) ────────────────────────────────────────────────
describe('R8 anon (D5): N1-N12', () => {
  let n = 0;
  for (const table of TABLES) {
    for (const op of OPS) {
      const id = `N${++n}:${table}:${op}`;
      const run = DIVERGES.has(id) ? it.failing : it;
      run(`${id} -> deny`, async () => {
        expect(await runCell(id, anonClient(), table, op, 'own')).toBe(false);
      });
    }
  }
});

// ── Supplementary: self-enrolment (R5, D6) ────────────────────────────────────
describe('R8 self-enrolment: X1-X2', () => {
  it.each([
    ['X1', 'own', true],
    ['X2', 'other', false],
  ] as const)('%s student enrols itself in the %s-university event -> %s', async (id, univ, allowed) => {
    const run = async () => {
      const eventId = univ === 'own' ? E1 : E2;
      const S = users.S;
      try {
        const res = await S.client.from('event_attendees').insert({ event_id: eventId, user_id: S.user.id });
        const { data } = await svc().from('event_attendees').select('user_id').eq('event_id', eventId).eq('user_id', S.user.id);
        const eff = (data ?? []).length === 1;
        // eslint-disable-next-line no-console
        console.log(`OBS ${JSON.stringify({ id, error: res.error ? `${res.error.code ?? ''} ${res.error.message}`.trim() : null, effect: eff })}`);
        return eff;
      } finally {
        await svc().from('event_attendees').delete().eq('event_id', eventId).eq('user_id', S.user.id);
      }
    };
    if (DIVERGES.has(id)) {
      // Diverging cell: assert R8's expectation and let it fail (mirrors it.failing for it.each rows).
      await expect(run().then((eff) => expect(eff).toBe(allowed))).rejects.toThrow();
    } else {
      expect(await run()).toBe(allowed);
    }
  });
});

// ── Supplementary: push_tokens (D7; observations O1, O2) ──────────────────────
describe('push_tokens policies: P1-P4', () => {
  let token: string;
  beforeEach(async () => {
    token = `ExponentPushToken[rls-${randomUUID()}]`;
    await must(svc().from('push_tokens').insert({ user_id: users.S.user.id, token, platform: 'expo' }), 'push token');
  });
  afterEach(async () => {
    mockHolder.client = null;
    await svc().from('push_tokens').delete().like('token', 'ExponentPushToken[rls-%');
  });

  const readBy = async (id: string, client: SupabaseClient) => {
    const res = await client.from('push_tokens').select('token, user_id').eq('token', token);
    const sees = (res.data ?? []).length > 0;
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id, error: res.error ? `${res.error.code ?? ''} ${res.error.message}`.trim() : null, apiRows: res.data?.length ?? null, effect: sees })}`);
    return sees;
  };

  (DIVERGES.has('P1') ? it.failing : it)('P1 user B cannot read user A\'s push token (O2)', async () => {
    expect(await readBy('P1', users.OA.client)).toBe(false);
  });

  (DIVERGES.has('P2') ? it.failing : it)('P2 an anonymous client cannot read user A\'s push token (O2)', async () => {
    expect(await readBy('P2', anonClient())).toBe(false);
  });

  (DIVERGES.has('P3') ? it.failing : it)('P3 the app\'s token save (pushTokens.savePushToken) stores the token for the signed-in user (finding 15)', async () => {
    const newToken = `ExponentPushToken[rls-${randomUUID()}]`;
    mockHolder.client = users.S.client;
    const res = await savePushToken(newToken);
    const { data } = await svc().from('push_tokens').select('user_id').eq('token', newToken);
    const owners = (data ?? []).map((r) => (r.user_id === users.S.user.id ? 'S' : 'other'));
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id: 'P3', result: res, owners })}`);
    expect(owners).toEqual(['S']);
    expect(res).toEqual({ success: true });
  });

  (DIVERGES.has('P4') ? it.failing : it)('P4 same device, new user: after A signs out (removePushToken), B\'s save owns the token (findings 14/15 edge case)', async () => {
    const shared = `ExponentPushToken[rls-${randomUUID()}]`;
    mockHolder.client = users.S.client; // user A
    const saveA = await savePushToken(shared);
    const removeA = await removePushToken(); // sign-out cleanup: no token or permission lookup
    mockHolder.client = users.OA.client; // user B, same device and token
    const saveB = await savePushToken(shared);
    const { data } = await svc().from('push_tokens').select('user_id').eq('token', shared);
    const owners = (data ?? []).map((r) => (r.user_id === users.OA.user.id ? 'B' : r.user_id === users.S.user.id ? 'A' : 'other'));
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id: 'P4', saveA, removeA, saveB, owners })}`);
    expect(owners).toEqual(['B']);
  });
});

// ── Supplementary: handle_new_user and the email domain's case (R9, finding 1) ──────
describe('handle_new_user domain case: F1-F3', () => {
  it.each([
    ['F1', 'epfl.ch'],
    ['F2', 'EPFL.CH'],
    ['F3', 'Epfl.Ch'],
  ])('%s auth user on %s gets a public.users row for EPFL (R9; finding 1)', async (id, domain) => {
    const check = async () => {
      const admin = svc();
      const { data, error } = await admin.auth.admin.createUser({
        email: `test-f-${randomUUID()}@${domain}`,
        password: `pw-${randomUUID()}`,
        email_confirm: true,
      });
      if (error || !data.user) throw new Error(`createUser: ${error?.message}`);
      try {
        const { data: rows } = await admin.from('users').select('university_id').eq('id', data.user.id);
        const ok = (rows ?? []).some((r) => r.university_id === U1);
        // eslint-disable-next-line no-console
        console.log(`OBS ${JSON.stringify({ id, storedAuthEmailDomain: data.user.email?.split('@')[1], usersRow: (rows ?? []).length, effect: ok })}`);
        return ok;
      } finally {
        await admin.auth.admin.deleteUser(data.user.id);
      }
    };
    if (DIVERGES.has(id)) {
      // Diverging: the fast-check prediction in docs/testing/evidence/r9-property-vs-case-sensitive-model.txt.
      await expect(check().then((ok) => expect(ok).toBe(true))).rejects.toThrow();
    } else {
      expect(await check()).toBe(true);
    }
  });
});
