// Helpers for DB integration tests. LOCAL Supabase stack only.
//
// Connection details are read at runtime from `supabase status -o env`; nothing is hardcoded.
// getLocalEnv() refuses any API URL that isn't on localhost, so these tests can never hit the
// real project. Only API_URL and the two local keys are used (never the LINKED_* values the CLI
// may also print). See docs/testing/db-environment.md.
import { execFileSync } from 'child_process';
import { randomUUID } from 'crypto';
import * as os from 'os';
import * as path from 'path';
import { createClient, SupabaseClient, User } from '@supabase/supabase-js';

export interface LocalEnv {
  apiUrl: string;
  anonKey: string;
  serviceRoleKey: string;
}

const HELP = 'Local Supabase not available: run `supabase start` first (see docs/testing/db-environment.md).';

let cached: LocalEnv | null = null;

function parseEnv(output: string): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const line of output.split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)="?(.*?)"?$/);
    if (m) vars[m[1]] = m[2];
  }
  return vars;
}

export function getLocalEnv(): LocalEnv {
  if (cached) return cached;

  // The CLI is installed under ~/.local/bin and Docker's helpers under Docker.app; add them in case
  // the test process didn't inherit the user's shell PATH.
  const extraPath = [
    path.join(os.homedir(), '.local/bin'),
    path.join(os.homedir(), '.docker/bin'),
    '/Applications/Docker.app/Contents/Resources/bin',
  ].join(path.delimiter);

  let output: string;
  try {
    output = execFileSync('supabase', ['status', '-o', 'env'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, PATH: `${process.env.PATH ?? ''}${path.delimiter}${extraPath}` },
    });
  } catch (err) {
    const cause = err instanceof Error ? err.message.split('\n')[0] : String(err);
    throw new Error(`${HELP} Cause: ${cause}`);
  }

  const vars = parseEnv(output);
  const apiUrl = vars.API_URL;
  const anonKey = vars.ANON_KEY ?? vars.PUBLISHABLE_KEY;
  const serviceRoleKey = vars.SERVICE_ROLE_KEY ?? vars.SECRET_KEY;
  if (!apiUrl || !anonKey || !serviceRoleKey) {
    throw new Error(`${HELP} Cause: \`supabase status -o env\` did not report API_URL and keys.`);
  }

  // Hard guard: never talk to anything but the local stack.
  const host = new URL(apiUrl).hostname;
  if (host !== '127.0.0.1' && host !== 'localhost') {
    throw new Error(`Refusing to run DB tests against non-local API_URL host "${host}".`);
  }

  cached = { apiUrl, anonKey, serviceRoleKey };
  return cached;
}

const NO_SESSION = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

/** Bypasses RLS. Use only for arranging and inspecting test data, never as the subject under test. */
export function serviceClient(): SupabaseClient {
  const env = getLocalEnv();
  return createClient(env.apiUrl, env.serviceRoleKey, NO_SESSION);
}

/** Unauthenticated client (anon role), subject to RLS. */
export function anonClient(): SupabaseClient {
  const env = getLocalEnv();
  return createClient(env.apiUrl, env.anonKey, NO_SESSION);
}

export interface TestUser {
  user: User;
  email: string;
  /** Client signed in as this user (authenticated role), subject to RLS. */
  client: SupabaseClient;
  /** Deletes the auth user; app rows cascade (users.id references auth.users on delete cascade). */
  cleanup: () => Promise<void>;
}

/**
 * Creates a fresh, confirmed auth user and returns a client signed in as that user.
 * The domain defaults to epfl.ch. Pass another supported domain (one with a universities row) to
 * place the user in that university: the handle_new_user trigger maps the domain to its university.
 */
export async function createTestUser(displayName = 'DB Test User', domain = 'epfl.ch'): Promise<TestUser> {
  const admin = serviceClient();
  const email = `test-${randomUUID()}@${domain}`;
  const password = `pw-${randomUUID()}`;

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });
  if (error || !data.user) throw new Error(`createTestUser: ${error?.message ?? 'no user returned'}`);
  const user = data.user;

  const client = anonClient();
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) {
    await admin.auth.admin.deleteUser(user.id);
    throw new Error(`createTestUser sign-in: ${signInError.message}`);
  }

  return {
    user,
    email,
    client,
    cleanup: async () => {
      await client.auth.signOut();
      const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
      if (deleteError) throw new Error(`cleanup ${email}: ${deleteError.message}`);
    },
  };
}
