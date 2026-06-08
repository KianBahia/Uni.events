// Mirrors the friend-sorting logic tested in ManageFriendsScreenTest.kt
import { sortUsers, User } from '../../src/model/user/User';

const makeUser = (id: string, display_name: string): User => ({
  id,
  university_id: 'uni-1',
  email: `${id}@epfl.ch`,
  display_name,
  photo_url: null,
  role: 'student',
  created_at: '2024-01-01T00:00:00Z',
});

describe('sortUsers', () => {
  const alice = makeUser('u1', 'Alice');
  const bob = makeUser('u2', 'Bob');
  const charlie = makeUser('u3', 'Charlie');
  const zara = makeUser('u4', 'Zara');

  it('returns empty array when users list is empty', () => {
    expect(sortUsers([], [])).toEqual([]);
    expect(sortUsers(['u1'], [])).toEqual([]);
  });

  it('returns all users alphabetically when no one is followed', () => {
    const result = sortUsers([], [charlie, alice, bob]);
    expect(result.map((u) => u.id)).toEqual(['u1', 'u2', 'u3']); // Alice, Bob, Charlie
  });

  it('places followed users before unfollowed users', () => {
    const result = sortUsers(['u3'], [alice, bob, charlie]); // following Charlie
    expect(result[0].id).toBe('u3'); // Charlie first
    expect(result.slice(1).map((u) => u.id)).toEqual(['u1', 'u2']); // then Alice, Bob
  });

  it('sorts followed users alphabetically among themselves', () => {
    const result = sortUsers(['u2', 'u4'], [zara, alice, bob, charlie]); // following Bob and Zara
    expect(result[0].id).toBe('u2'); // Bob before Zara
    expect(result[1].id).toBe('u4');
  });

  it('sorts unfollowed users alphabetically among themselves', () => {
    const result = sortUsers(['u1'], [zara, charlie, alice, bob]); // following Alice
    expect(result[0].id).toBe('u1'); // Alice first (followed)
    const rest = result.slice(1).map((u) => u.id);
    expect(rest).toEqual(['u2', 'u3', 'u4']); // Bob, Charlie, Zara
  });

  it('handles followingIds that do not match any user', () => {
    const result = sortUsers(['ghost-id'], [bob, alice]);
    expect(result.map((u) => u.id)).toEqual(['u1', 'u2']); // just alphabetical
  });

  it('returns all followed users first when everyone is followed', () => {
    const result = sortUsers(['u1', 'u2', 'u3'], [charlie, alice, bob]);
    // All followed, so alphabetical overall
    expect(result.map((u) => u.id)).toEqual(['u1', 'u2', 'u3']);
  });
});
