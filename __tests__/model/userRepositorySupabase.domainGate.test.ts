/**
 * R9: unsupported email domain rejected at sign-in. Equivalence partitioning plus one
 * property-based test (fast-check). Spec: docs/testing/requirements.md (R9, findings 1 and 9).
 *
 * Gate under test: userRepositorySupabase.getCurrentUser() (src/model/user/userRepositorySupabase.ts
 * 35-72), driven by the sign-in view model (src/ui/hooks/useSignInViewModel.ts 52-63) over the mocked
 * Supabase client. repositoryFactory is mocked so the view model uses the real Supabase repository.
 * The gate reads the AUTH user's stored email (supabase.auth.getUser), not the typed email.
 * The universities lookup is modelled as Postgres `=` on the stored lower-case domain (case-sensitive).
 *
 * Partition table (input = auth email, plus whether a users row already exists)
 * | ID | Class                    | Representative     | Expected                                   | Source of expectation                  |
 * |----|--------------------------|--------------------|--------------------------------------------|----------------------------------------|
 * | D1 | supported                | alex@epfl.ch       | accepted, profile inserted (uni-epfl)      | R9 (contrapositive)                    |
 * | D2 | unsupported              | alex@unknown.edu   | signed out, "not yet supported", no insert | R9                                     |
 * | D3 | upper-case supported     | alex@EPFL.CH       | accepted, looked up as 'epfl.ch'           | R9 (same domain); validate-signup too  |
 * | D4 | subdomain                | alex@x.epfl.ch     | rejected (exact-domain match)              | R9 as written; subdomains = product Q  |
 * | D5 | missing @                | alexepfl.ch        | rejected, no insert                        | R9 (no domain)                         |
 * | D6 | empty                    | ''                 | rejected, no lookup, no insert             | R9 (no domain)                         |
 * | D7 | trailing whitespace      | 'alex@epfl.ch '    | accepted (whitespace is not a domain)      | R9 + code intent; currently FAILS (F9) |
 * | D8 | profile already exists   | alex@unknown.edu   | accepted, no lookup, no insert, no sign-out| code: gate runs on first sign-in only  |
 * | P1 | any case mask of a domain| fc.domain() + mask | same result as the lower-case form         | R9 (domains are case-insensitive)      |
 */
import { act, renderHook } from '@testing-library/react-native';
import fc from 'fast-check';
import { supabase } from '../../src/model/db/supabaseClient';
import { userRepositorySupabase } from '../../src/model/user/userRepositorySupabase';
import { useSignInViewModel } from '../../src/ui/hooks/useSignInViewModel';

jest.mock('../../src/model/db/repositoryFactory', () => {
  const actual = jest.requireActual('../../src/model/db/repositoryFactory');
  return {
    ...actual,
    userRepository: jest.requireActual('../../src/model/user/userRepositorySupabase').userRepositorySupabase,
  };
});

const NOT_SUPPORTED = 'Your university is not yet supported. Contact hello@uni.events to get your university added.';
const UNIVERSITIES: Record<string, string> = { 'epfl.ch': 'uni-epfl' };
const EXISTING_PROFILE = {
  id: 'u1',
  university_id: 'uni-epfl',
  email: 'alex@unknown.edu',
  display_name: 'Alex',
  photo_url: null,
  role: 'student',
  created_at: '2026-01-01T00:00:00Z',
};

const mockGetUser = supabase.auth.getUser as unknown as jest.Mock;
const mockSignIn = supabase.auth.signInWithPassword as unknown as jest.Mock;
const mockSignOut = supabase.auth.signOut as unknown as jest.Mock;

interface Calls {
  uniLookups: string[];
  inserts: Record<string, unknown>[];
}

/** Fake tables for one scenario: the auth user's email and whether a profile row exists. */
function arrange(authEmail: string, { profileExists = false } = {}): Calls {
  const calls: Calls = { uniLookups: [], inserts: [] };
  mockGetUser.mockResolvedValue({ data: { user: { id: 'u1', email: authEmail, user_metadata: {} } }, error: null });
  jest.spyOn(supabase, 'from').mockImplementation(((table: string) => {
    if (table === 'users') {
      return {
        select: () => ({
          eq: () => ({
            single: async () =>
              profileExists
                ? { data: EXISTING_PROFILE, error: null }
                : { data: null, error: { code: 'PGRST116', message: 'no rows' } },
          }),
        }),
        insert: async (row: Record<string, unknown>) => {
          calls.inserts.push(row);
          return { error: null };
        },
      };
    }
    if (table === 'universities') {
      return {
        select: () => ({
          eq: (_col: string, domain: string) => ({
            single: async () => {
              calls.uniLookups.push(domain);
              const id = UNIVERSITIES[domain]; // Postgres `=`: exact, case-sensitive
              return id
                ? { data: { id }, error: null }
                : { data: null, error: { code: 'PGRST116', message: 'no rows' } };
            },
          }),
        }),
      };
    }
    throw new Error(`unexpected table ${table}`);
  }) as unknown as typeof supabase.from);
  return calls;
}

