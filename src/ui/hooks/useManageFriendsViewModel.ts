// Mirrors ManageFriendsViewModel.kt
// Drives the Friends screen: current friends grid, live search rows, and an
// incoming-requests banner. Friendship state is optimistic and reconciled on failure.
import { useCallback, useEffect, useState } from 'react';
import { User } from '../../model/user/User';
import { FriendshipStatus } from '../../model/user/userRepository';
import { userRepository } from '../../model/db/repositoryFactory';

type State = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

export interface FriendSearchResult {
  user: User;
  status: FriendshipStatus;
}

function byName(a: User, b: User) {
  return a.display_name.localeCompare(b.display_name);
}

export function useManageFriendsViewModel() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [friends, setFriends] = useState<User[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<User[]>([]);
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<FriendSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const current = await userRepository.getCurrentUser();
      if (!current) { setState({ status: 'error', message: 'Not logged in' }); return; }
      const [friendList, incoming] = await Promise.all([
        userRepository.getFriends(current.id),
        userRepository.getPendingIncomingRequests(),
      ]);
      setCurrentUser(current);
      setFriends([...friendList].sort(byName));
      setIncomingRequests(incoming);
      setState({ status: 'ready' });
    } catch {
      setState({ status: 'error', message: 'Failed to load friends' });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Live search — re-runs whenever the query changes.
  useEffect(() => {
    const q = query.trim();
    if (!q) { setSearchResults([]); setSearching(false); return; }

    let cancelled = false;
    setSearching(true);
    (async () => {
      const results = await userRepository.searchUsers(q);
      const withStatus = await Promise.all(
        results.map(async (user) => ({ user, status: await userRepository.getFriendshipStatus(user.id) }))
      );
      if (!cancelled) {
        setSearchResults(withStatus);
        setSearching(false);
      }
    })();
    return () => { cancelled = true; };
  }, [query]);

  function patchSearchStatus(userId: string, status: FriendshipStatus) {
    setSearchResults((prev) => prev.map((r) => (r.user.id === userId ? { ...r, status } : r)));
  }

  async function sendRequest(targetId: string) {
    patchSearchStatus(targetId, 'pending_sent');
    const result = await userRepository.sendFriendRequest(targetId);
    if (!result.success) {
      patchSearchStatus(targetId, 'none');
      return;
    }
    // The other user may have already requested us, in which case this call
    // auto-accepted — refresh friends/incoming to reflect that possibility.
    load();
  }

  async function acceptRequest(requesterId: string) {
    const requester = incomingRequests.find((u) => u.id === requesterId);
    const result = await userRepository.acceptFriendRequest(requesterId);
    if (!result.success) return;
    setIncomingRequests((prev) => prev.filter((u) => u.id !== requesterId));
    if (requester) setFriends((prev) => [...prev, requester].sort(byName));
    patchSearchStatus(requesterId, 'friends');
  }

  async function declineRequest(requesterId: string) {
    const result = await userRepository.declineFriendRequest(requesterId);
    if (!result.success) return;
    setIncomingRequests((prev) => prev.filter((u) => u.id !== requesterId));
    patchSearchStatus(requesterId, 'none');
  }

  async function removeFriend(targetId: string) {
    const result = await userRepository.removeFriend(targetId);
    if (result.success) {
      setFriends((prev) => prev.filter((u) => u.id !== targetId));
      patchSearchStatus(targetId, 'none');
    }
    return result;
  }

  return {
    state,
    currentUser,
    friends,
    friendCount: friends.length,
    incomingRequests,
    query,
    setQuery,
    searchResults,
    searching,
    sendRequest,
    acceptRequest,
    declineRequest,
    removeFriend,
    reload: load,
  };
}
