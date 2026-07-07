// Mirrors ProfileScreenTest.kt — tests the Profile tab's view model logic
// Uses local repos (EXPO_PUBLIC_USE_LOCAL_DATA defaults to true in test env)
import { renderHook, waitFor } from '@testing-library/react-native';
import { useProfileViewModel, clearCachedProfile } from '../../src/ui/hooks/useProfileViewModel';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';
import { eventRepositoryLocal } from '../../src/model/event/eventRepositoryLocal';

describe('useProfileViewModel', () => {

  beforeEach(() => {
    // The hook caches the last successful load across mounts (to avoid a UI flash
    // on refocus) — clear it so each test starts from a real loading state instead
    // of a previous test's cached result.
    clearCachedProfile();
    userRepositoryLocal.simulateLogin('user101');
  });

  afterEach(async () => {
    userRepositoryLocal.simulateLogin('user101');
    await userRepositoryLocal.removeFriend('user202').catch(() => {});
    await userRepositoryLocal.declineFriendRequest('user202').catch(() => {});
    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.declineFriendRequest('user101').catch(() => {});
    userRepositoryLocal.simulateLogin('user101');
  });

  it('starts in loading state', () => {
    const { result } = renderHook(() => useProfileViewModel());
    expect(result.current.isLoading).toBe(true);
  });

  it('resolves to a user role after loading', async () => {
    const { result } = renderHook(() => useProfileViewModel());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.userRole).not.toBeNull();
  });

  it('isAdmin is false for a regular student', async () => {
    const { result } = renderHook(() => useProfileViewModel());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAdmin).toBe(false);
  });

  it('isAdmin is true for an association_admin', async () => {
    userRepositoryLocal.simulateLogin('assocAdmin1');
    const { result } = renderHook(() => useProfileViewModel());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAdmin).toBe(true);
  });

  it('userRole is null when no user is logged in', async () => {
    userRepositoryLocal.simulateLogin('nonexistent-user-id');
    const { result } = renderHook(() => useProfileViewModel());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.userRole).toBeNull();
    expect(result.current.isAdmin).toBe(false);
  });

  it('friendCount is 0 and friends is empty with no friends', async () => {
    const { result } = renderHook(() => useProfileViewModel());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.friendCount).toBe(0);
    expect(result.current.friends).toEqual([]);
  });

  it('friendCount and friends reflect an accepted friendship', async () => {
    await userRepositoryLocal.sendFriendRequest('user202');
    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.acceptFriendRequest('user101');
    userRepositoryLocal.simulateLogin('user101');

    const { result } = renderHook(() => useProfileViewModel());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.friendCount).toBe(1);
    expect(result.current.friends.map((f) => f.id)).toContain('user202');
  });

  it('clubCount is 0 with no subscriptions', async () => {
    const { result } = renderHook(() => useProfileViewModel());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.clubCount).toBe(0);
  });

  it('clubCount reflects pre-seeded association subscriptions', async () => {
    userRepositoryLocal.simulateLogin('user202'); // pre-seeded with 3 subscriptions
    const { result } = renderHook(() => useProfileViewModel());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.clubCount).toBe(3);
  });

  it('eventsAttendedCount only counts enrolled events that have already started', async () => {
    const pastDate = new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString();
    const futureDate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();
    const baseEvent = {
      university_id: 'uni-epfl',
      association_id: 'asso-cs',
      description: 'test',
      image_url: null,
      category: 'TECH',
      tags: [] as string[],
      end_date: null,
      location_name: null,
      location_lat: null,
      location_lng: null,
      price_type: 'free' as const,
      price_amount: null,
      price_currency: null,
      created_at: new Date().toISOString(),
    };
    await eventRepositoryLocal.createEvent({ ...baseEvent, id: 'past-event-test', title: 'Past Test Event', start_date: pastDate });
    await eventRepositoryLocal.createEvent({ ...baseEvent, id: 'future-event-test', title: 'Future Test Event', start_date: futureDate });
    await userRepositoryLocal.subscribeToEvent('past-event-test');
    await userRepositoryLocal.subscribeToEvent('future-event-test');

    const { result } = renderHook(() => useProfileViewModel());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.eventsAttendedCount).toBe(1);

    await userRepositoryLocal.unsubscribeFromEvent('past-event-test');
    await userRepositoryLocal.unsubscribeFromEvent('future-event-test');
    await eventRepositoryLocal.deleteEvent('past-event-test');
    await eventRepositoryLocal.deleteEvent('future-event-test');
  });
});
