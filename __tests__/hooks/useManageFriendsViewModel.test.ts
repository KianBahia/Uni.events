// Mirrors ManageFriendsViewModelTest.kt
import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useManageFriendsViewModel } from '../../src/ui/hooks/useManageFriendsViewModel';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

describe('useManageFriendsViewModel', () => {

  beforeEach(() => {
    userRepositoryLocal.simulateLogin('user101');
  });

  afterEach(async () => {
    // Best-effort cleanup so friend state doesn't leak between tests
    await userRepositoryLocal.removeFriend('user202').catch(() => {});
    await userRepositoryLocal.removeFriend('user303').catch(() => {});
    await userRepositoryLocal.declineFriendRequest('user202').catch(() => {});
    await userRepositoryLocal.declineFriendRequest('user303').catch(() => {});
    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.declineFriendRequest('user101').catch(() => {});
    userRepositoryLocal.simulateLogin('user303');
    await userRepositoryLocal.declineFriendRequest('user101').catch(() => {});
    userRepositoryLocal.simulateLogin('user101');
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

  it('enters error state when not logged in', async () => {
    userRepositoryLocal.simulateLogin(null);
    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).not.toBe('loading'));
    expect(result.current.state.status).toBe('error');
  });

  // ── Search ─────────────────────────────────────────────────────────

  it('starts with no search results when query is empty', async () => {
    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    expect(result.current.searchResults).toHaveLength(0);
  });

  it('search returns matching users, excluding the current user', async () => {
    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    act(() => { result.current.setQuery('bella'); });
    await waitFor(() => expect(result.current.searchResults.length).toBeGreaterThan(0));

    const ids = result.current.searchResults.map((r) => r.user.id);
    expect(ids).toContain('user202');
    expect(ids).not.toContain('user101');
  });

  it('search is case-insensitive', async () => {
    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    act(() => { result.current.setQuery('BELLA'); });
    await waitFor(() => expect(result.current.searchResults.length).toBeGreaterThan(0));
    expect(result.current.searchResults.some((r) => r.user.id === 'user202')).toBe(true);
  });

  // ── sendRequest ──────────────────────────────────────────────────

  it('sendRequest marks the target as pending_sent in search results', async () => {
    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    act(() => { result.current.setQuery('bella'); });
    await waitFor(() => expect(result.current.searchResults.length).toBeGreaterThan(0));

    await act(async () => { await result.current.sendRequest('user202'); });

    const row = result.current.searchResults.find((r) => r.user.id === 'user202');
    expect(row?.status).toBe('pending_sent');
  });

  // ── Incoming requests ────────────────────────────────────────────

  it('lists a pending incoming request from another user', async () => {
    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.sendFriendRequest('user101');
    userRepositoryLocal.simulateLogin('user101');

    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    expect(result.current.incomingRequests.map((u) => u.id)).toContain('user202');
  });

  it('accepting an incoming request adds the requester to friends', async () => {
    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.sendFriendRequest('user101');
    userRepositoryLocal.simulateLogin('user101');

    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    await act(async () => { await result.current.acceptRequest('user202'); });

    expect(result.current.incomingRequests.map((u) => u.id)).not.toContain('user202');
    expect(result.current.friends.map((u) => u.id)).toContain('user202');
  });

  it('declining an incoming request removes it silently, without adding a friend', async () => {
    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.sendFriendRequest('user101');
    userRepositoryLocal.simulateLogin('user101');

    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    await act(async () => { await result.current.declineRequest('user202'); });

    expect(result.current.incomingRequests.map((u) => u.id)).not.toContain('user202');
    expect(result.current.friends.map((u) => u.id)).not.toContain('user202');
  });

  // ── removeFriend ─────────────────────────────────────────────────

  // Friends list (Manage Friends, user-visible): shown alphabetically by name, whatever the order
  // the friendships were made in. Two or more friends, so the ordering is actually exercised.
  it('friends list: two friends made in reverse order are shown alphabetically', async () => {
    for (const friend of ['user303', 'user202']) { // Charlie first, then Bella
      userRepositoryLocal.simulateLogin('user101');
      await userRepositoryLocal.sendFriendRequest(friend);
      userRepositoryLocal.simulateLogin(friend);
      await userRepositoryLocal.acceptFriendRequest('user101');
    }
    userRepositoryLocal.simulateLogin('user101');

    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    expect(result.current.friends.map((u) => u.display_name)).toEqual(['Bella', 'Charlie']);
  });

  it('removeFriend removes an existing friend from the list', async () => {
    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.sendFriendRequest('user101');
    userRepositoryLocal.simulateLogin('user101');
    await userRepositoryLocal.acceptFriendRequest('user202');

    const { result } = renderHook(() => useManageFriendsViewModel());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    expect(result.current.friends.map((u) => u.id)).toContain('user202');

    await act(async () => { await result.current.removeFriend('user202'); });
    expect(result.current.friends.map((u) => u.id)).not.toContain('user202');
  });
});
