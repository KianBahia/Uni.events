// Mirrors SettingsScreenTest.kt — tests the settings view model logic
// Uses local repos (EXPO_PUBLIC_USE_LOCAL_DATA defaults to true in test env)
import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useSettingsViewModel } from '../../src/ui/hooks/useSettingsViewModel';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

describe('useSettingsViewModel', () => {

  it('starts in loading state', () => {
    const { result } = renderHook(() => useSettingsViewModel());
    expect(result.current.isLoading).toBe(true);
  });

  it('resolves to a user role after loading', async () => {
    userRepositoryLocal.simulateLogin('user101');
    const { result } = renderHook(() => useSettingsViewModel());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.userRole).not.toBeNull();
  });

  it('isAdmin is false for a regular student', async () => {
    // user101 is a student in local seed data
    userRepositoryLocal.simulateLogin('user101');
    const { result } = renderHook(() => useSettingsViewModel());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAdmin).toBe(false);
  });

  it('isAdmin is true for an association_admin', async () => {
    // assocAdmin1 is association_admin in local seed data
    userRepositoryLocal.simulateLogin('assocAdmin1');
    const { result } = renderHook(() => useSettingsViewModel());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAdmin).toBe(true);
  });

  it('userRole is null when no user is logged in', async () => {
    userRepositoryLocal.simulateLogin('nonexistent-user-id');
    const { result } = renderHook(() => useSettingsViewModel());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.userRole).toBeNull();
    expect(result.current.isAdmin).toBe(false);
  });
});
