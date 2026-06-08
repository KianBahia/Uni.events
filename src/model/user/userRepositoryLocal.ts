// Mirrors UserRepositoryLocal.kt — in-memory mock for dev/testing.
// Updated to use flat User shape. Subscriptions, enrollments, follows, and
// managed associations are stored in separate in-memory Maps (mirroring junction tables).
import { UserRepository } from './userRepository'
import { User } from './User'
import { ERROR_USER_NOT_LOGGED_IN } from './UserErrorConstants'

const MOCK_UNIVERSITY_ID = 'uni-epfl'

const initialUsers: User[] = [
  {
    id: 'user101',
    university_id: MOCK_UNIVERSITY_ID,
    email: 'alex@epfl.ch',
    display_name: 'Alex',
    photo_url: null,
    role: 'student',
    created_at: '2024-01-01T00:00:00Z',
  },
  {
    id: 'user202',
    university_id: MOCK_UNIVERSITY_ID,
    email: 'bella@epfl.ch',
    display_name: 'Bella',
    photo_url: null,
    role: 'app_admin',
    created_at: '2024-01-01T00:00:00Z',
  },
  {
    id: 'user303',
    university_id: MOCK_UNIVERSITY_ID,
    email: 'charlie@epfl.ch',
    display_name: 'Charlie',
    photo_url: null,
    role: 'student',
    created_at: '2024-01-01T00:00:00Z',
  },
  {
    id: 'admin1',
    university_id: MOCK_UNIVERSITY_ID,
    email: 'admin@epfl.ch',
    display_name: 'Admin User',
    photo_url: null,
    role: 'app_admin',
    created_at: '2024-01-01T00:00:00Z',
  },
  {
    id: 'assocAdmin1',
    university_id: MOCK_UNIVERSITY_ID,
    email: 'assocadmin@epfl.ch',
    display_name: 'Association Admin',
    photo_url: null,
    role: 'association_admin',
    created_at: '2024-01-01T00:00:00Z',
  },
]

const users = new Map<string, User>(initialUsers.map((u) => [u.id, u]))

// In-memory junction tables (mirror DB junction tables)
const enrollments = new Map<string, Set<string>>([
  ['user303', new Set(['2'])],
])
const subscriptions = new Map<string, Set<string>>([
  ['user202', new Set(['asso-cs', 'asso-belec', 'asso-sat'])],
])
const following = new Map<string, Set<string>>()
const managedAssociations = new Map<string, Set<string>>([
  ['assocAdmin1', new Set(['assoc1'])],
])

// Simulate the currently logged-in user (null = guest)
let currentUserId: string | null = 'user202'

export const userRepositoryLocal: UserRepository & { simulateLogin(userId: string | null): void } =
  {
    simulateLogin(userId: string | null) {
      currentUserId = userId
    },

    async getCurrentUser(): Promise<User | null> {
      return currentUserId ? (users.get(currentUserId) ?? null) : null
    },

    async getAllUsers(): Promise<User[]> {
      return [...users.values()]
    },

    async getUser(userId: string): Promise<User | null> {
      return users.get(userId) ?? null
    },

    async createUser(newUser: User) {
      if (users.has(newUser.id)) {
        return { success: false, error: new Error(`User ${newUser.id} already exists`) }
      }
      users.set(newUser.id, newUser)
      return { success: true }
    },

    async updateUser(userId: string, newUser: User) {
      if (!users.has(userId)) {
        return { success: false, error: new Error(`User not found: ${userId}`) }
      }
      users.set(userId, newUser)
      return { success: true }
    },

    async deleteUser(userId: string) {
      if (!users.delete(userId)) {
        return { success: false, error: new Error(`User not found: ${userId}`) }
      }
      return { success: true }
    },

    async subscribeToEvent(eventId: string) {
      if (!currentUserId) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) }
      const set = enrollments.get(currentUserId) ?? new Set<string>()
      if (set.has(eventId)) {
        return { success: false, error: new Error(`Already enrolled in event: ${eventId}`) }
      }
      set.add(eventId)
      enrollments.set(currentUserId, set)
      return { success: true }
    },

    async unsubscribeFromEvent(eventId: string) {
      if (!currentUserId) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) }
      const set = enrollments.get(currentUserId) ?? new Set<string>()
      if (!set.has(eventId)) {
        return { success: false, error: new Error(`Not enrolled in event: ${eventId}`) }
      }
      set.delete(eventId)
      return { success: true }
    },

    async getEnrolledEventIds(userId: string): Promise<string[]> {
      return [...(enrollments.get(userId) ?? [])]
    },

    async getUsersEnrolledInEvent(eventId: string): Promise<User[]> {
      const result: User[] = []
      for (const [userId, set] of enrollments) {
        if (set.has(eventId)) {
          const user = users.get(userId)
          if (user) result.push(user)
        }
      }
      return result
    },

    async subscribeToAssociation(associationId: string) {
      if (!currentUserId) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) }
      const set = subscriptions.get(currentUserId) ?? new Set<string>()
      if (set.has(associationId)) {
        return { success: false, error: new Error(`Already subscribed to: ${associationId}`) }
      }
      set.add(associationId)
      subscriptions.set(currentUserId, set)
      return { success: true }
    },

    async unsubscribeFromAssociation(associationId: string) {
      if (!currentUserId) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) }
      const set = subscriptions.get(currentUserId) ?? new Set<string>()
      if (!set.has(associationId)) {
        return { success: false, error: new Error(`Not subscribed to: ${associationId}`) }
      }
      set.delete(associationId)
      return { success: true }
    },

    async getSubscribedAssociationIds(userId: string): Promise<string[]> {
      return [...(subscriptions.get(userId) ?? [])]
    },

    async getManagedAssociationIds(userId: string): Promise<string[]> {
      return [...(managedAssociations.get(userId) ?? [])]
    },

    async followUser(userId: string) {
      if (!currentUserId) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) }
      if (currentUserId === userId) return { success: false, error: new Error('Cannot follow self') }
      const set = following.get(currentUserId) ?? new Set<string>()
      set.add(userId)
      following.set(currentUserId, set)
      return { success: true }
    },

    async unfollowUser(userId: string) {
      if (!currentUserId) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) }
      const set = following.get(currentUserId) ?? new Set<string>()
      set.delete(userId)
      return { success: true }
    },

    async getFollowingUserIds(userId: string): Promise<string[]> {
      return [...(following.get(userId) ?? [])]
    },

    async uploadUserImage(_userId: string, imageUri: string) {
      return { success: true, url: imageUri }
    },
  }
