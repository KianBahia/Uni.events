/**
 * Friend features of the local user repository (src/model/user/userRepositoryLocal.ts:198-304),
 * the in-memory implementation the R2 state-transition table and the flow tests run against.
 * Each describe names the behaviour it checks:
 *   - R2 friend-request lifecycle: accepting or declining is rejected once the request is no
 *     longer pending; friendship status for yourself or when signed out;
 *   - the friends list, the incoming-requests list and friend search (Manage Friends screen):
 *     only your own entries, alphabetical, search by name, case-insensitive, never yourself;
 *   - the public profile's mutual-friends count.
 * Every test gets a fresh repository (the module is a singleton with no reset API), as in
 * friendRequestStateMachine.test.ts. Added for mutation testing (docs/testing/mutation-analysis.md).
 */
import type { userRepositoryLocal as RepoType } from '../../src/model/user/userRepositoryLocal';

type Repo = typeof RepoType;
let repo: Repo;

beforeEach(() => {
  jest.resetModules();
  repo = require('../../src/model/user/userRepositoryLocal').userRepositoryLocal;
});

// Seeded users: user101 Alex, user202 Bella, user303 Charlie (all students).
async function befriend(a: string, b: string) {
  repo.simulateLogin(a);
  await repo.sendFriendRequest(b);
  repo.simulateLogin(b);
  const accepted = await repo.acceptFriendRequest(a);
  if (!accepted.success) throw new Error(`setup: ${b} could not accept ${a}`);
}
const names = (users: { display_name: string }[]) => users.map((u) => u.display_name);

describe('R2 friend-request lifecycle: no accept or decline once the request is no longer pending', () => {
  it('the addressee accepting again after accepting is rejected, and the friendship stays', async () => {
    await befriend('user101', 'user202'); // user202 accepted user101's request
    repo.simulateLogin('user202');
    const again = await repo.acceptFriendRequest('user101');
    expect(again.success).toBe(false);
    expect(await repo.getFriendshipStatus('user101')).toBe('friends');
  });

  it('the addressee declining after accepting is rejected, and the friendship stays', async () => {
    await befriend('user101', 'user202');
    repo.simulateLogin('user202');
    const declined = await repo.declineFriendRequest('user101');
    expect(declined.success).toBe(false);
    expect(await repo.getFriendshipStatus('user101')).toBe('friends');
  });
});

describe('R2 friendship status for yourself or when signed out', () => {
  it('is "none" for yourself, even with friends', async () => {
    await befriend('user101', 'user202');
    repo.simulateLogin('user202');
    expect(await repo.getFriendshipStatus('user202')).toBe('none');
  });

  it('is "none" when signed out, even for a user who has friends', async () => {
    await befriend('user101', 'user202');
    repo.simulateLogin(null);
    expect(await repo.getFriendshipStatus('user101')).toBe('none');
  });
});

describe('friends list (Manage Friends): only your own friends, alphabetical, no ghost entries', () => {
  it('lists only your friends, by name, even when added in reverse order', async () => {
    await befriend('user101', 'user303'); // Charlie first
    await befriend('user101', 'user202'); // then Bella
    expect(names(await repo.getFriends('user101'))).toEqual(['Bella', 'Charlie']);
  });

  it('a friendship between two other users is not in your list', async () => {
    await befriend('user202', 'user303');
    expect(await repo.getFriends('user101')).toStrictEqual([]);
    expect(names(await repo.getFriends('user202'))).toEqual(['Charlie']);
  });

  it('a friend whose account was deleted is not listed (no empty entry)', async () => {
    await befriend('user101', 'user202');
    await repo.deleteUser('user202');
    // toHaveLength, not toEqual([]): toEqual ignores undefined array items, so [undefined] would pass.
    expect(await repo.getFriends('user101')).toHaveLength(0);
  });
});

describe('incoming friend requests list (Manage Friends)', () => {
  it('lists only pending requests addressed to me, by name', async () => {
    repo.simulateLogin('user303');
    await repo.sendFriendRequest('user101'); // Charlie -> me
    repo.simulateLogin('user202');
    await repo.sendFriendRequest('user101'); // Bella -> me
    repo.simulateLogin('user101');
    await repo.sendFriendRequest('assocAdmin1'); // my own outgoing request: not incoming
    expect(names(await repo.getPendingIncomingRequests())).toEqual(['Bella', 'Charlie']);
  });

  it('an accepted request is no longer listed as incoming', async () => {
    await befriend('user202', 'user101'); // user101 accepted Bella's request
    repo.simulateLogin('user101');
    expect(await repo.getPendingIncomingRequests()).toStrictEqual([]);
  });

  it('a request from a user whose account was deleted is not listed (no empty entry)', async () => {
    repo.simulateLogin('user202');
    await repo.sendFriendRequest('user101');
    await repo.deleteUser('user202');
    repo.simulateLogin('user101');
    expect(await repo.getPendingIncomingRequests()).toHaveLength(0);
  });

  it('is empty when signed out', async () => {
    repo.simulateLogin('user202');
    await repo.sendFriendRequest('user101');
    repo.simulateLogin(null);
    expect(await repo.getPendingIncomingRequests()).toStrictEqual([]);
  });
});

describe('friend search (Manage Friends): by name, case-insensitive, never yourself', () => {
  beforeEach(() => repo.simulateLogin('user101'));

  it('an empty or whitespace-only query finds nobody', async () => {
    expect(await repo.searchUsers('')).toStrictEqual([]);
    expect(await repo.searchUsers('   ')).toStrictEqual([]);
  });

  it('matches part of a name in any case, ignoring surrounding spaces', async () => {
    expect(names(await repo.searchUsers('BEL'))).toEqual(['Bella']);
    expect(names(await repo.searchUsers('  bel  '))).toEqual(['Bella']);
  });

  it('never returns yourself, and returns several matches by name', async () => {
    // "a" occurs in Alex (me), Bella, Charlie, Admin User and Association Admin.
    expect(names(await repo.searchUsers('a'))).toEqual(['Admin User', 'Association Admin', 'Bella', 'Charlie']);
  });
});

describe('public profile: mutual friends count', () => {
  it('counts friends we have in common', async () => {
    await befriend('user101', 'user303');
    await befriend('user202', 'user303');
    repo.simulateLogin('user101');
    expect(await repo.getMutualFriendsCount('user202')).toBe(1);
  });

  it('is 0 when we have friends but none in common', async () => {
    await befriend('user101', 'user303');
    await befriend('user202', 'assocAdmin1');
    repo.simulateLogin('user101');
    expect(await repo.getMutualFriendsCount('user202')).toBe(0);
  });

  it('is 0 for my own profile and when signed out', async () => {
    await befriend('user101', 'user303');
    repo.simulateLogin('user101');
    expect(await repo.getMutualFriendsCount('user101')).toBe(0);
    repo.simulateLogin(null);
    expect(await repo.getMutualFriendsCount('user101')).toBe(0);
  });
});
