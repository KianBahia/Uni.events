// Mirrors UserPermissions.kt. Role values match the users table check constraint.
// managedAssociationIds is passed in separately — it is now fetched from the
// association_admins junction table rather than stored on the User object.
import { UserRole } from './User'

export const UserPermissions = {
  canAddAssociation(role: UserRole): boolean {
    return role === 'app_admin'
  },

  canEditAssociation(
    role: UserRole,
    associationId: string,
    managedAssociationIds: string[]
  ): boolean {
    return (
      role === 'app_admin' ||
      (role === 'association_admin' && managedAssociationIds.includes(associationId))
    )
  },
} as const
