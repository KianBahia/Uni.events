// Mirrors ManageFriendsViewModel.kt
import { useCallback, useEffect, useMemo, useState } from 'react';
import { User, sortUsers } from '../../model/user/User';
import { userRepositoryLocal } from '../../model/user/userRepositoryLocal';
import { useUserStore } from '../../model/store/userStore';

type State = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

export function useManageFriendsViewModel() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [query, setQuery] = useState('');
  const { followingUserIds } = useUserStore();

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const [current, users] = await Promise.all([
        userRepositoryLocal.getCurrentUser(),
        userRepositoryLocal.getAllUsers(),
      ]);
      if (!current) { setState({ status: 'error', message: 'Not logged in' }); return; }
      setCurrentUser(current);
      setAllUsers(users.filter((u) => u.id !== current.id));
      setState({ status: 'ready' });
    } catch {
      setState({ status: 'error', message: 'Failed to load users' });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Build a synthetic currentUser with up-to-date following list from the store
  const effectiveCurrentUser = useMemo(
    () => (currentUser ? { ...currentUser, following: followingUserIds } : null),
    [currentUser, followingUserIds]
  );

  const sorted = useMemo(
    () => (effectiveCurrentUser ? sortUsers(effectiveCurrentUser, allUsers) : allUsers),
    [effectiveCurrentUser, allUsers]
  );

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return q ? sorted.filter((u) => u.name.toLowerCase().includes(q)) : sorted;
  }, [sorted, query]);

  return { state, users: filtered, query, setQuery, followingUserIds, reload: load };
}
