// Mirrors UserRepository.kt interface.
// Methods for fetching junction-table data (enrollments, subscriptions, friends,
// managed associations) are added here because these are no longer fields on User.
import { User } from './User'
import { Event } from '../event/Event'

/**
 * 'none' — no request either way
 * 'pending_sent' — current user sent a request awaiting response
 * 'pending_received' — the other user sent a request awaiting current user's response
 * 'friends' — request accepted by either side
 */
export type FriendshipStatus = 'none' | 'pending_sent' | 'pending_received' | 'friends'

export interface UserRepository {
  getCurrentUser(): Promise<User | null>
  getAllUsers(): Promise<User[]>
  getUser(userId: string): Promise<User | null>
  createUser(newUser: User): Promise<{ success: true } | { success: false; error: Error }>
  updateUser(
    userId: string,
    newUser: User
  ): Promise<{ success: true } | { success: false; error: Error }>
  deleteUser(userId: string): Promise<{ success: true } | { success: false; error: Error }>

  // Event enrollment (maps to event_attendees table)
  subscribeToEvent(eventId: string): Promise<{ success: true } | { success: false; error: Error }>
  unsubscribeFromEvent(eventId: string): Promise<{ success: true } | { success: false; error: Error }>
  /** Returns IDs of events the given user is enrolled in. */
  getEnrolledEventIds(userId: string): Promise<string[]>
  getUsersEnrolledInEvent(eventId: string): Promise<User[]>

  // Association subscription (maps to user_association_subscriptions table)
  subscribeToAssociation(associationId: string): Promise<{ success: true } | { success: false; error: Error }>
  unsubscribeFromAssociation(associationId: string): Promise<{ success: true } | { success: false; error: Error }>
  /** Returns IDs of associations the given user is subscribed to. */
  getSubscribedAssociationIds(userId: string): Promise<string[]>

  // Association admin membership (maps to association_admins table)
  /** Returns IDs of associations the given user can manage. */
  getManagedAssociationIds(userId: string): Promise<string[]>

  // Friends (maps to friend_requests table)
  /** Sends a friend request, or accepts the other user's pending request if one already exists in reverse. */
  sendFriendRequest(userId: string): Promise<{ success: true } | { success: false; error: Error }>
  /** Accepts a pending request from the given requester. */
  acceptFriendRequest(requesterId: string): Promise<{ success: true } | { success: false; error: Error }>
  /** Declines (deletes) a pending request from the given requester. */
  declineFriendRequest(requesterId: string): Promise<{ success: true } | { success: false; error: Error }>
  /** Removes an existing friendship in either direction. */
  removeFriend(userId: string): Promise<{ success: true } | { success: false; error: Error }>
  /** Friendship status between the current user and the given user. */
  getFriendshipStatus(userId: string): Promise<FriendshipStatus>
  /** Returns the given user's accepted friends. */
  getFriends(userId: string): Promise<User[]>
  /** Returns users who have sent the current user a pending friend request. */
  getPendingIncomingRequests(): Promise<User[]>
  /** Searches all users (excluding self) by display name. */
  searchUsers(query: string): Promise<User[]>
  /** Number of friends the current user and the given user have in common. */
  getMutualFriendsCount(userId: string): Promise<number>
  /** Events the given user is enrolled in that haven't started yet, soonest first. */
  getUpcomingEnrolledEvents(userId: string): Promise<Event[]>

  uploadUserImage(
    userId: string,
    imageUri: string
  ): Promise<{ success: true; url: string } | { success: false; error: Error }>
}
