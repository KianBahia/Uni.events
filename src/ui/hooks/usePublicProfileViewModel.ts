// Mirrors PublicProfileViewModel.kt
import { useCallback, useEffect, useState } from 'react';
import { User } from '../../model/user/User';
import { userRepositoryLocal } from '../../model/user/userRepositoryLocal';
import { useUserStore } from '../../model/store/userStore';

type State =
  | { status: 'loading' }
  | { status: 'success'; user: User }
  | { status: 'error'; message: string };

export function usePublicProfileViewModel(userId: string) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const { followingUserIds, followUser, unfollowUser } = useUserStore();
  const isFollowing = followingUserIds.includes(userId);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const user = await userRepositoryLocal.getUser(userId);
      if (!user) { setState({ status: 'error', message: 'User not found' }); return; }
      setState({ status: 'success', user });
    } catch {
      setState({ status: 'error', message: 'Failed to load profile' });
    }
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  const toggleFollow = useCallback(async () => {
    if (isFollowing) {
      unfollowUser(userId); // optimistic
      const result = await userRepositoryLocal.unfollowUser(userId);
      if (!result.success) followUser(userId); // revert
    } else {
      followUser(userId); // optimistic
      const result = await userRepositoryLocal.followUser(userId);
      if (!result.success) unfollowUser(userId); // revert
    }
  }, [userId, isFollowing, followUser, unfollowUser]);

  return { state, isFollowing, toggleFollow };
}
