// Mirrors ManageFriendsViewModelTest.kt
import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useManageFriendsViewModel } from '../../src/ui/hooks/useManageFriendsViewModel';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

describe('useManageFriendsViewModel', () => {

  beforeEach(() => {
    userRepositoryLocal.simulateLogin('user101');
  });

  afterEach(async () => {
    // Unfollow any test follows to avoid state leak between tests
    await userRepositoryLocal.unfollowUser('user202').catch(() => {});
    await userRepositoryLocal.unfollowUser('user303').catch(() => {});
  });

  // ── Loading / success ─────────────────────────────────────────────

  it('starts in loading state', () => {
    const { result } = renderHook(() => useManageFriendsViewModel());
    expect(result.current.state.status).toBe('loading');
  });

  it('transitions to ready state after load', async () => {
    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
  });

  it('returns all users except the current user', async () => {
    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    const ids = result.current.users.map((u) => u.id);
    expect(ids).not.toContain('user101'); // current user filtered out
    expect(ids.length).toBeGreaterThan(0);
  });

  it('enters error state when not logged in', async () => {
    userRepositoryLocal.simulateLogin('nonexistent-user');
    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).not.toBe('loading'));
    expect(result.current.state.status).toBe('error');
  });

  // ── Search / filter ───────────────────────────────────────────────

  it('filters users by display_name when query is set', async () => {
    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    const allCount = result.current.users.length;

    act(() => {
      result.current.setQuery('nonexistentXYZ');
    });

    expect(result.current.users.length).toBe(0);
  });

  it('restores full list when query is cleared', async () => {
    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    const fullCount = result.current.users.length;

    act(() => { result.current.setQuery('nonexistentXYZ'); });
    expect(result.current.users.length).toBe(0);

    act(() => { result.current.setQuery(''); });
    expect(result.current.users.length).toBe(fullCount);
  });

  it('query is case-insensitive', async () => {
    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    // Get first user's display name
    const firstName = result.current.users[0]?.display_name;
    if (!firstName) return;

    act(() => { result.current.setQuery(firstName.toUpperCase()); });
    expect(result.current.users.some((u) => u.display_name === firstName)).toBe(true);
  });

  // ── toggleFollow ──────────────────────────────────────────────────

  it('toggleFollow adds a user to followingUserIds', async () => {
    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    const targetId = result.current.users[0]?.id;
    if (!targetId) return;

    await act(async () => {
      await result.current.toggleFollow(targetId);
    });
    expect(result.current.followingUserIds).toContain(targetId);

    // cleanup
    await act(async () => { await result.current.toggleFollow(targetId); });
  });

  it('toggleFollow removes a user from followingUserIds when already following', async () => {
    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    const targetId = result.current.users[0]?.id;
    if (!targetId) return;

    await act(async () => { await result.current.toggleFollow(targetId); });
    expect(result.current.followingUserIds).toContain(targetId);

    await act(async () => { await result.current.toggleFollow(targetId); });
    expect(result.current.followingUserIds).not.toContain(targetId);
  });

  it('followed users appear before unfollowed in the sorted list', async () => {
    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    const targetId = result.current.users[result.current.users.length - 1]?.id; // last user
    if (!targetId) return;

    await act(async () => { await result.current.toggleFollow(targetId); });

    // After following, user should appear first
    expect(result.current.users[0].id).toBe(targetId);

    await act(async () => { await result.current.toggleFollow(targetId); });
  });
});
