// Mirrors UserRepositoryLocal.kt — in-memory mock for dev/testing.
// Updated to use flat User shape. Subscriptions, enrollments, friend requests, and
// managed associations are stored in separate in-memory Maps (mirroring junction tables).
import { FriendshipStatus, UserRepository } from './userRepository'
import { User } from './User'
import { Event } from '../event/Event'
import { eventRepositoryLocal } from '../event/eventRepositoryLocal'
import { ERROR_USER_NOT_LOGGED_IN } from './UserErrorConstants'

type FriendRequestStatus = 'pending' | 'accepted' | 'declined'
interface FriendRequestRecord {
  requesterId: string
  addresseeId: string
  status: FriendRequestStatus
}

function requestKey(requesterId: string, addresseeId: string) {
  return `${requesterId}:${addresseeId}`
}

const MOCK_UNIVERSITY_ID = 'uni-epfl'
const MOCK_UNIVERSITY = {
  id: MOCK_UNIVERSITY_ID,
  name: 'EPFL',
  email_domain: 'epfl.ch',
}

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
const friendRequests = new Map<string, FriendRequestRecord>()

function findRequestBetween(a: string, b: string): FriendRequestRecord | undefined {
  return friendRequests.get(requestKey(a, b)) ?? friendRequests.get(requestKey(b, a))
}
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
      if (!currentUserId) return null
      const user = users.get(currentUserId)
      if (!user) return null
      // Mirror the Supabase repo, which joins the universities table for the current user.
      return { ...user, universities: MOCK_UNIVERSITY }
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

    async sendFriendRequest(userId: string) {
      if (!currentUserId) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) }
      if (currentUserId === userId) return { success: false, error: new Error('Cannot friend yourself') }

      const existing = findRequestBetween(currentUserId, userId)
      if (!existing) {
        friendRequests.set(requestKey(currentUserId, userId), {
          requesterId: currentUserId,
          addresseeId: userId,
          status: 'pending',
        })
        return { success: true }
      }
      if (existing.status === 'accepted') return { success: true }
      if (existing.requesterId === userId) {
        existing.status = 'accepted' // they already requested us — accept it
      } else if (existing.status === 'declined') {
        existing.status = 'pending'
      }
      return { success: true }
    },

    async acceptFriendRequest(requesterId: string) {
      if (!currentUserId) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) }
      const record = friendRequests.get(requestKey(requesterId, currentUserId))
      if (!record || record.status !== 'pending') {
        return { success: false, error: new Error('No pending request found') }
      }
      record.status = 'accepted'
      return { success: true }
    },

    async declineFriendRequest(requesterId: string) {
      if (!currentUserId) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) }
      const key = requestKey(requesterId, currentUserId)
      const record = friendRequests.get(key)
      if (!record || record.status !== 'pending') {
        return { success: false, error: new Error('No pending request found') }
      }
      friendRequests.delete(key)
      return { success: true }
    },

    async removeFriend(userId: string) {
      if (!currentUserId) return { success: false, error: new Error(ERROR_USER_NOT_LOGGED_IN) }
      const key1 = requestKey(currentUserId, userId)
      const key2 = requestKey(userId, currentUserId)
      const record = friendRequests.get(key1) ?? friendRequests.get(key2)
      if (!record || record.status !== 'accepted') {
        return { success: false, error: new Error('Not friends') }
      }
      friendRequests.delete(key1)
      friendRequests.delete(key2)
      return { success: true }
    },

    async getFriendshipStatus(userId: string): Promise<FriendshipStatus> {
      if (!currentUserId || currentUserId === userId) return 'none'
      const record = findRequestBetween(currentUserId, userId)
      if (!record || record.status === 'declined') return 'none'
      if (record.status === 'accepted') return 'friends'
      return record.requesterId === currentUserId ? 'pending_sent' : 'pending_received'
    },

    async getFriends(userId: string): Promise<User[]> {
      const friendIds: string[] = []
      for (const record of friendRequests.values()) {
        if (record.status !== 'accepted') continue
        if (record.requesterId === userId) friendIds.push(record.addresseeId)
        else if (record.addresseeId === userId) friendIds.push(record.requesterId)
      }
      return friendIds
        .map((id) => users.get(id))
        .filter((u): u is User => !!u)
        .sort((a, b) => a.display_name.localeCompare(b.display_name))
    },

    async getPendingIncomingRequests(): Promise<User[]> {
      if (!currentUserId) return []
      const requesterIds: string[] = []
      for (const record of friendRequests.values()) {
        if (record.status === 'pending' && record.addresseeId === currentUserId) {
          requesterIds.push(record.requesterId)
        }
      }
      return requesterIds
        .map((id) => users.get(id))
        .filter((u): u is User => !!u)
        .sort((a, b) => a.display_name.localeCompare(b.display_name))
    },

    async searchUsers(query: string): Promise<User[]> {
      const q = query.toLowerCase().trim()
      if (!q) return []
      return [...users.values()]
        .filter((u) => u.id !== currentUserId && u.display_name.toLowerCase().includes(q))
        .sort((a, b) => a.display_name.localeCompare(b.display_name))
    },

    async getMutualFriendsCount(userId: string): Promise<number> {
      if (!currentUserId || currentUserId === userId) return 0
      const mine = await this.getFriends(currentUserId)
      const theirs = await this.getFriends(userId)
      const theirIds = new Set(theirs.map((u) => u.id))
      return mine.filter((u) => theirIds.has(u.id)).length
    },

    async getUpcomingEnrolledEvents(userId: string): Promise<Event[]> {
      const ids = enrollments.get(userId) ?? new Set<string>()
      const now = Date.now()
      const allEvents = await eventRepositoryLocal.getAllEvents()
      return allEvents
        .filter((e) => ids.has(e.id) && new Date(e.start_date).getTime() >= now)
        .sort((a, b) => new Date(a.start_date).getTime() - new Date(b.start_date).getTime())
    },

    async uploadUserImage(_userId: string, imageUri: string) {
      return { success: true, url: imageUri }
    },
  }
