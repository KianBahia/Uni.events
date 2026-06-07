// Zustand store for client-side user state reactive across screens.
import { create } from 'zustand';

interface UserState {
  enrolledEventIds: string[];
  subscribedAssociationIds: string[];
  // Following is seeded from Bella (user202) — she follows nobody initially
  followingUserIds: string[];

  enroll: (eventId: string) => void;
  unenroll: (eventId: string) => void;
  subscribe: (associationId: string) => void;
  unsubscribe: (associationId: string) => void;
  followUser: (userId: string) => void;
  unfollowUser: (userId: string) => void;
}

export const useUserStore = create<UserState>((set) => ({
  enrolledEventIds: [],
  subscribedAssociationIds: ['asso-cs', 'asso-belec', 'asso-sat'],
  followingUserIds: [],

  enroll: (id) =>
    set((s) => ({
      enrolledEventIds: s.enrolledEventIds.includes(id)
        ? s.enrolledEventIds
        : [...s.enrolledEventIds, id],
    })),
  unenroll: (id) =>
    set((s) => ({ enrolledEventIds: s.enrolledEventIds.filter((x) => x !== id) })),

  subscribe: (id) =>
    set((s) => ({
      subscribedAssociationIds: s.subscribedAssociationIds.includes(id)
        ? s.subscribedAssociationIds
        : [...s.subscribedAssociationIds, id],
    })),
  unsubscribe: (id) =>
    set((s) => ({ subscribedAssociationIds: s.subscribedAssociationIds.filter((x) => x !== id) })),

  followUser: (id) =>
    set((s) => ({
      followingUserIds: s.followingUserIds.includes(id)
        ? s.followingUserIds
        : [...s.followingUserIds, id],
    })),
  unfollowUser: (id) =>
    set((s) => ({ followingUserIds: s.followingUserIds.filter((x) => x !== id) })),
}));
