// Mirrors UserRepository.kt interface.
// Methods for fetching junction-table data (enrollments, subscriptions, follows,
// managed associations) are added here because these are no longer fields on User.
import { User } from './User'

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

  // Social follows (maps to user_follows table)
  followUser(userId: string): Promise<{ success: true } | { success: false; error: Error }>
  unfollowUser(userId: string): Promise<{ success: true } | { success: false; error: Error }>
  /** Returns IDs of users that the given user is following. */
  getFollowingUserIds(userId: string): Promise<string[]>

  uploadUserImage(
    userId: string,
    imageUri: string
  ): Promise<{ success: true; url: string } | { success: false; error: Error }>
}
