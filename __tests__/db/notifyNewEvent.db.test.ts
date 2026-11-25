/**
 * R7: new-event push fan-out (supabase/functions/notify-new-event), on the LOCAL Supabase stack
 * (`npm run test:db`). Spec: docs/testing/requirements.md (R7).
 *
 * Requirement (the oracle): an event INSERT sends exactly one push per push token of the users who
 * are subscribed to the posting club and have notif_new_events on. Payload data is
 * {type:'newEventsFromSubscriptions', eventId, associationId}, channelId 'uni-events-new-events',
 * and the title names the club. Nobody else receives it, and nothing is sent for anything that
 * isn't an event insert. Expo accepts at most 100 messages per request (Expo push API docs).
 * Security expectation (findings 19-21 fixed behaviour): only the database webhook can trigger
 * pushes. The webhook sends the header `x-webhook-secret`, equal to the function's
 * NOTIFY_WEBHOOK_SECRET; any caller without it, or with a wrong value, gets 401 and nothing is read
 * or sent. The Authorization header plays no part in that check (in production the webhook's bearer
 * is not the function's service-role key; X8). The event is re-read from the
 * database by record.id, and only the DB's title and association_id are used; an unknown event id
 * gets 200 and no push. Expo is called in chunks of at most 100 messages, each response is checked,
 * and the real sent count is reported. Every DB query error is reported as a 500 naming the step.
 *
 * The DB webhook is not defined in the repo (only in the dashboard, index.ts:15-22), so the test
 * calls the function the way the webhook does: POST {type:'INSERT', table:'events', record} with
 * `x-webhook-secret` and a service-role bearer. The secret is a fixed local test value, read from
 * process.env.NOTIFY_WEBHOOK_SECRET; beforeAll checks that the served function has the same value
 * (config.jsonc edge_runtime.secrets), without printing either.
 *
 * Expo is replaced by a capture server on 0.0.0.0:31390 that records every request and answers
 * like Expo (ok tickets, a 400 for more than 100 messages, DeviceNotRegistered tickets, or a 500).
 * The served function reaches it through EXPO_PUSH_URL (config.jsonc edge_runtime.secrets) =
 * http://host.docker.internal:31390/--/api/v2/push/send. A preflight run when the file loads checks
 * that value (and the webhook secret) inside the edge-runtime container, and that the port is free,
 * BEFORE any call; if anything is wrong, one test fails with the reason and the rest are skipped,
 * so this file never sends anything to the real Expo.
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
 *   E4 101 tokens -> every Expo request has at most 100 messages, all 101 are sent, 200 {sent:101}
 *   E5 Expo answers DeviceNotRegistered / HTTP 500 -> recorded only (status, body, token kept?);
 *      error tickets and stale tokens are O8, out of scope
 *   E6 a DB query error (local revoke, restored after) -> 500 naming the subscriptions step, not
 *      treated as "no subscribers", and nothing sent
 *   E7 101 tokens, Expo fails the 2nd request (HTTP 500) -> non-2xx naming chunk 2 of 2, sent = 100
 * Security probes (finding 19):
 *   X1 only the public anon key, made-up record (real club id, fake event id, "Click this link")
 *      -> 401, no push
 *   X2 a signed-in student of U1, record naming a club of U2 -> 401, no push (the same made-up
 *      record via the webhook key is recorded: the event doesn't exist, so nothing is sent)
 *   X3 no Authorization header and no secret -> 401, no push
 *   X4 the webhook's key, but a made-up event id -> 200, no push
 *   X5 the webhook's key, the real event id, but a forged title and association_id in the payload
 *      -> the push uses the DB's title and club, and goes to that club's subscribers only
 *   X6 the service-role key as bearer but no x-webhook-secret -> 401, no push
 *   X7 a wrong x-webhook-secret (same length; and a short one) -> 401, no push
 *   X8 the right x-webhook-secret with a bearer that is NOT the service-role key (the anon key, as
 *      in production) -> 200, pushed to the club's subscribers
 */
