/**
 * Finding 16 (R10): delete-account must also remove the user's profile photos from Storage.
 * Photos are uploaded by the app to the PUBLIC bucket `association-images` under `users/<userId>/`
 * (userRepositorySupabase.ts:366 -> src/model/storage/imageUpload.ts). Runs against the LOCAL
 * Supabase stack with storage-api enabled (`npm run test:db`). Spec: docs/testing/requirements.md
 * (R10, finding 16).
 *
 * Fixed behaviour (these headers describe the fix; written in the red phase):
 *   S1 V uploads 2 photos the way the app does, then deletes the account -> 200; nothing is left
 *      under users/<V>/; the old public URLs no longer return the image
 *   S2 the bystander's photos (users/<B>/) and a club image (<clubId>/logo/, the path used by
 *      associationRepositorySupabase.ts:103, uploaded by B as that club's admin) are untouched
 *   S3 a user with no photos still deletes fine (200)
 *   S4 more than one list() page (105 objects; list() returns 100 per page by default) -> all removed
 *   S5 storage is cleaned FIRST: if removing the photos fails (local fault-injection trigger on
 *      storage.objects), the function returns a 5xx naming the photo step and the account is left
 *      fully intact (rows and auth user), so a retry can complete it
 *
 * Photos are uploaded with the REAL uploadImage, through the user's own signed-in client (the
 * supabase singleton is swapped through a jest.mock holder; expo-file-system's base64 read is the
 * only stub). S4 seeds its 105 objects with the service client, because the app path is already
 * exercised by S1-S2 and 105 sequential app uploads would only slow the run.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { accessToken, createTestUser, invokeFunction, serviceClient, sql, TestUser } from './helpers/localSupabase';

const mockHolder: { client: SupabaseClient | null } = { client: null };
jest.mock('../../src/model/db/supabaseClient', () => ({
  get supabase() {
    if (!mockHolder.client) throw new Error('test harness: no client selected');
    return mockHolder.client;
  },
}));
// A 1x1 PNG. The app reads the picked file as base64 through expo-file-system (native).
jest.mock('expo-file-system/legacy', () => ({
  EncodingType: { Base64: 'base64' },
  readAsStringAsync: jest.fn(async () => 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='),
}));
// eslint-disable-next-line import/first
import { uploadImage } from '../../src/model/storage/imageUpload';

const BUCKET = 'association-images';
const FN = 'delete-account';
const svc = () => serviceClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let V: TestUser, B: TestUser;
let clubId: string;

/** Uploads a photo exactly as the app does (uploadImage, as `user`), and returns its public URL. */
async function appUpload(user: TestUser, prefix: string): Promise<string> {
  mockHolder.client = user.client;
  const res = await uploadImage('file:///picked/photo.png', BUCKET, prefix);
  mockHolder.client = null;
  if (!('url' in res)) throw new Error(`upload failed: ${res.error.message}`);
  return res.url;
}

/** Number of objects whose name starts with `prefix/` in the bucket (from storage.objects). */
async function objectCount(prefix: string): Promise<number> {
  const [{ n }] = await sql<{ n: number }>(
    'select count(*)::int as n from storage.objects where bucket_id = $1 and name like $2',
    [BUCKET, `${prefix}/%`]
  );
  return n;
}

async function removeAllUnder(prefix: string) {
  for (let guard = 0; guard < 50; guard++) {
    const { data } = await svc().storage.from(BUCKET).list(prefix, { limit: 100 });
    if (!data || data.length === 0) return;
    const files = data.filter((o) => o.id !== null).map((o) => `${prefix}/${o.name}`);
    for (const folder of data.filter((o) => o.id === null)) await removeAllUnder(`${prefix}/${folder.name}`);
    if (files.length) await svc().storage.from(BUCKET).remove(files);
  }
}

const status = async (url: string) => (await fetch(url)).status;

beforeEach(async () => {
  V = await createTestUser('F16 victim');
  B = await createTestUser('F16 bystander');
  const [u1] = await sql<{ id: string }>("select id from public.universities where email_domain = 'epfl.ch'");
  const { data, error } = await svc().from('associations').insert({ university_id: u1.id, name: `f16-club-${randomUUID()}` }).select('id').single();
  if (error) throw new Error(`club: ${error.message}`);
  clubId = data.id;
});

afterEach(async () => {
  mockHolder.client = null;
  await sql('drop trigger if exists f16_fault on storage.objects');
  await sql('drop function if exists public.f16_fail_photo_delete()');
  for (const prefix of [`users/${V.user.id}`, `users/${B.user.id}`, clubId]) await removeAllUnder(prefix);
  for (const u of [V, B]) await svc().auth.admin.deleteUser(u.user.id).catch(() => undefined);
  await svc().from('associations').delete().eq('id', clubId);
});

