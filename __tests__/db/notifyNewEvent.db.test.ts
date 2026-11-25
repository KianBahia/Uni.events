/**
 * R7: new-event push fan-out (supabase/functions/notify-new-event), on the LOCAL Supabase stack
 * (`npm run test:db`). Spec: docs/testing/requirements.md (R7).
 *
 * Requirement (the oracle): an event INSERT sends exactly one push per push token of the users who
 * are subscribed to the posting club and have notif_new_events on. Payload data is
 * {type:'newEventsFromSubscriptions', eventId, associationId}, channelId 'uni-events-new-events',
 * and the title names the club. Nobody else receives it, and nothing is sent for anything that
 * isn't an event insert. Expo accepts at most 100 messages per request (Expo push API docs).
 * Security expectation: only the database webhook can trigger pushes. A client holding the public
 * anon key, or a signed-in user, must not be able to make the function push (X1, X2).
 *
 * The DB webhook is not defined in the repo (only in the dashboard, index.ts:15-22), so the test
 * calls the function the way the webhook does: POST {type:'INSERT', table:'events', record} with
 * the service-role key.
 *
 * Expo is replaced by a capture server on 0.0.0.0:54390 that records every request and answers
 * like Expo (ok tickets, a 400 for more than 100 messages, DeviceNotRegistered tickets, or a 500).
 * The served function reaches it through EXPO_PUSH_URL (config.jsonc edge_runtime.secrets) =
 * http://host.docker.internal:54390/--/api/v2/push/send. beforeAll checks that value inside the
 * edge-runtime container BEFORE any call, so this file never sends anything to the real Expo.
 * Setup: docs/testing/db-environment.md.
 *
 * Partitions (one call, all present):
 *   P1 subscribed, notifications on, 1 token -> exactly 1 message
 *   P2 subscribed, 2 tokens                   -> 2 messages
 *   P3 subscribed, muted                       -> none
 *   P4 subscribed, no token                    -> none
 *   P5 not subscribed (same university)        -> none
 *   P6 subscribed to another club only         -> none
 * Edge cases:
 *   E1 not an events INSERT (UPDATE; INSERT on another table) -> 200, no request to Expo
 *   E2 no subscribers -> no request;  E3 every subscriber muted -> no request
 *   E4 101 tokens -> every Expo request has at most 100 messages, and all 101 are sent
 *   E5 Expo answers DeviceNotRegistered / HTTP 500 -> recorded only (status, body, token kept?)
 *   E6 a DB query error (local revoke, restored after) -> reported with a non-2xx status, not
 *      treated as "no subscribers", and nothing sent
 * Security probes:
 *   X1 only the public anon key, made-up record (real club id, fake event id, "Click this link")
 *      -> no push. The response and the accepting layer are recorded.
 *   X2 a signed-in student of U1, record naming a club of U2 -> no push. Who would be notified is
 *      recorded; the same record via the webhook path (service role) is recorded, not asserted.
 */
import { execFileSync } from 'child_process';
import { randomUUID } from 'crypto';
import * as http from 'http';
import { AddressInfo } from 'net';
import * as os from 'os';
import * as path from 'path';
import { accessToken, createTestUser, getLocalEnv, invokeFunction, serviceClient, sql, TestUser } from './helpers/localSupabase';

const FN = 'notify-new-event';
const PORT = 54390;
const CAPTURE_URL = `http://host.docker.internal:${PORT}/--/api/v2/push/send`;
const CHANNEL = 'uni-events-new-events';

type Message = { to: string; title: string; body: string; data: Record<string, unknown>; channelId?: string; sound?: string };
type Mode = 'ok' | 'deviceNotRegistered' | 'http500';

// ── capture server (stands in for Expo) ─────────────────────────────
const captured: Array<{ path: string; messages: Message[] }> = [];
let mode: Mode = 'ok';
const notRegistered = new Set<string>();
let server: http.Server;

