/**
 * R19 C8: both password-reset email requests must send the user back to the app's reset screen.
 * TDD red phase. Spec: docs/testing/requirements.md (R19).
 *   R1 sign-in screen "Forgot Password?"           -> useSignInViewModel.forgotPassword
 *   R2 Edit Profile -> Password "Forgot …?" link   -> useChangePasswordViewModel.forgotPassword
 */
import { act, renderHook } from '@testing-library/react-native';
import { useSignInViewModel } from '../../src/ui/hooks/useSignInViewModel';
import { useChangePasswordViewModel } from '../../src/ui/hooks/useChangePasswordViewModel';
import { supabase } from '../../src/model/db/supabaseClient';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

const mockResetPassword = supabase.auth.resetPasswordForEmail as unknown as jest.Mock;
const REDIRECT = { redirectTo: 'uni-events://reset-password' };

beforeEach(() => {
  mockResetPassword.mockClear();
});

describe('R19 C8: resetPasswordForEmail passes redirectTo', () => {
  it('R1 sign-in: trimmed, lower-cased email with the reset-password redirect', async () => {
    const { result } = renderHook(() => useSignInViewModel());
    act(() => result.current.setEmail(' Alex@EPFL.ch '));
    await act(async () => {
      await result.current.forgotPassword();
    });
    expect(mockResetPassword).toHaveBeenCalledWith('alex@epfl.ch', REDIRECT);
  });

  it('R2 change password: current user email with the reset-password redirect', async () => {
    userRepositoryLocal.simulateLogin('user101'); // alex@epfl.ch
    const { result } = renderHook(() => useChangePasswordViewModel());
    await act(async () => {
      await result.current.forgotPassword();
    });
    expect(mockResetPassword).toHaveBeenCalledWith('alex@epfl.ch', REDIRECT);
  });
});
