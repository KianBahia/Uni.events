/**
 * Finding 17: storage write policies, as a decision table on the LOCAL Supabase stack
 * (`npm run test:db`; storage-api enabled). Spec: docs/testing/requirements.md (finding 17);
 * probe: docs/testing/evidence/storage-policies-probe.txt.
 *
 * Fixed behaviour (written in the red phase; reads stay public and are not tested here):
 *   - association-images/users/<uid>/...           insert, upsert and delete only by that user
 *   - association-images/<clubId>/{logo,banner}/... only by that club's admin or an app admin of the
 *                                                   club's own university
 *   - event-images/<clubId>/events/...              same rule. This is the app's real event-image path
 *                                                   (useAddEditEventViewModel.ts:171), keyed on the club
 *   - anything else in either bucket: denied. A non-uuid club folder is denied without a server error.
 *
 * Actors (7): OS owner student, S2 other student (same uni), CA admin of club C, OA admin of club D,
 *             AA app admin (all university U1), OU a student of another university U2, ANON.
 * Paths (9):  own profile, other's profile, club C, club D, club E (U2), event folder of C, random
 *             top-level file, non-uuid club folder (association-images), non-uuid event folder
 *             (event-images).
 * Operations (3): insert a new file; upsert over an existing file; delete an existing file.
 * 7 x 9 x 3 = 189, minus ANON x own profile (3) = 186 cells.
 *
 * Oracle: the EFFECT, checked as postgres on storage.objects (exists / size changed / gone), as in R8.
 * The API response is recorded per cell (OBS line) and not asserted, because storage deletes fail
 * silently. For non-uuid paths the response must also not be a server error (no failed ::uuid cast).
 * Guards (already correct before the fix): insert on own profile and on own club folders; every
 * upsert and delete that must be denied; every ANON cell.
 */
import { randomUUID } from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { anonClient, createTestUser, serviceClient, sql, TestUser } from './helpers/localSupabase';

type Actor = 'OS' | 'S2' | 'CA' | 'OA' | 'AA' | 'OU' | 'ANON';
type PathKey = 'ownProfile' | 'otherProfile' | 'clubC' | 'clubD' | 'clubE' | 'eventC' | 'random' | 'nonUuidClub' | 'nonUuidEvent';
type Op = 'insert' | 'upsert' | 'delete';

const ACTORS: Actor[] = ['OS', 'S2', 'CA', 'OA', 'AA', 'OU', 'ANON'];
const PATHS: PathKey[] = ['ownProfile', 'otherProfile', 'clubC', 'clubD', 'clubE', 'eventC', 'random', 'nonUuidClub', 'nonUuidEvent'];
const OPS: Op[] = ['insert', 'upsert', 'delete'];

/** Fixed-behaviour oracle (finding 17 rules). */
function allowed(actor: Actor, path: PathKey): boolean {
  if (actor === 'ANON') return false;
  if (path === 'ownProfile') return true;
  if (path === 'clubC' || path === 'eventC') return actor === 'CA' || actor === 'AA';
  if (path === 'clubD') return actor === 'OA' || actor === 'AA';
  return false;
}

const CELLS = ACTORS.flatMap((actor) =>
  PATHS.filter((p) => !(actor === 'ANON' && p === 'ownProfile')).flatMap((path) =>
    OPS.map((op) => ({ id: `${actor}:${path}:${op}`, actor, path, op, allow: allowed(actor, path) }))
  )
);

const svc = () => serviceClient();
const SMALL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const BIG = Buffer.concat([SMALL, Buffer.alloc(512, 7)]);

let U1: string, U2: string, C: string, D: string, E: string;
const users = {} as Record<Exclude<Actor, 'ANON'>, TestUser>;
const created: Array<[string, string]> = [];

const clientOf = (a: Actor): SupabaseClient => (a === 'ANON' ? anonClient() : users[a].client);

function target(actor: Actor, path: PathKey): { bucket: string; name: string } {
  const f = `${randomUUID()}.png`;
  const me = actor === 'ANON' ? null : users[actor].user.id;
  switch (path) {
    case 'ownProfile': return { bucket: 'association-images', name: `users/${me}/${f}` };
    case 'otherProfile': return { bucket: 'association-images', name: `users/${actor === 'OS' ? users.S2.user.id : users.OS.user.id}/${f}` };
    case 'clubC': return { bucket: 'association-images', name: `${C}/logo/${f}` };
    case 'clubD': return { bucket: 'association-images', name: `${D}/logo/${f}` };
    case 'clubE': return { bucket: 'association-images', name: `${E}/logo/${f}` };
    case 'eventC': return { bucket: 'event-images', name: `${C}/events/${f}` };
    case 'random': return { bucket: 'association-images', name: `misc-${f}` };
    case 'nonUuidClub': return { bucket: 'association-images', name: `not-a-uuid/logo/${f}` };
    case 'nonUuidEvent': return { bucket: 'event-images', name: `not-a-uuid/events/${f}` };
  }
}