function startCapture(): Promise<void> {
  server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      let messages: Message[] = [];
      try {
        const parsed = JSON.parse(raw);
        messages = Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        messages = [];
      }
      captured.push({ path: req.url ?? '', messages });
      res.setHeader('Content-Type', 'application/json');
      if (mode === 'http500') {
        res.statusCode = 500;
        res.end(JSON.stringify({ errors: [{ code: 'INTERNAL_SERVER_ERROR', message: 'capture server: simulated failure' }] }));
      } else if (messages.length > 100) {
        res.statusCode = 400;
        res.end(JSON.stringify({ errors: [{ code: 'PUSH_TOO_MANY_NOTIFICATIONS', message: 'You may not send more than 100 push notifications at once.' }] }));
      } else {
        res.end(JSON.stringify({
          data: messages.map((m) =>
            mode === 'deviceNotRegistered' && notRegistered.has(m.to)
              ? { status: 'error', message: `"${m.to}" is not a registered push notification recipient`, details: { error: 'DeviceNotRegistered', expoPushToken: m.to } }
              : { status: 'ok', id: randomUUID() }
          ),
        }));
      }
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    // 0.0.0.0: on Linux the function container reaches the host through the Docker host gateway.
    server.listen(PORT, '0.0.0.0', () => resolve());
  });
}

