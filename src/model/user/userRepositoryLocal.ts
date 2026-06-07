// Mirrors UserRepositoryLocal.kt — in-memory mock for dev/testing.
// Pre-seeded with example data from ExampleUsers.kt.
import { UserRepository } from './userRepository';
import { User, UserRole, makeDefaultUser } from './User';
import { defaultUserSettings } from './UserSettings';
import { ERROR_USER_NOT_LOGGED_IN } from './UserErrorConstants';
import { eventRepositoryLocal } from '../event/eventRepositoryLocal';
import { associationRepositoryLocal } from '../association/associationRepositoryLocal';

const initialUsers: User[] = [
  makeDefaultUser('user101', 'Alex'),
  {
    ...makeDefaultUser('user202', 'Bella'),
    subscriptions: ['asso-cs', 'asso-belec', 'asso-sat'],
  },
  {
    ...makeDefaultUser('user303', 'Charlie'),
    subscriptions: ['asso-robotics'],
    enrolledEvents: ['2'],
    userSettings: defaultUserSettings,
  },
  { ...makeDefaultUser('admin1', 'Admin User'), role: UserRole.ADMIN },
  {
    ...makeDefaultUser('assocAdmin1', 'Association Admin'),
    role: UserRole.ASSOCIATION_ADMIN,
    managedAssociationIds: ['assoc1'],
  },
];

const users = new Map<string, User>(initialUsers.map((u) => [u.id, u]));

// Simulate the currently logged-in user (null = guest)
let currentUserId: string | null = 'user202';

export const userRepositoryLocal: UserRepository & { simulateLogin(userId: string | null): void } =
  {
    simulateLogin(userId: string | null) {
      currentUserId = userId;
    },

    async getCurrentUser(): Promise<User | null> {
      return currentUserId ? (users.get(currentUserId) ?? null) : null;
    },

    async getAllUsers(): Promise<User[]> {
      return [...users.values()];
    },

    async getUser(userId: string): Promise<User | null> {
      return users.get(userId) ?? null;
    },

    async createUser(newUser: User) {
      if (users.has(newUser.id)) {
        return { success: false, error: new Error(`User with ID ${newUser.id} already exists`) };
      }
      users.set(newUser.id, newUser);
      return { success: true };
    },

    async updateUser(userId: string, newUser: User) {
      if (!users.has(userId)) {
        return { success: false, error: new Error(`User not found: ${userId}`) };
      }
      if (userId !== newUser.id) {
        return { success: false, error: new Error('User ID mismatch') };
      }
      users.set(userId, newUser);
      return { success: true };
    },

    async deleteUser(userId: string) {
      if (!users.delete(userId)) {
        return { success: false, error: new Error(`User not found: ${userId}`) };
      }
      return { success: true };
    },

    async subscribeToEvent(eventId: string) {
      const current = currentUserId ? users.get(currentUserId) : null;
      if (!current) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) };

      const event = await eventRepositoryLocal.getEvent(eventId);
      if (!event) return { success: false, error: new Error(`Event not found: ${eventId}`) };

      if (current.enrolledEvents.includes(eventId)) {
        return { success: false, error: new Error(`Already subscribed to event: ${eventId}`) };
      }

      const updated: User = { ...current, enrolledEvents: [...current.enrolledEvents, eventId] };
      users.set(current.id, updated);
      return { success: true };
    },

    async unsubscribeFromEvent(eventId: string) {
      const current = currentUserId ? users.get(currentUserId) : null;
      if (!current) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) };

      if (!current.enrolledEvents.includes(eventId)) {
        return { success: false, error: new Error(`Not subscribed to event: ${eventId}`) };
      }

      const updated: User = {
        ...current,
        enrolledEvents: current.enrolledEvents.filter((id) => id !== eventId),
      };
      users.set(current.id, updated);
      return { success: true };
    },

    async subscribeToAssociation(associationId: string) {
      const current = currentUserId ? users.get(currentUserId) : null;
      if (!current) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) };

      const assoc = await associationRepositoryLocal.getAssociation(associationId);
      if (!assoc) return { success: false, error: new Error(`Association not found: ${associationId}`) };

      if (current.subscriptions.includes(associationId)) {
        return {
          success: false,
          error: new Error(`Already subscribed to association: ${associationId}`),
        };
      }

      const updated: User = {
        ...current,
        subscriptions: [...current.subscriptions, associationId],
      };
      users.set(current.id, updated);
      return { success: true };
    },

    async unsubscribeFromAssociation(associationId: string) {
      const current = currentUserId ? users.get(currentUserId) : null;
      if (!current) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) };

      if (!current.subscriptions.includes(associationId)) {
        return {
          success: false,
          error: new Error(`Not subscribed to association: ${associationId}`),
        };
      }

      const updated: User = {
        ...current,
        subscriptions: current.subscriptions.filter((id) => id !== associationId),
      };
      users.set(current.id, updated);
      return { success: true };
    },

    async getUsersEnrolledInEvent(eventId: string): Promise<User[]> {
      return [...users.values()].filter((u) => u.enrolledEvents.includes(eventId));
    },

    async uploadUserImage(_userId: string, imageUri: string) {
      return { success: true, url: imageUri };
    },

    async followUser(userId: string) {
      const current = currentUserId ? users.get(currentUserId) : null;
      if (!current) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) };
      if (current.id === userId) return { success: false, error: new Error('Cannot follow self') };

      const newFollowing = [...new Set([...current.following, userId])];
      users.set(current.id, { ...current, following: newFollowing });
      return { success: true };
    },

    async unfollowUser(userId: string) {
      const current = currentUserId ? users.get(currentUserId) : null;
      if (!current) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) };

      users.set(current.id, {
        ...current,
        following: current.following.filter((id) => id !== userId),
      });
      return { success: true };
    },
  };