/** Signs in through the view model (typed email is always valid; the gate uses the auth email). */
async function signIn() {
  const { result } = renderHook(() => useSignInViewModel());
  act(() => {
    result.current.setEmail('alex@epfl.ch');
    result.current.setPassword('secret1');
  });
  await act(async () => {
    await result.current.submit();
  });
  return result;
}

function expectAccepted(result: { current: ReturnType<typeof useSignInViewModel> }) {
  expect(mockSignOut).not.toHaveBeenCalled();
  expect(result.current.error).toBeNull();
}

function expectRejected(result: { current: ReturnType<typeof useSignInViewModel> }, calls: Calls) {
  expect(mockSignOut).toHaveBeenCalledTimes(1);
  expect(result.current.error).toBe(NOT_SUPPORTED);
  expect(calls.inserts).toHaveLength(0);
}

beforeEach(() => {
  mockSignIn.mockReset().mockResolvedValue({ data: {}, error: null });
  mockSignOut.mockClear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('R9 domain gate: equivalence partitions', () => {
  it('D1 supported domain: accepted, profile created for its university', async () => {
    const calls = arrange('alex@epfl.ch');
    const result = await signIn();
    expectAccepted(result);
    expect(calls.uniLookups).toEqual(['epfl.ch']);
    expect(calls.inserts).toEqual([expect.objectContaining({ id: 'u1', university_id: 'uni-epfl', role: 'student' })]);
  });

  it('D2 unsupported domain: signed out, "not yet supported" shown, no profile inserted', async () => {
    const calls = arrange('alex@unknown.edu');
    const result = await signIn();
    expectRejected(result, calls);
    expect(calls.uniLookups).toEqual(['unknown.edu']);
  });

  it('D3 upper-case supported domain: accepted, looked up in lower case', async () => {
    const calls = arrange('alex@EPFL.CH');
    const result = await signIn();
    expectAccepted(result);
    expect(calls.uniLookups).toEqual(['epfl.ch']);
    expect(calls.inserts).toHaveLength(1);
  });

  it('D4 subdomain of a supported domain: rejected (exact-domain match)', async () => {
    const calls = arrange('alex@x.epfl.ch');
    const result = await signIn();
    expectRejected(result, calls);
    expect(calls.uniLookups).toEqual(['x.epfl.ch']);
  });

  it('D5 missing @: rejected, no profile inserted', async () => {
    const calls = arrange('alexepfl.ch');
    const result = await signIn();
    expectRejected(result, calls);
  });

  it('D6 empty email: rejected before any university lookup', async () => {
    const calls = arrange('');
    const result = await signIn();
    expectRejected(result, calls);
    expect(calls.uniLookups).toEqual([]);
  });

  // KNOWN DEFECT, requirements finding 9: getCurrentUser lower-cases but does not trim the domain,
  // so 'epfl.ch ' misses the universities row and a supported user is rejected. it.failing keeps
  // CI green while the defect exists. Once fixed, this test fails, signalling that .failing
  // should be removed (TDD cycle).
  it.failing('D7 trailing whitespace on a supported domain: accepted (finding 9)', async () => {
    const calls = arrange('alex@epfl.ch ');
    const result = await signIn();
    expectAccepted(result);
    expect(calls.inserts).toHaveLength(1);
  });

  it('D8 profile already exists: accepted without a domain check (gate runs on first sign-in only)', async () => {
    const calls = arrange('alex@unknown.edu', { profileExists: true });
    const result = await signIn();
    expectAccepted(result);
    expect(calls.uniLookups).toEqual([]);
    expect(calls.inserts).toEqual([]);
  });
});

describe('R9 domain gate: case-insensitivity property', () => {
  /** Applies a random upper/lower-case mask to a domain. */
  const caseVariant = (base: fc.Arbitrary<string>) =>
    base.chain((d) =>
      fc
        .array(fc.boolean(), { minLength: d.length, maxLength: d.length })
        .map((mask) => ({ lower: d.toLowerCase(), variant: [...d].map((c, i) => (mask[i] ? c.toUpperCase() : c.toLowerCase())).join('') }))
    );

  async function gateAccepts(domain: string): Promise<boolean> {
    arrange(`alex@${domain}`);
    const user = await userRepositorySupabase.getCurrentUser();
    jest.restoreAllMocks();
    return user !== null;
  }

  it('P1 any case variant of a domain gets the same result as its lower-case form', async () => {
    await fc.assert(
      fc.asyncProperty(
        caseVariant(fc.oneof(fc.constantFrom('epfl.ch', 'unknown.edu'), fc.domain())),
        async ({ lower, variant }) => {
          expect(await gateAccepts(variant)).toBe(await gateAccepts(lower));
        }
      ),
      { seed: 20261124, numRuns: 200 }
    );
  });
});
