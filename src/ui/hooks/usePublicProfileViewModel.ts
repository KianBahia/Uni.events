// Public Profile view model — mirrors PublicProfileViewModel.kt
// Drives the 4-state friend button (none / pending_sent / pending_received / friends),
// mutual friend count, and the friends-only upcoming events section.
import { useCallback, useEffect, useState } from 'react';
import { User } from '../../model/user/User';
import { Event } from '../../model/event/Event';
import { FriendshipStatus } from '../../model/user/userRepository';
import { userRepository } from '../../model/db/repositoryFactory';

type State =
  | { status: 'loading' }
  | { status: 'success'; user: User }
  | { status: 'error'; message: string };

export function usePublicProfileViewModel(userId: string) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [isSelf, setIsSelf] = useState(false);
  const [friendshipStatus, setFriendshipStatus] = useState<FriendshipStatus>('none');
  const [mutualFriendsCount, setMutualFriendsCount] = useState(0);
  const [upcomingEvents, setUpcomingEvents] = useState<Event[]>([]);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const [user, currentUser] = await Promise.all([
        userRepository.getUser(userId),
        userRepository.getCurrentUser(),
      ]);
      if (!user) { setState({ status: 'error', message: 'User not found' }); return; }

      const self = currentUser?.id === userId;
      setIsSelf(self);

      if (self) {
        setUpcomingEvents(await userRepository.getUpcomingEnrolledEvents(userId));
      } else if (currentUser) {
        const [status, mutuals] = await Promise.all([
          userRepository.getFriendshipStatus(userId),
          userRepository.getMutualFriendsCount(userId),
        ]);
        setFriendshipStatus(status);
        setMutualFriendsCount(mutuals);
        setUpcomingEvents(status === 'friends' ? await userRepository.getUpcomingEnrolledEvents(userId) : []);
      }

      setState({ status: 'success', user });
    } catch {
      setState({ status: 'error', message: 'Failed to load profile' });
    }
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  const sendRequest = useCallback(async () => {
    setFriendshipStatus('pending_sent');
    const result = await userRepository.sendFriendRequest(userId);
    if (!result.success) setFriendshipStatus('none');
    else load(); // the other user may have already requested us, auto-accepting
  }, [userId, load]);

  const acceptRequest = useCallback(async () => {
    const result = await userRepository.acceptFriendRequest(userId);
    if (result.success) load();
  }, [userId, load]);

  const declineRequest = useCallback(async () => {
    const result = await userRepository.declineFriendRequest(userId);
    if (result.success) setFriendshipStatus('none');
  }, [userId]);

  const removeFriend = useCallback(async () => {
    const result = await userRepository.removeFriend(userId);
    if (result.success) {
      setFriendshipStatus('none');
      setUpcomingEvents([]);
    }
    return result;
  }, [userId]);

  return {
    state,
    isSelf,
    friendshipStatus,
    mutualFriendsCount,
    upcomingEvents,
    sendRequest,
    acceptRequest,
    declineRequest,
    removeFriend,
  };
}