async function sizeOf(bucket: string, name: string): Promise<number | null> {
  const rows = await sql<{ size: string | null }>(
    "select metadata->>'size' as size from storage.objects where bucket_id = $1 and name = $2",
    [bucket, name]
  );
  return rows.length ? Number(rows[0].size) : null;
}

async function seed(bucket: string, name: string) {
  const { error } = await svc().storage.from(bucket).upload(name, SMALL, { contentType: 'image/png' });
  if (error) throw new Error(`seed ${bucket}/${name}: ${error.message}`);
  created.push([bucket, name]);
}

async function newClub(university_id: string, label: string): Promise<string> {
  const { data, error } = await svc().from('associations').insert({ university_id, name: `f17-${label}-${randomUUID()}` }).select('id').single();
  if (error) throw new Error(`club ${label}: ${error.message}`);
  return data.id;
}

beforeAll(async () => {
  const [u1] = await sql<{ id: string }>("select id from public.universities where email_domain = 'epfl.ch'");
  U1 = u1.id;
  const u2Domain = `f17-${randomUUID().slice(0, 8)}.test`;
  const [u2] = await sql<{ id: string }>('insert into public.universities (name, email_domain) values ($1, $2) returning id', ['F17 Test Uni', u2Domain]);
  U2 = u2.id;
  C = await newClub(U1, 'C');
  D = await newClub(U1, 'D');
  E = await newClub(U2, 'E');
  for (const a of ['OS', 'S2', 'CA', 'OA', 'AA'] as const) users[a] = await createTestUser(`F17 ${a}`);
  users.OU = await createTestUser('F17 OU', u2Domain);
  await sql("update public.users set role = 'association_admin' where id = any($1::uuid[])", [[users.CA.user.id, users.OA.user.id]]);
  await sql("update public.users set role = 'app_admin' where id = $1", [users.AA.user.id]);
  await sql('insert into public.association_admins (user_id, association_id) values ($1, $2), ($3, $4)', [users.CA.user.id, C, users.OA.user.id, D]);
});

afterAll(async () => {
  for (const [bucket, name] of created) await svc().storage.from(bucket).remove([name]);
  for (const u of Object.values(users)) await u?.cleanup().catch(() => undefined);
  await svc().from('associations').delete().in('id', [C, D, E].filter(Boolean));
  if (U2) await sql('delete from public.universities where id = $1', [U2]);
});

describe('F17 storage write policies: decision table', () => {
  it('the table has 186 unique cells', () => {
    expect(CELLS).toHaveLength(186);
    expect(new Set(CELLS.map((c) => c.id)).size).toBe(186);
  });

  for (const c of CELLS) {
    it(`${c.id} -> ${c.allow ? 'allow' : 'deny'}`, async () => {
      const { bucket, name } = target(c.actor, c.path);
      const client = clientOf(c.actor);
      let response: { error: string | null; status?: number | string };
      let effect: boolean;

      if (c.op === 'insert') {
        created.push([bucket, name]);
        const { error } = await client.storage.from(bucket).upload(name, SMALL, { contentType: 'image/png' });
        response = { error: error?.message ?? null, status: (error as { statusCode?: string } | null)?.statusCode };
        effect = (await sizeOf(bucket, name)) !== null;
      } else if (c.op === 'upsert') {
        await seed(bucket, name);
        const before = await sizeOf(bucket, name);
        const { error } = await client.storage.from(bucket).upload(name, BIG, { contentType: 'image/png', upsert: true });
        response = { error: error?.message ?? null, status: (error as { statusCode?: string } | null)?.statusCode };
        effect = (await sizeOf(bucket, name)) !== before;
      } else {
        await seed(bucket, name);
        const { data, error } = await client.storage.from(bucket).remove([name]);
        response = { error: error?.message ?? null, status: `removed ${data?.length ?? 0}` };
        effect = (await sizeOf(bucket, name)) === null;
      }

      // eslint-disable-next-line no-console
      console.log(`OBS ${JSON.stringify({ id: c.id, response, effect })}`);
      if (c.path === 'nonUuidClub' || c.path === 'nonUuidEvent') {
        expect(String(response.error ?? '')).not.toMatch(/invalid input syntax|uuid/i);
        expect(String(response.status ?? '')).not.toMatch(/^5/);
      }
      expect(effect).toBe(c.allow);
    });
  }
});
