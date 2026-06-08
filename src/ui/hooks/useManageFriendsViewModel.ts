// Mirrors ManageFriendsViewModel.kt
import { useCallback, useEffect, useMemo, useState } from 'react';
import { User, sortUsers } from '../../model/user/User';
import { userRepository } from '../../model/db/repositoryFactory';

type State = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

export function useManageFriendsViewModel() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const current = await userRepository.getCurrentUser();
      if (!current) { setState({ status: 'error', message: 'Not logged in' }); return; }
      const [users, following] = await Promise.all([
        userRepository.getAllUsers(),
        userRepository.getFollowingUserIds(current.id),
      ]);
      setCurrentUser(current);
      setAllUsers(users.filter((u) => u.id !== current.id));
      setFollowingIds(following);
      setState({ status: 'ready' });
    } catch {
      setState({ status: 'error', message: 'Failed to load users' });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function toggleFollow(targetId: string) {
    if (!currentUser) return;
    if (followingIds.includes(targetId)) {
      await userRepository.unfollowUser(targetId);
      setFollowingIds(prev => prev.filter(id => id !== targetId));
    } else {
      await userRepository.followUser(targetId);
      setFollowingIds(prev => [...prev, targetId]);
    }
  }

  const sorted = useMemo(
    () => sortUsers(followingIds, allUsers),
    [followingIds, allUsers]
  );

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return q ? sorted.filter((u) => u.display_name.toLowerCase().includes(q)) : sorted;
  }, [sorted, query]);

  return { state, users: filtered, query, setQuery, followingUserIds: followingIds, toggleFollow, reload: load };
}
