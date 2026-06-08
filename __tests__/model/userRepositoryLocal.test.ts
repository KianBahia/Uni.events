// Mirrors UserRepositoryLocalTest.kt
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

// Reset state between tests by re-importing a fresh instance
// userRepositoryLocal is a module-level singleton; we reset via simulateLogin

describe('userRepositoryLocal', () => {

  // ── getCurrentUser ───────────────────────────────────────────────

  describe('getCurrentUser', () => {
    it('returns the default logged-in user', async () => {
      const user = await userRepositoryLocal.getCurrentUser();
      expect(user).not.toBeNull();
      expect(user!.display_name).toBeDefined();
    });

    it('returns correct user after simulateLogin', async () => {
      userRepositoryLocal.simulateLogin('user101'); // alex
      const user = await userRepositoryLocal.getCurrentUser();
      expect(user!.id).toBe('user101');
    });
  });

  // ── getAllUsers ──────────────────────────────────────────────────

  describe('getAllUsers', () => {
    it('returns multiple users', async () => {
      const users = await userRepositoryLocal.getAllUsers();
      expect(users.length).toBeGreaterThan(1);
    });

    it('all users have required fields', async () => {
      const users = await userRepositoryLocal.getAllUsers();
      users.forEach((u) => {
        expect(u.id).toBeDefined();
        expect(u.display_name).toBeDefined();
        expect(u.email).toBeDefined();
        expect(u.role).toMatch(/^(student|association_admin|app_admin)$/);
      });
    });
  });

  // ── getUser ─────────────────────────────────────────────────────

  describe('getUser', () => {
    it('returns a user by id', async () => {
      const user = await userRepositoryLocal.getUser('user101');
      expect(user).not.toBeNull();
      expect(user!.id).toBe('user101');
    });

    it('returns null for non-existent user', async () => {
      const user = await userRepositoryLocal.getUser('nonexistent-id');
      expect(user).toBeNull();
    });
  });

  // ── createUser / deleteUser ──────────────────────────────────────

  describe('createUser and deleteUser', () => {
    const newUser = {
      id: 'test-new-user',
      university_id: 'uni-1',
      email: 'newuser@epfl.ch',
      display_name: 'New User',
      photo_url: null,
      role: 'student' as const,
      created_at: new Date().toISOString(),
    };

    afterEach(async () => {
      // Clean up any created user
      await userRepositoryLocal.deleteUser('test-new-user');
    });

    it('creates a new user and retrieves them', async () => {
      await userRepositoryLocal.createUser(newUser);
      const fetched = await userRepositoryLocal.getUser('test-new-user');
      expect(fetched).not.toBeNull();
      expect(fetched!.display_name).toBe('New User');
    });

    it('deletes a user successfully', async () => {
      await userRepositoryLocal.createUser(newUser);
      await userRepositoryLocal.deleteUser('test-new-user');
      const fetched = await userRepositoryLocal.getUser('test-new-user');
      expect(fetched).toBeNull();
    });
  });

  // ── updateUser ───────────────────────────────────────────────────

  describe('updateUser', () => {
    it('updates user display_name', async () => {
      const user = await userRepositoryLocal.getUser('user101');
      await userRepositoryLocal.updateUser('user101', { ...user!, display_name: 'Updated Name' });
      const updated = await userRepositoryLocal.getUser('user101');
      expect(updated!.display_name).toBe('Updated Name');
      // Restore
      await userRepositoryLocal.updateUser('user101', { ...user!, display_name: user!.display_name });
    });
  });

  // ── Event subscriptions ──────────────────────────────────────────

  describe('event enrollment', () => {
    beforeEach(() => {
      userRepositoryLocal.simulateLogin('user101');
    });

    it('subscribes current user to an event', async () => {
      await userRepositoryLocal.subscribeToEvent('event-test-1');
      const ids = await userRepositoryLocal.getEnrolledEventIds('user101');
      expect(ids).toContain('event-test-1');
    });

    it('unsubscribes current user from an event', async () => {
      await userRepositoryLocal.subscribeToEvent('event-test-1');
      await userRepositoryLocal.unsubscribeFromEvent('event-test-1');
      const ids = await userRepositoryLocal.getEnrolledEventIds('user101');
      expect(ids).not.toContain('event-test-1');
    });

    it('subscribing twice does not duplicate the entry', async () => {
      await userRepositoryLocal.subscribeToEvent('event-dup');
      await userRepositoryLocal.subscribeToEvent('event-dup');
      const ids = await userRepositoryLocal.getEnrolledEventIds('user101');
      expect(ids.filter((id) => id === 'event-dup')).toHaveLength(1);
      await userRepositoryLocal.unsubscribeFromEvent('event-dup');
    });

    it('getUsersEnrolledInEvent returns users enrolled in that event', async () => {
      // user303 is pre-enrolled in event '2' per local mock data
      userRepositoryLocal.simulateLogin('user303');
      const enrolled = await userRepositoryLocal.getUsersEnrolledInEvent('2');
      const ids = enrolled.map((u) => u.id);
      expect(ids).toContain('user303');
    });
  });

  // ── Association subscriptions ────────────────────────────────────

  describe('association subscriptions', () => {
    beforeEach(() => {
      userRepositoryLocal.simulateLogin('user101');
    });

    it('subscribes current user to an association', async () => {
      await userRepositoryLocal.subscribeToAssociation('assoc-test-1');
      const ids = await userRepositoryLocal.getSubscribedAssociationIds('user101');
      expect(ids).toContain('assoc-test-1');
    });

    it('unsubscribes current user from an association', async () => {
      await userRepositoryLocal.subscribeToAssociation('assoc-test-1');
      await userRepositoryLocal.unsubscribeFromAssociation('assoc-test-1');
      const ids = await userRepositoryLocal.getSubscribedAssociationIds('user101');
      expect(ids).not.toContain('assoc-test-1');
    });

    it('user202 has pre-seeded association subscriptions', async () => {
      userRepositoryLocal.simulateLogin('user202');
      const ids = await userRepositoryLocal.getSubscribedAssociationIds('user202');
      expect(ids.length).toBeGreaterThan(0);
    });
  });

  // ── Follow / Unfollow ────────────────────────────────────────────

  describe('follow and unfollow', () => {
    beforeEach(() => {
      userRepositoryLocal.simulateLogin('user101');
    });

    it('follows another user', async () => {
      await userRepositoryLocal.followUser('user202');
      const ids = await userRepositoryLocal.getFollowingUserIds('user101');
      expect(ids).toContain('user202');
      await userRepositoryLocal.unfollowUser('user202');
    });

    it('unfollows a user', async () => {
      await userRepositoryLocal.followUser('user202');
      await userRepositoryLocal.unfollowUser('user202');
      const ids = await userRepositoryLocal.getFollowingUserIds('user101');
      expect(ids).not.toContain('user202');
    });

    it('following twice does not duplicate', async () => {
      await userRepositoryLocal.followUser('user202');
      await userRepositoryLocal.followUser('user202');
      const ids = await userRepositoryLocal.getFollowingUserIds('user101');
      expect(ids.filter((id) => id === 'user202')).toHaveLength(1);
      await userRepositoryLocal.unfollowUser('user202');
    });
  });

  // ── getManagedAssociationIds ─────────────────────────────────────

  describe('getManagedAssociationIds', () => {
    it('returns managed associations for an association_admin', async () => {
      const ids = await userRepositoryLocal.getManagedAssociationIds('assocAdmin1');
      expect(ids).toContain('assoc1');
    });

    it('returns empty array for a regular student', async () => {
      const ids = await userRepositoryLocal.getManagedAssociationIds('user101');
      expect(ids).toHaveLength(0);
    });
  });
});
