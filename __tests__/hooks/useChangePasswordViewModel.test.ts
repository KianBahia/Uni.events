import { renderHook, act } from '@testing-library/react-native';
import { useChangePasswordViewModel } from '../../src/ui/hooks/useChangePasswordViewModel';
import { supabase } from '../../src/model/db/supabaseClient';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

const mockSignIn = supabase.auth.signInWithPassword as unknown as jest.Mock;
const mockUpdateUser = supabase.auth.updateUser as unknown as jest.Mock;
const mockResetPassword = supabase.auth.resetPasswordForEmail as unknown as jest.Mock;

beforeEach(() => {
  userRepositoryLocal.simulateLogin('user101'); // alex@epfl.ch
  mockSignIn.mockClear();
  mockUpdateUser.mockClear();
  mockResetPassword.mockClear();
});

describe('useChangePasswordViewModel', () => {

  // ── Validation ────────────────────────────────────────────────────

  it('isFormValid is false when fields are empty', () => {
    const { result } = renderHook(() => useChangePasswordViewModel());
    expect(result.current.isFormValid).toBe(false);
  });

  it('isFormValid is false when new and confirm do not match', () => {
    const { result } = renderHook(() => useChangePasswordViewModel());
    act(() => {
      result.current.setOldPassword('oldpass');
      result.current.setNewPassword('newpass123');
      result.current.setConfirmPassword('mismatch');
    });
    expect(result.current.isFormValid).toBe(false);
  });

  it('isFormValid is true when all fields are valid', () => {
    const { result } = renderHook(() => useChangePasswordViewModel());
    act(() => {
      result.current.setOldPassword('oldpass');
      result.current.setNewPassword('newpass123');
      result.current.setConfirmPassword('newpass123');
    });
    expect(result.current.isFormValid).toBe(true);
  });

  // ── Submit flow ───────────────────────────────────────────────────

  it('shows an error and stops when the old password is incorrect', async () => {
    mockSignIn.mockResolvedValueOnce({ data: null, error: { message: 'Invalid login credentials' } });

    const { result } = renderHook(() => useChangePasswordViewModel());
    act(() => {
      result.current.setOldPassword('wrongpass');
      result.current.setNewPassword('newpass123');
      result.current.setConfirmPassword('newpass123');
    });

    const onSuccess = jest.fn();
    await act(async () => { await result.current.submit(onSuccess); });

    expect(result.current.error).toBe('Old password is incorrect.');
    expect(onSuccess).not.toHaveBeenCalled();
    expect(mockUpdateUser).not.toHaveBeenCalled();
  });

  it('re-authenticates with the current user\'s email, then updates the password on success', async () => {
    mockSignIn.mockResolvedValueOnce({ data: {}, error: null });
    mockUpdateUser.mockResolvedValueOnce({ data: {}, error: null });

    const { result } = renderHook(() => useChangePasswordViewModel());
    act(() => {
      result.current.setOldPassword('correctpass');
      result.current.setNewPassword('newpass123');
      result.current.setConfirmPassword('newpass123');
    });

    const onSuccess = jest.fn();
    await act(async () => { await result.current.submit(onSuccess); });

    expect(mockSignIn).toHaveBeenCalledWith({ email: 'alex@epfl.ch', password: 'correctpass' });
    expect(mockUpdateUser).toHaveBeenCalledWith({ password: 'newpass123' });
    expect(onSuccess).toHaveBeenCalled();
    expect(result.current.error).toBeNull();
  });

  it('surfaces an error returned by updateUser', async () => {
    mockSignIn.mockResolvedValueOnce({ data: {}, error: null });
    mockUpdateUser.mockResolvedValueOnce({ data: null, error: { message: 'Password should be at least 6 characters' } });

    const { result } = renderHook(() => useChangePasswordViewModel());
    act(() => {
      result.current.setOldPassword('correctpass');
      result.current.setNewPassword('123456');
      result.current.setConfirmPassword('123456');
    });

    const onSuccess = jest.fn();
    await act(async () => { await result.current.submit(onSuccess); });

    expect(result.current.error).toBe('New password must be at least 6 characters.');
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('rejects a new password shorter than 6 characters without calling supabase', async () => {
    const { result } = renderHook(() => useChangePasswordViewModel());
    act(() => {
      result.current.setOldPassword('correctpass');
      result.current.setNewPassword('123');
      result.current.setConfirmPassword('123');
    });

    const onSuccess = jest.fn();
    await act(async () => { await result.current.submit(onSuccess); });

    expect(result.current.error).toBe('New password must be at least 6 characters.');
    expect(mockSignIn).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  // ── R11: minimum password length boundary (MIN_PASSWORD_LENGTH = 6) ──

  describe('R11 new-password length boundary', () => {
    it('5 characters (one below the minimum) is rejected without calling supabase', async () => {
      const { result } = renderHook(() => useChangePasswordViewModel());
      act(() => {
        result.current.setOldPassword('correctpass');
        result.current.setNewPassword('12345');
        result.current.setConfirmPassword('12345');
      });
      await act(async () => { await result.current.submit(jest.fn()); });
      expect(result.current.error).toBe('New password must be at least 6 characters.');
      expect(mockSignIn).not.toHaveBeenCalled();
    });

    it('exactly 6 characters (the minimum) is accepted and the change proceeds', async () => {
      mockSignIn.mockResolvedValueOnce({ data: {}, error: null });
      mockUpdateUser.mockResolvedValueOnce({ data: {}, error: null });
      const { result } = renderHook(() => useChangePasswordViewModel());
      act(() => {
        result.current.setOldPassword('correctpass');
        result.current.setNewPassword('123456');
        result.current.setConfirmPassword('123456');
      });
      const onSuccess = jest.fn();
      await act(async () => { await result.current.submit(onSuccess); });
      expect(result.current.error).toBeNull();
      expect(mockUpdateUser).toHaveBeenCalledWith({ password: '123456' });
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  // ── Forgot password (reset via email) ─────────────────────────────

  it('sends a reset email to the current user and shows a confirmation', async () => {
    mockResetPassword.mockResolvedValueOnce({ data: {}, error: null });

    const { result } = renderHook(() => useChangePasswordViewModel());
    await act(async () => { await result.current.forgotPassword(); });

    // R19 C8: the reset email must link back to the app's reset-password screen
    expect(mockResetPassword).toHaveBeenCalledWith('alex@epfl.ch', {
      redirectTo: 'uni-events://reset-password',
    });
    expect(result.current.info).toMatch(/alex@epfl\.ch/);
    expect(result.current.error).toBeNull();
  });

  it('surfaces an error when the reset email fails to send', async () => {
    mockResetPassword.mockResolvedValueOnce({ data: null, error: { message: 'rate limit exceeded' } });

    const { result } = renderHook(() => useChangePasswordViewModel());
    await act(async () => { await result.current.forgotPassword(); });

    expect(result.current.error).toBe('Too many attempts. Wait a moment and try again.');
    expect(result.current.info).toBeNull();
  });
});
