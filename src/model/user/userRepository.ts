// Mirrors UserRepository.kt interface
import { User } from './User';

export interface UserRepository {
  getCurrentUser(): Promise<User | null>;
  getAllUsers(): Promise<User[]>;
  getUser(userId: string): Promise<User | null>;
  createUser(newUser: User): Promise<{ success: true } | { success: false; error: Error }>;
  updateUser(
    userId: string,
    newUser: User
  ): Promise<{ success: true } | { success: false; error: Error }>;
  deleteUser(userId: string): Promise<{ success: true } | { success: false; error: Error }>;
  subscribeToEvent(eventId: string): Promise<{ success: true } | { success: false; error: Error }>;
  unsubscribeFromEvent(
    eventId: string
  ): Promise<{ success: true } | { success: false; error: Error }>;
  subscribeToAssociation(
    associationId: string
  ): Promise<{ success: true } | { success: false; error: Error }>;
  unsubscribeFromAssociation(
    associationId: string
  ): Promise<{ success: true } | { success: false; error: Error }>;
  getUsersEnrolledInEvent(eventId: string): Promise<User[]>;
  uploadUserImage(
    userId: string,
    imageUri: string
  ): Promise<{ success: true; url: string } | { success: false; error: Error }>;
  followUser(userId: string): Promise<{ success: true } | { success: false; error: Error }>;
  unfollowUser(userId: string): Promise<{ success: true } | { success: false; error: Error }>;
}
