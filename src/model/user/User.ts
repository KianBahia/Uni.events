// Mirrors users table schema.
// subscriptions, enrolledEvents, following and managedAssociations are stored in
// junction tables and fetched via UserRepository / AssociationRepository methods.
export type UserRole = 'student' | 'association_admin' | 'app_admin'

export interface University {
  id: string
  name: string
  email_domain: string
}

export interface User {
  id: string
  university_id: string
  email: string
  display_name: string
  photo_url: string | null
  role: UserRole
  created_at: string
  // Populated when the user is fetched with the universities table joined in
  // (getCurrentUser). Optional because most queries select the flat users row only.
  universities?: University
}

/** Sorts a list of users: followed users first, then alphabetical within each group. */
export function sortUsers(followingIds: string[], users: User[]): User[] {
  const followingSet = new Set(followingIds)
  const followed = users
    .filter((u) => followingSet.has(u.id))
    .sort((a, b) => a.display_name.localeCompare(b.display_name))
  const rest = users
    .filter((u) => !followingSet.has(u.id))
    .sort((a, b) => a.display_name.localeCompare(b.display_name))
  return [...followed, ...rest]
}