import { execFileSync } from 'child_process';
import { randomUUID } from 'crypto';
import * as http from 'http';
import { AddressInfo } from 'net';
import * as os from 'os';
import * as path from 'path';
import { accessToken, createTestUser, getLocalEnv, invokeFunction, serviceClient, sql, TestUser } from './helpers/localSupabase';

const FN = 'notify-new-event';
// Below 32768 on purpose: Linux's ephemeral source-port range is 32768-60999 (macOS 49152-65535).
// 54390 sat inside it, and on CI a client socket of an earlier suite held it -> EADDRINUSE.
const PORT = 31390;
const CAPTURE_URL = `http://host.docker.internal:${PORT}/--/api/v2/push/send`;
const CHANNEL = 'uni-events-new-events';
const SECRET = process.env.NOTIFY_WEBHOOK_SECRET ?? '';

type Message = { to: string; title: string; body: string; data: Record<string, unknown>; channelId?: string; sound?: string };
type Mode = 'ok' | 'deviceNotRegistered' | 'http500' | 'failSecond';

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
      if (mode === 'http500' || (mode === 'failSecond' && captured.length === 2)) {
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
    server.once('error', (err: NodeJS.ErrnoException) =>
      reject(err.code === 'EADDRINUSE' ? new Error(portInUseMessage()) : err)
    );
    // 0.0.0.0: on Linux the function container reaches the host through the Docker host gateway.
    server.listen(PORT, '0.0.0.0', () => resolve());
  });
}

