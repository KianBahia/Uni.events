// Mirrors UserPermissions.kt
import { User, UserRole } from './User';

export const UserPermissions = {
  canAddAssociation(user: User): boolean {
    return user.role === UserRole.ADMIN;
  },

  canEditAssociation(user: User, associationId: string): boolean {
    return (
      user.role === UserRole.ADMIN ||
      (user.role === UserRole.ASSOCIATION_ADMIN &&
        user.managedAssociationIds.includes(associationId))
    );
  },
} as const;
