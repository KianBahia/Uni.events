/**
 * R19: reset-password view model. TDD red phase: written before the implementation.
 * Spec: docs/testing/requirements.md (R19). Techniques: EP over link states, EP/BVA over fields.
 *
 * Clauses -> tests
 *   C1 link state from the URL (valid only with access + refresh token and type=recovery)  L1-L8
 *   C3 field validation, in order, with no Supabase call on invalid input                 F1-F5
 *   C4 valid input: setSession(link tokens) then updateUser({ password })                 S1
 *   C5 setSession fails: session message, no updateUser, no redirect                      S2, S3
 *   C6 updateUser fails: its message shown, no redirect                                   S4
 *   C7 success: router.replace('/(tabs)')                                                 S1
 * (C2 invalid-link UI, C8 redirectTo, C9 auth gate are covered in other files.)
 */
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useResetPasswordViewModel } from '../../src/ui/hooks/useResetPasswordViewModel';
import { supabase } from '../../src/model/db/supabaseClient';
import { mockReplace } from '../../__mocks__/expo-router';

const mockSetSession = supabase.auth.setSession as unknown as jest.Mock;
const mockUpdateUser = supabase.auth.updateUser as unknown as jest.Mock;

const MSG = {
  EMPTY: 'Enter and confirm your new password.',
  SHORT: 'Password must be at least 6 characters.',
  MISMATCH: 'Passwords do not match.',
  SESSION: 'This reset link is invalid or has expired. Request a new one.',
};

// Supabase implicit-flow recovery redirect (assumption A1): tokens in the URL fragment.
const VALID_LINK =
  'uni-events://reset-password#access_token=AT123&expires_in=3600&refresh_token=RT456&token_type=bearer&type=recovery';

beforeEach(() => {
  mockSetSession.mockReset().mockResolvedValue({ data: { session: {}, user: {} }, error: null });
  mockUpdateUser.mockReset().mockResolvedValue({ data: { user: {} }, error: null });
  mockReplace.mockClear();
});

async function readyHook(url: string | null = VALID_LINK) {
  const hook = renderHook(() => useResetPasswordViewModel(url));
  await waitFor(() => expect(hook.result.current.linkState).toBe('valid'));
  return hook;
}

async function fillAndSubmit(
  result: { current: ReturnType<typeof useResetPasswordViewModel> },
  newPassword: string,
  confirm: string
) {
  act(() => {
    result.current.setNewPassword(newPassword);
    result.current.setConfirmPassword(confirm);
  });
  await act(async () => {
    await result.current.submit();
  });
}

// ── C1: link state partitions ──────────────────────────────────────────

describe('R19 C1: link state from the deep-link URL', () => {
  it.each([
    ['L1 tokens in the fragment (Supabase implicit flow)', VALID_LINK],
    [
      'L2 tokens in the query string (defensive fallback, assumption A4)',
      'uni-events://reset-password?access_token=AT123&refresh_token=RT456&type=recovery',
    ],
  ])('%s -> valid', async (_label, url) => {
    const { result } = renderHook(() => useResetPasswordViewModel(url));
    await waitFor(() => expect(result.current.linkState).toBe('valid'));
  });

  it.each([
    ['L3 no URL at all', null],
    ['L4 URL without parameters', 'uni-events://reset-password'],
    [
      'L5 wrong type (signup confirmation link)',
      'uni-events://reset-password#access_token=AT123&refresh_token=RT456&type=signup',
    ],
    ['L6 missing refresh token', 'uni-events://reset-password#access_token=AT123&type=recovery'],
    [
      'L7 expired link (Supabase error redirect)',
      'uni-events://reset-password#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
    ],
    ['L8 PKCE code link (unsupported, assumption A4)', 'uni-events://reset-password?code=abc123'],
  ])('%s -> invalid', async (_label, url) => {
    const { result } = renderHook(() => useResetPasswordViewModel(url));
    await waitFor(() => expect(result.current.linkState).toBe('invalid'));
  });
});

// ── C3: field validation (EP/BVA), no Supabase calls on invalid input ──

describe('R19 C3: field validation with a valid link', () => {
  it.each([
    ['F1 both fields empty', '', '', MSG.EMPTY],
    ['F2 confirm empty', 'abcdef', '', MSG.EMPTY],
    ['F3 5 characters, matching (boundary below the minimum)', 'abcde', 'abcde', MSG.SHORT],
    ['F4 6 vs 7 characters (mismatch)', 'abcdef', 'abcdefg', MSG.MISMATCH],
    ['F5 5 vs 6 characters (length is checked before match)', 'abcde', 'abcdef', MSG.SHORT],
  ])('%s -> "%s"/"%s" rejected', async (_label, newPassword, confirm, message) => {
    const { result } = await readyHook();
    await fillAndSubmit(result, newPassword, confirm);
    expect(result.current.error).toBe(message);
    expect(mockSetSession).not.toHaveBeenCalled();
    expect(mockUpdateUser).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

// ── C4-C7: submit ──────────────────────────────────────────────────────

describe('R19 C4-C7: submit', () => {
  it('S1 6 characters, matching (boundary at the minimum): session from link, then update, then redirect', async () => {
    const { result } = await readyHook();
    await fillAndSubmit(result, 'abcdef', 'abcdef');

    expect(mockSetSession).toHaveBeenCalledWith({ access_token: 'AT123', refresh_token: 'RT456' });
    expect(mockUpdateUser).toHaveBeenCalledWith({ password: 'abcdef' });
    expect(mockSetSession.mock.invocationCallOrder[0]).toBeLessThan(
      mockUpdateUser.mock.invocationCallOrder[0]
    );
    expect(result.current.error).toBeNull();
    expect(mockReplace).toHaveBeenCalledWith('/(tabs)');
  });

  it('S2 setSession returns an error: session message, no update, no redirect', async () => {
    mockSetSession.mockResolvedValue({
      data: { session: null, user: null },
      error: { message: 'Invalid Refresh Token: Refresh Token Not Found' },
    });
    const { result } = await readyHook();
    await fillAndSubmit(result, 'abcdef', 'abcdef');

    expect(mockSetSession).toHaveBeenCalled();
    expect(result.current.error).toBe(MSG.SESSION);
    expect(mockUpdateUser).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('S3 setSession throws (network failure): session message, no update, no redirect', async () => {
    mockSetSession.mockRejectedValue(new Error('Network request failed'));
    const { result } = await readyHook();
    await fillAndSubmit(result, 'abcdef', 'abcdef');

    expect(mockSetSession).toHaveBeenCalled();
    expect(result.current.error).toBe(MSG.SESSION);
    expect(mockUpdateUser).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('S4 updateUser returns an error: its message is shown, no redirect', async () => {
    mockUpdateUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'New password should be different from the old password.' },
    });
    const { result } = await readyHook();
    await fillAndSubmit(result, 'abcdef', 'abcdef');

    expect(mockUpdateUser).toHaveBeenCalledWith({ password: 'abcdef' });
    expect(result.current.error).toBe('New password should be different from the old password.');
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