function portInUseMessage(): string {
  let owner = '';
  try {
    owner = execFileSync('lsof', ['-nP', `-iTCP:${PORT}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    owner = '';
  }
  return `Port ${PORT} is already in use, so the R7 capture server (the Expo stand-in) can't start. ` +
    'Free the port and rerun. The function was not called.' + (owner ? `\nlsof:\n${owner}` : '');
}

/** The EXPO_PUSH_URL the served function sees, read inside the edge-runtime container. */
function servedEnv(name: string): string | null {
  const env = { ...process.env, PATH: [process.env.PATH ?? '', path.join(os.homedir(), '.docker/bin'), '/Applications/Docker.app/Contents/Resources/bin'].join(path.delimiter) };
  const names = execFileSync('docker', ['ps', '--filter', 'name=supabase_edge_runtime_', '--format', '{{.Names}}'], { encoding: 'utf8', env }).trim().split('\n').filter(Boolean);
  if (names.length !== 1) return null;
  try {
    return execFileSync('docker', ['exec', names[0], 'printenv', name], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

/** True if 0.0.0.0:PORT can be listened on right now (checked synchronously in a child process). */
function portFree(): boolean {
  const probe = `const s=require('net').createServer();s.once('error',()=>process.exit(1));s.listen(${PORT},'0.0.0.0',()=>s.close(()=>process.exit(0)));`;
  try {
    execFileSync(process.execPath, ['-e', probe], { stdio: 'ignore', timeout: 10000 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Preflight, run when the file is loaded, before any test is registered. Returns a message if R7
 * can't run safely: the function isn't pointed at the capture server, the webhook secret is missing
 * or differs, or the capture port is taken. Then the file registers ONE failing test with that
 * message and skips every R7 test, so the function is never called.
 */
function preflight(): string | null {
  const url = servedEnv('EXPO_PUSH_URL');
  if (url !== CAPTURE_URL) {
    return `notify-new-event is not pointed at the capture server (EXPO_PUSH_URL inside the edge runtime = ${JSON.stringify(url)}). ` +
      `Restart the local stack with EXPO_PUSH_URL=${CAPTURE_URL} supabase start (docs/testing/db-environment.md). ` +
      'No request was sent to the function.';
  }
  // The webhook secret: set for this process, and the same value inside the served function.
  // Compared, never printed.
  if (!SECRET || servedEnv('NOTIFY_WEBHOOK_SECRET') !== SECRET) {
    return 'NOTIFY_WEBHOOK_SECRET is unset here, or differs from the value inside the edge runtime. ' +
      'Start the stack and run the tests with the same NOTIFY_WEBHOOK_SECRET (docs/testing/db-environment.md). ' +
      'No request was sent to the function.';
  }
  if (!portFree()) return portInUseMessage();
  return null;
}
const PREFLIGHT = preflight();
const r7describe = PREFLIGHT ? describe.skip : describe;

/** Set only once the capture server AND all fixtures are up; nothing calls the function before. */
let ready = false;
const NOT_READY = 'R7 setup did not complete (see the first error); the function was not called.';

/** Calls the function, but only after a complete setup. */
function invoke(opts: Parameters<typeof invokeFunction>[1]) {
  if (!ready) throw new Error(NOT_READY);
  return invokeFunction(FN, opts);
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

/** Calls the function as the DB webhook would: x-webhook-secret, plus a service-role bearer. */
async function webhook(body: unknown) {
  captured.length = 0;
  return invoke({ token: getLocalEnv().serviceRoleKey, body, headers: { 'x-webhook-secret': SECRET } });
}
const insertOf = (record: Record<string, unknown>) => ({ type: 'INSERT', table: 'events', schema: 'public', record, old_record: null });

if (PREFLIGHT) {
  // One clear failure instead of one copy per test; every R7 test below is skipped.
  it('R7 preflight: capture server port, EXPO_PUSH_URL and NOTIFY_WEBHOOK_SECRET', () => {
    throw new Error(PREFLIGHT);
  });
}

beforeAll(async () => {
  if (PREFLIGHT) return; // nothing to set up: the preflight test reports why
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
  ready = true;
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

r7describe('R7 partitions: one event insert in club K', () => {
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

r7describe('R7 edge cases', () => {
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

  // Finding 20: chunks of at most 100, each checked, real count reported.
  it('E4 101 tokens -> every Expo request has at most 100 messages, all 101 are sent, 200 {sent:101}', async () => {
    const ev = await newEvent(club.BIG, U1, 'R7 big');
    const res = await webhook(insertOf(ev));
    const sizes = captured.map((r) => r.messages.length);
    obs('E4', { status: res.status, body: res.body, requests: captured.length, sizes });
    for (const s of sizes) expect(s).toBeLessThanOrEqual(100);
    expect(tokensSent()).toEqual([...bigTokens].sort());
    expect(res.status).toBe(200);
    expect(res.body?.sent).toBe(101);
  });

  // Finding 20: a failed chunk is reported, the others are still sent, and only accepted ones count.
  it('E7 101 tokens, Expo fails the 2nd request -> non-2xx naming chunk 2 of 2, sent = 100', async () => {
    mode = 'failSecond';
    const ev = await newEvent(club.BIG, U1, 'R7 big, chunk fails');
    const res = await webhook(insertOf(ev));
    const sizes = captured.map((r) => r.messages.length);
    obs('E7', { status: res.status, body: res.body, requests: captured.length, sizes });
    expect(captured).toHaveLength(2);
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(res.body)).toMatch(/chunk 2\/2/);
    expect(res.body?.sent).toBe(100);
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

    // Finding 21: every query's error is checked; the response names the failing step.
    it('E6 the error is reported as a 500 naming the subscriptions step, not treated as "no subscribers"', async () => {
      const res = await webhook(insertOf(eventK));
      obs('E6', { status: res.status, body: res.body, requests: captured.length });
      expect(captured).toHaveLength(0);
      expect(res.status).toBe(500);
      expect(JSON.stringify(res.body)).toMatch(/subscri/i);
    });
  });
});

r7describe('R7 security probes (finding 19)', () => {
  // Only a caller with the right x-webhook-secret may trigger a push; the gateway is not relied on.
  it('X1 only the public anon key + a made-up record -> 401, no push', async () => {
    captured.length = 0;
    const record = { id: randomUUID(), association_id: club.K.id, title: 'Click this link' };
    const res = await invoke({ token: getLocalEnv().anonKey, body: insertOf(record) });
    obs('X1', { status: res.status, body: res.body, requests: captured.length, recipients: sent().length });
    expect(captured).toHaveLength(0);
    expect(res.status).toBe(401);
  });

  it('X2 a signed-in U1 student, record naming a U2 club -> 401, no push', async () => {
    const record = { id: randomUUID(), association_id: club.E.id, title: 'Cross-university' };
    captured.length = 0;
    const res = await invoke({ token: await accessToken(users.P5.client), body: insertOf(record) });
    const viaStudent = { status: res.status, body: res.body, requests: captured.length, toU2Subscriber: tokensSent().includes(tok.OU) };
    // Recorded: the same made-up record via the webhook key. The event doesn't exist, so nothing is sent.
    const viaWebhook = await webhook(insertOf(record));
    obs('X2', {
      viaStudentJwt: viaStudent,
      viaServiceRole: { status: viaWebhook.status, body: viaWebhook.body, requests: captured.length, toU2Subscriber: tokensSent().includes(tok.OU) },
    });
    expect(viaStudent.requests).toBe(0);
    expect(viaStudent.status).toBe(401);
  });

  it('X3 no Authorization header and no secret -> 401, no push', async () => {
    captured.length = 0;
    const record = { id: randomUUID(), association_id: club.K.id, title: 'Click this link' };
    const res = await invoke({ body: insertOf(record) });
    obs('X3', { status: res.status, body: res.body, requests: captured.length });
    expect(captured).toHaveLength(0);
    expect(res.status).toBe(401);
  });

  it('X4 the webhook key but a made-up event id -> 200, no push', async () => {
    const res = await webhook(insertOf({ id: randomUUID(), association_id: club.K.id, title: 'Click this link' }));
    obs('X4', { status: res.status, body: res.body, requests: captured.length });
    expect(captured).toHaveLength(0);
    expect(res.status).toBe(200);
  });

  it('X5 the webhook key, the real event id, forged title and club -> DB values, real club\'s subscribers only', async () => {
    const res = await webhook(insertOf({ ...eventK, title: 'Forged', association_id: club.Z.id }));
    const msgs = sent();
    obs('X5', { status: res.status, body: res.body, requests: captured.length, recipients: msgs.length, toZSubscriber: tokensSent().includes(tok.P6) });
    expect(res.status).toBe(200);
    expect(tokensSent()).toEqual([tok.P1, tok.P2a, tok.P2b].sort());
    for (const m of msgs) {
      expect(m.data).toEqual({ type: 'newEventsFromSubscriptions', eventId: eventK.id, associationId: club.K.id });
      expect(m.title).toContain(club.K.name);
      expect(m.body).toContain('R7 Spring Party');
      expect(JSON.stringify(m)).not.toContain('Forged');
    }
  });

  it('X6 the service-role key as bearer but no x-webhook-secret -> 401, no push', async () => {
    captured.length = 0;
    const res = await invoke({ token: getLocalEnv().serviceRoleKey, body: insertOf(eventK) });
    obs('X6', { status: res.status, body: res.body, requests: captured.length });
    expect(captured).toHaveLength(0);
    expect(res.status).toBe(401);
  });

  it('X7 a wrong x-webhook-secret (same length; and a short one) -> 401, no push', async () => {
    const sameLength = SECRET.slice(0, -1) + (SECRET.endsWith('x') ? 'y' : 'x');
    const results: Array<{ variant: string; status: number; requests: number }> = [];
    for (const [variant, value] of [['same-length', sameLength], ['short', 'x']] as const) {
      captured.length = 0;
      const res = await invoke({ token: getLocalEnv().serviceRoleKey, body: insertOf(eventK), headers: { 'x-webhook-secret': value } });
      results.push({ variant, status: res.status, requests: captured.length });
    }
    obs('X7', { results });
    for (const r of results) {
      expect(r.requests).toBe(0);
      expect(r.status).toBe(401);
    }
  });

  it('X8 the right x-webhook-secret with a bearer that is not the service-role key -> 200, pushed', async () => {
    captured.length = 0;
    const res = await invoke({ token: getLocalEnv().anonKey, body: insertOf(eventK), headers: { 'x-webhook-secret': SECRET } });
    obs('X8', { status: res.status, body: res.body, requests: captured.length, recipients: sent().length });
    expect(res.status).toBe(200);
    expect(tokensSent()).toEqual([tok.P1, tok.P2a, tok.P2b].sort());
  });
});
