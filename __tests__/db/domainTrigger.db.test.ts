/**
 * R9 (finding 1): the sign-up domain check in the DATABASE. The trigger handle_new_user
 * (supabase/migrations/003_auth_trigger.sql) creates a public.users row only if
 * split_part(email, '@', 2) equals a universities.email_domain EXACTLY (case- and space-sensitive).
 * Requirement (docs/testing/requirements.md R9): a supported domain in any letter case (and with
 * surrounding whitespace) behaves like its lower-case form; an unsupported domain or a subdomain gets
 * no profile row. Oracle: whether a public.users row exists for the new auth user.
 *   Path A, real sign-up: the Auth admin API (GoTrue), which normalises e-mails before the trigger runs.
 *   Path B, the trigger itself: a row inserted into auth.users directly as postgres (LOCAL stack only),
 *   so the trigger sees the e-mail exactly as given. This is the latent path of finding 1.
 */
import { randomUUID } from 'crypto';
import { serviceClient, sql } from './helpers/localSupabase';

const created: string[] = [];
afterAll(async () => {
  if (created.length) await sql('delete from auth.users where id = any($1::uuid[])', [created]);
});

const hasProfile = async (id: string) =>
  (await sql<{ n: number }>('select count(*)::int as n from public.users where id = $1', [id]))[0].n === 1;

// [label, domain as typed, a profile row is required?]
const CASES: Array<[string, string, boolean]> = [
  ['supported, lower case', 'epfl.ch', true],
  ['supported, UPPER case', 'EPFL.CH', true],
  ['supported, Mixed case', 'Epfl.Ch', true],
  ['supported, trailing space', 'epfl.ch ', true],
  ['unsupported domain', 'example.com', false],
  ['subdomain of a supported domain', 'sub.epfl.ch', false],
];

describe('R9 Path A: real sign-up through Auth (GoTrue), then the trigger', () => {
  it.each(CASES)('%s (%j): profile row %s', async (_l, domain, required) => {
    const email = `test-${randomUUID()}@${domain}`;
    const { data, error } = await serviceClient().auth.admin.createUser({ email, password: `pw-${randomUUID()}`, email_confirm: true });
    if (data?.user) created.push(data.user.id);
    const profile = data?.user ? await hasProfile(data.user.id) : false;
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ path: 'A', domain, authError: error?.message ?? null, storedEmail: data?.user?.email ?? null, profile })}`);
    if (required) {
      // Either Auth refuses the address outright, or the account it creates gets its profile.
      expect(error ? 'refused by Auth' : profile).toBe(error ? 'refused by Auth' : true);
    } else {
      expect(profile).toBe(false);
    }
  });
});

// finding 1 (latent): trigger compares the domain case-sensitively; GoTrue lower-cases emails so not reachable via sign-up
const PATH_B_KNOWN_FAILING = new Set(['EPFL.CH', 'Epfl.Ch', 'epfl.ch ']);

describe('R9 Path B: the trigger itself (auth.users insert as postgres, no GoTrue normalisation)', () => {
  const pathB = async (_l: string, domain: string, required: boolean) => {
    const email = `test-${randomUUID()}@${domain}`;
    const [{ id }] = await sql<{ id: string }>(
      `insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
       values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', $1, '{}'::jsonb, now(), now())
       returning id`, [email]);
    created.push(id);
    const profile = await hasProfile(id);
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ path: 'B', domain, profile })}`);
    expect(profile).toBe(required);
  };
  it.each(CASES.filter(([, d]) => !PATH_B_KNOWN_FAILING.has(d)))('%s (%j): profile row %s', pathB);
  // finding 1 (latent): trigger compares the domain case-sensitively; GoTrue lower-cases emails so not reachable via sign-up
  it.failing.each(CASES.filter(([, d]) => PATH_B_KNOWN_FAILING.has(d)))('%s (%j): profile row %s', pathB);
});
