import { useCallback, useEffect, useState } from 'react';
import { User } from '../../model/user/User';
import { userRepository } from '../../model/db/repositoryFactory';

type State =
  | { status: 'loading' }
  | { status: 'success'; user: User }
  | { status: 'error'; message: string };

export function usePublicProfileViewModel(userId: string) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [isFollowing, setIsFollowing] = useState(false);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const [user, currentUser] = await Promise.all([
        userRepository.getUser(userId),
        userRepository.getCurrentUser(),
      ])
      if (!user) { setState({ status: 'error', message: 'User not found' }); return; }
      if (currentUser) {
        const followingIds = await userRepository.getFollowingUserIds(currentUser.id)
        setIsFollowing(followingIds.includes(userId))
      }
      setState({ status: 'success', user });
    } catch {
      setState({ status: 'error', message: 'Failed to load profile' });
    }
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  const toggleFollow = useCallback(async () => {
    if (isFollowing) {
      setIsFollowing(false)
      const result = await userRepository.unfollowUser(userId)
      if (!result.success) setIsFollowing(true)
    } else {
      setIsFollowing(true)
      const result = await userRepository.followUser(userId)
      if (!result.success) setIsFollowing(false)
    }
  }, [userId, isFollowing]);

  return { state, isFollowing, toggleFollow };
}
