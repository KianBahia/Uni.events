// Mirrors User.kt and UserRole enum
import { UserSettings, defaultUserSettings } from './UserSettings';

export enum UserRole {
  USER = 'USER',
  ASSOCIATION_ADMIN = 'ASSOCIATION_ADMIN',
  ADMIN = 'ADMIN',
}

export interface User {
  readonly id: string;
  readonly name: string;
  readonly subscriptions: string[];
  readonly enrolledEvents: string[];
  readonly userSettings: UserSettings;
  readonly role: UserRole;
  readonly managedAssociationIds: string[];
  readonly photoUrl: string | null;
  readonly following: string[];
}

export function makeDefaultUser(id: string, name: string): User {
  return {
    id,
    name,
    subscriptions: [],
    enrolledEvents: [],
    userSettings: defaultUserSettings,
    role: UserRole.USER,
    managedAssociationIds: [],
    photoUrl: null,
    following: [],
  };
}

/** Mirrors sortUsers() — followers first, then alphabetical within each group. */
export function sortUsers(currentUser: User, others: User[]): User[] {
  const followingSet = new Set(currentUser.following);
  const followers = others
    .filter((u) => followingSet.has(u.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  const rest = others
    .filter((u) => !followingSet.has(u.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  return [...followers, ...rest];
}