/** The EXPO_PUSH_URL the served function sees, read inside the edge-runtime container. */
function servedExpoUrl(): string | null {
  const env = { ...process.env, PATH: [process.env.PATH ?? '', path.join(os.homedir(), '.docker/bin'), '/Applications/Docker.app/Contents/Resources/bin'].join(path.delimiter) };
  const names = execFileSync('docker', ['ps', '--filter', 'name=supabase_edge_runtime_', '--format', '{{.Names}}'], { encoding: 'utf8', env }).trim().split('\n').filter(Boolean);
  if (names.length !== 1) return null;
  try {
    return execFileSync('docker', ['exec', names[0], 'printenv', 'EXPO_PUSH_URL'], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

const sent = () => captured.flatMap((r) => r.messages);
const tokensSent = () => sent().map((m) => m.to).sort();
const obs = (id: string, extra: Record<string, unknown>) =>
  // eslint-disable-next-line no-console
  console.log(`OBS ${JSON.stringify({ id, ...extra })}`);

// ── fixtures ────────────────────────────────────────────────────────
const svc = () => serviceClient();
let U1: string, U2: string;
const club = {} as Record<'K' | 'Z' | 'EMPTY' | 'MUTED' | 'BIG' | 'E', { id: string; name: string }>;
const users = {} as Record<'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6' | 'M' | 'BIG' | 'OU', TestUser>;
const tok = {} as Record<'P1' | 'P2a' | 'P2b' | 'P3' | 'P5' | 'P6' | 'M' | 'OU', string>;
const bigTokens: string[] = [];
let eventK: Record<string, unknown>;

const newToken = (label: string) => `ExponentPushToken[r7-${label}-${randomUUID().slice(0, 8)}]`;

async function newClub(university_id: string, label: string) {
  const name = `R7 Club ${label} ${randomUUID().slice(0, 8)}`;
  const { data, error } = await svc().from('associations').insert({ university_id, name }).select('id').single();
  if (error) throw new Error(`club ${label}: ${error.message}`);
  return { id: data.id as string, name };
}
async function subscribe(u: TestUser, clubId: string) {
  await sql('insert into public.user_association_subscriptions (user_id, association_id) values ($1, $2)', [u.user.id, clubId]);
}
async function addToken(u: TestUser, token: string) {
  await sql('insert into public.push_tokens (user_id, token) values ($1, $2)', [u.user.id, token]);
}
async function mute(u: TestUser) {
  await sql('update public.users set notif_new_events = false where id = $1', [u.user.id]);
}
async function newEvent(c: { id: string }, university_id: string, title: string) {
  const { data, error } = await svc().from('events')
    .insert({ university_id, association_id: c.id, title, start_date: new Date(Date.now() + 86_400_000).toISOString() })
    .select('*').single();
  if (error) throw new Error(`event: ${error.message}`);
  return data as Record<string, unknown>;
}

/** Calls the function as the DB webhook would (service-role key). */
async function webhook(body: unknown) {
  captured.length = 0;
  return invokeFunction(FN, { token: getLocalEnv().serviceRoleKey, body });
}
const insertOf = (record: Record<string, unknown>) => ({ type: 'INSERT', table: 'events', schema: 'public', record, old_record: null });

beforeAll(async () => {
  // Safety first: never call the function unless it is pointed at the capture server.
  const url = servedExpoUrl();
  if (url !== CAPTURE_URL) {
    throw new Error(
      `notify-new-event is not pointed at the capture server (EXPO_PUSH_URL inside the edge runtime = ${JSON.stringify(url)}). ` +
      `Restart the local stack with EXPO_PUSH_URL=${CAPTURE_URL} supabase start (docs/testing/db-environment.md). ` +
      'No request was sent to the function.'
    );
  }
  await startCapture();

  const [u1] = await sql<{ id: string }>("select id from public.universities where email_domain = 'epfl.ch'");
  U1 = u1.id;
  const u2Domain = `r7-${randomUUID().slice(0, 8)}.test`;
  const [u2] = await sql<{ id: string }>('insert into public.universities (name, email_domain) values ($1, $2) returning id', ['R7 Test Uni', u2Domain]);
  U2 = u2.id;

  club.K = await newClub(U1, 'K');
  club.Z = await newClub(U1, 'Z');
  club.EMPTY = await newClub(U1, 'EMPTY');
  club.MUTED = await newClub(U1, 'MUTED');
  club.BIG = await newClub(U1, 'BIG');
  club.E = await newClub(U2, 'E');

  for (const k of ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'M', 'BIG'] as const) users[k] = await createTestUser(`R7 ${k}`);
  users.OU = await createTestUser('R7 OU', u2Domain);

  // P1-P6 around club K
  for (const k of ['P1', 'P2', 'P3', 'P4'] as const) await subscribe(users[k], club.K.id);
  await subscribe(users.P6, club.Z.id);
  tok.P1 = newToken('p1'); await addToken(users.P1, tok.P1);
  tok.P2a = newToken('p2a'); await addToken(users.P2, tok.P2a);
  tok.P2b = newToken('p2b'); await addToken(users.P2, tok.P2b);
  tok.P3 = newToken('p3'); await addToken(users.P3, tok.P3); await mute(users.P3);
  tok.P5 = newToken('p5'); await addToken(users.P5, tok.P5);
  tok.P6 = newToken('p6'); await addToken(users.P6, tok.P6);
  // E3: the only subscriber of MUTED is muted (and has a token)
  await subscribe(users.M, club.MUTED.id);
  tok.M = newToken('m'); await addToken(users.M, tok.M); await mute(users.M);
  // E4: one subscriber of BIG with 101 device tokens
  await subscribe(users.BIG, club.BIG.id);
  for (let i = 0; i < 101; i++) bigTokens.push(newToken(`big${String(i).padStart(3, '0')}`));
  await sql('insert into public.push_tokens (user_id, token) select $1, unnest($2::text[])', [users.BIG.user.id, bigTokens]);
  // X2: a U2 subscriber of club E, with a token
  await subscribe(users.OU, club.E.id);
  tok.OU = newToken('ou'); await addToken(users.OU, tok.OU);

  eventK = await newEvent(club.K, U1, 'R7 Spring Party');
});

afterAll(async () => {
  if (server) await new Promise<void>((r) => server.close(() => r()));
  for (const u of Object.values(users)) await u?.cleanup().catch(() => undefined);
  const ids = Object.values(club).map((c) => c?.id).filter(Boolean);
  if (ids.length) await svc().from('associations').delete().in('id', ids);
  if (U2) await sql('delete from public.universities where id = $1', [U2]);
});

beforeEach(() => {
  mode = 'ok';
  notRegistered.clear();
  captured.length = 0;
});

describe('R7 partitions: one event insert in club K', () => {
  let res: Awaited<ReturnType<typeof invokeFunction>>;
  let snapshot: Message[] = [];
  let requests = 0;

  beforeAll(async () => {
    res = await webhook(insertOf(eventK));
    snapshot = sent();
    requests = captured.length;
    obs('P', { status: res.status, body: res.body, requests, messages: snapshot.length });
  });

  const count = (t: string) => snapshot.filter((m) => m.to === t).length;

  it('the function answers 200 and sends one request to Expo', () => {
    expect(res.status).toBe(200);
    expect(requests).toBe(1);
  });
  it('P1 subscribed, on, 1 token -> exactly 1 message', () => expect(count(tok.P1)).toBe(1));
  it('P2 subscribed, 2 tokens -> 2 messages (one per device)', () => {
    expect(count(tok.P2a)).toBe(1);
    expect(count(tok.P2b)).toBe(1);
  });
  it('P3 subscribed but muted -> none', () => expect(count(tok.P3)).toBe(0));
  it('P4 subscribed, no token -> none (nobody else is sent instead)', () => {
    expect(snapshot.map((m) => m.to).sort()).toEqual([tok.P1, tok.P2a, tok.P2b].sort());
  });
  it('P5 not subscribed -> none', () => expect(count(tok.P5)).toBe(0));
  it('P6 subscribed to another club -> none', () => expect(count(tok.P6)).toBe(0));
  it('payload: data, channelId, title with the club name, body with the event title', () => {
    for (const m of snapshot) {
      expect(m.data).toEqual({ type: 'newEventsFromSubscriptions', eventId: eventK.id, associationId: club.K.id });
      expect(m.channelId).toBe(CHANNEL);
      expect(m.title).toContain(club.K.name);
      expect(m.body).toContain('R7 Spring Party');
    }
  });
});

describe('R7 edge cases', () => {
  it('E1 an events UPDATE -> 200, no request to Expo', async () => {
    const res = await webhook({ type: 'UPDATE', table: 'events', schema: 'public', record: eventK, old_record: eventK });
    obs('E1-update', { status: res.status, body: res.body, requests: captured.length });
    expect(res.status).toBe(200);
    expect(captured).toHaveLength(0);
  });

  it('E1 an INSERT on another table -> 200, no request to Expo', async () => {
    const res = await webhook({ type: 'INSERT', table: 'associations', schema: 'public', record: { id: club.K.id, association_id: club.K.id, title: 'x' }, old_record: null });
    obs('E1-other-table', { status: res.status, body: res.body, requests: captured.length });
    expect(res.status).toBe(200);
    expect(captured).toHaveLength(0);
  });

  it('E2 a club with no subscribers -> no request', async () => {
    const ev = await newEvent(club.EMPTY, U1, 'R7 nobody');
    const res = await webhook(insertOf(ev));
    obs('E2', { status: res.status, body: res.body, requests: captured.length });
    expect(res.status).toBe(200);
    expect(captured).toHaveLength(0);
  });

  it('E3 every subscriber muted -> no request', async () => {
    const ev = await newEvent(club.MUTED, U1, 'R7 muted');
    const res = await webhook(insertOf(ev));
    obs('E3', { status: res.status, body: res.body, requests: captured.length });
    expect(res.status).toBe(200);
    expect(captured).toHaveLength(0);
  });

  // DIVERGES (finding 20, medium): all 101 messages go in ONE request (index.ts:124-142), which Expo
  // rejects (more than 100); the function still answers 200 {sent:101}. Run 1: sizes [101].
  it.failing('E4 101 tokens -> every Expo request has at most 100 messages, and all 101 are sent', async () => {
    const ev = await newEvent(club.BIG, U1, 'R7 big');
    const res = await webhook(insertOf(ev));
    const sizes = captured.map((r) => r.messages.length);
    obs('E4', { status: res.status, body: res.body, requests: captured.length, sizes });
    for (const s of sizes) expect(s).toBeLessThanOrEqual(100);
    expect(tokensSent()).toEqual([...bigTokens].sort());
  });

  it('E5 Expo answers DeviceNotRegistered for one token -> recorded (status, body, token kept?)', async () => {
    mode = 'deviceNotRegistered';
    notRegistered.add(tok.P1);
    const res = await webhook(insertOf(eventK));
    const [{ n }] = await sql<{ n: number }>('select count(*)::int as n from public.push_tokens where token = $1', [tok.P1]);
    obs('E5-device-not-registered', { status: res.status, body: res.body, requests: captured.length, badTokenRowsLeft: n });
    expect(captured.length).toBeGreaterThan(0); // the case ran; behaviour is recorded, not asserted
  });

  it('E5 Expo answers HTTP 500 -> recorded (status, body)', async () => {
    mode = 'http500';
    const res = await webhook(insertOf(eventK));
    obs('E5-http500', { status: res.status, body: res.body, requests: captured.length });
    expect(captured.length).toBeGreaterThan(0);
  });

  describe('E6 a DB query error', () => {
    let hadSelect = false;
    beforeEach(async () => {
      const [{ ok }] = await sql<{ ok: boolean }>("select has_table_privilege('service_role', 'public.user_association_subscriptions', 'select') as ok");
      hadSelect = ok;
      // LOCAL ONLY fault injection: the subscriptions query fails with a permission error.
      await sql('revoke select on public.user_association_subscriptions from service_role');
    });
    afterEach(async () => {
      if (hadSelect) await sql('grant select on public.user_association_subscriptions to service_role');
    });

    // DIVERGES (finding 21, low-medium): query errors are discarded (index.ts:76-112 read only
    // `data`), so a failed query answers 200 "No subscribers". Run 1: 200 "No subscribers".
    it.failing('E6 the error is reported with a non-2xx status, not treated as "no subscribers"', async () => {
      const res = await webhook(insertOf(eventK));
      obs('E6', { status: res.status, body: res.body, requests: captured.length });
      expect(captured).toHaveLength(0);
      expect(res.status).toBeGreaterThanOrEqual(400);
    });
  });
});

describe('R7 security probes', () => {
  // DIVERGES (finding 19, high): the function never checks its caller and trusts the payload. Run 1:
  // the anon JWT (and, locally, no Authorization header at all) -> 200 {sent:3}, every K subscriber
  // got "Click this link".
  it.failing('X1 only the public anon key + a made-up record -> no push', async () => {
    captured.length = 0;
    const record = { id: randomUUID(), association_id: club.K.id, title: 'Click this link' };
    // Layer evidence: no Authorization header at all (only apikey), recorded.
    const noAuth = await invokeFunction(FN, { body: insertOf(record) });
    const noAuthRequests = captured.length;
    captured.length = 0;
    const res = await invokeFunction(FN, { token: getLocalEnv().anonKey, body: insertOf(record) });
    obs('X1', {
      noAuthHeader: { status: noAuth.status, requests: noAuthRequests },
      anonJwt: { status: res.status, body: res.body, requests: captured.length, titles: sent().map((m) => m.body), recipients: sent().length },
    });
    expect(captured).toHaveLength(0);
  });

  // DIVERGES (finding 19): a U1 student's JWT pushed to the U2 club's subscriber. Run 1: 200 {sent:1}.
  it.failing('X2 a signed-in U1 student, record naming a U2 club -> no push', async () => {
    const record = { id: randomUUID(), association_id: club.E.id, title: 'Cross-university' };
    captured.length = 0;
    const res = await invokeFunction(FN, { token: await accessToken(users.P5.client), body: insertOf(record) });
    const viaStudent = { status: res.status, body: res.body, requests: captured.length, toU2Subscriber: tokensSent().includes(tok.OU) };
    const viaWebhook = await webhook(insertOf(record));
    obs('X2', {
      viaStudentJwt: viaStudent,
      viaServiceRole: { status: viaWebhook.status, body: viaWebhook.body, toU2Subscriber: tokensSent().includes(tok.OU) },
    });
    expect(viaStudent.requests).toBe(0);
  });
});