describe('finding 16: delete-account removes the user\'s profile photos', () => {
  it('S1 the victim\'s photos are removed and their public URLs stop serving the image', async () => {
    const url1 = await appUpload(V, `users/${V.user.id}`);
    await sleep(5); // file names are Date.now(): keep the two uploads apart
    const url2 = await appUpload(V, `users/${V.user.id}`);
    expect(url1).not.toBe(url2);
    expect(await objectCount(`users/${V.user.id}`)).toBe(2);
    expect([await status(url1), await status(url2)]).toEqual([200, 200]);

    const res = await invokeFunction(FN, { token: await accessToken(V.client) });
    const after = { objects: await objectCount(`users/${V.user.id}`), url1: await status(url1), url2: await status(url2) };
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id: 'S1', status: res.status, body: res.body, ...after })}`);
    expect(res.status).toBe(200);
    expect(after.objects).toBe(0);
    expect(after.url1).not.toBe(200);
    expect(after.url2).not.toBe(200);
  });

  it('S2 the bystander\'s photos and a club image are untouched', async () => {
    const vUrl = await appUpload(V, `users/${V.user.id}`);
    const b1 = await appUpload(B, `users/${B.user.id}`);
    await sleep(5);
    const b2 = await appUpload(B, `users/${B.user.id}`);
    // The club image is uploaded the app's way by that club's admin (finding 17: only a club's admin
    // or an app admin may write under <clubId>/). The row cascades when the club is deleted.
    await sql('insert into public.association_admins (user_id, association_id) values ($1, $2)', [B.user.id, clubId]);
    const clubUrl = await appUpload(B, `${clubId}/logo`); // associationRepositorySupabase.ts:103 prefix
    expect(vUrl).toBeTruthy();

    const res = await invokeFunction(FN, { token: await accessToken(V.client) });
    expect(res.status).toBe(200);
    expect(await objectCount(`users/${B.user.id}`)).toBe(2);
    expect(await objectCount(`${clubId}/logo`)).toBe(1);
    expect([await status(b1), await status(b2), await status(clubUrl)]).toEqual([200, 200, 200]);
  });

  it('S3 a user with no photos still deletes fine', async () => {
    expect(await objectCount(`users/${V.user.id}`)).toBe(0);
    const res = await invokeFunction(FN, { token: await accessToken(V.client) });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true });
    const { error } = await svc().auth.admin.getUserById(V.user.id);
    expect(error).not.toBeNull();
  });

  it('S4 more than one list() page of photos (105) is removed completely', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    const names = Array.from({ length: 105 }, (_, i) => `users/${V.user.id}/bulk-${String(i).padStart(3, '0')}.png`);
    for (let i = 0; i < names.length; i += 15) {
      const batch = await Promise.all(
        names.slice(i, i + 15).map((n) => svc().storage.from(BUCKET).upload(n, png, { contentType: 'image/png' }))
      );
      const failed = batch.find((r) => r.error);
      if (failed?.error) throw new Error(`seed S4: ${failed.error.message}`);
    }
    expect(await objectCount(`users/${V.user.id}`)).toBe(105);

    const res = await invokeFunction(FN, { token: await accessToken(V.client) });
    const left = await objectCount(`users/${V.user.id}`);
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id: 'S4', status: res.status, left })}`);
    expect(res.status).toBe(200);
    expect(left).toBe(0);
  });

  it('S5 if removing the photos fails, the function reports the photo step and the account stays intact', async () => {
    await appUpload(V, `users/${V.user.id}`);
    // LOCAL ONLY: make deleting V's objects fail at the database level.
    await sql(`create or replace function public.f16_fail_photo_delete() returns trigger language plpgsql as $$
      begin
        if old.bucket_id = '${BUCKET}' and old.name like 'users/${V.user.id}/%' then
          raise exception 'F16 fault injection';
        end if;
        return old;
      end $$`);
    await sql('create trigger f16_fault before delete on storage.objects for each row execute function public.f16_fail_photo_delete()');
    // Precondition: the fault really blocks a storage remove (proves the injection works).
    const { data: listed } = await svc().storage.from(BUCKET).list(`users/${V.user.id}`);
    await svc().storage.from(BUCKET).remove((listed ?? []).map((o) => `users/${V.user.id}/${o.name}`));
    expect(await objectCount(`users/${V.user.id}`)).toBe(1);

    const res = await invokeFunction(FN, { token: await accessToken(V.client) });
    const [{ n: usersRow }] = await sql<{ n: number }>('select count(*)::int as n from public.users where id = $1', [V.user.id]);
    const [{ n: authRow }] = await sql<{ n: number }>('select count(*)::int as n from auth.users where id = $1', [V.user.id]);
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ id: 'S5', status: res.status, body: res.body, usersRow, authRow })}`);
    expect(res.status).toBeGreaterThanOrEqual(500);
    expect(String(res.body?.error ?? '')).toMatch(/photo/i);
    expect(usersRow).toBe(1);
    expect(authRow).toBe(1);
  });
});
