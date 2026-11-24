// Auth gate decision for the root layout (app/_layout.tsx), extracted so it can be tested without
// a Supabase session: the layout skips the gate entirely under USE_LOCAL_DATA. R19 clause C9.

export type AuthRedirect = '/sign-in' | '/(tabs)' | null

/**
 * Where the root layout should send the user, given the current route segments and whether a
 * session exists. Returns null to stay put.
 *  - reset-password is always reachable: a recovery link is opened signed out, and the recovery
 *    session it creates must not bounce the user away mid-reset.
 *  - Signed out on any other route except sign-in: go to /sign-in.
 *  - Signed in on sign-in: go to /(tabs).
 */
export function getAuthRedirect(segments: string[], hasSession: boolean): AuthRedirect {
  const first = segments[0]
  if (first === 'reset-password') return null
  if (!hasSession && first !== 'sign-in') return '/sign-in'
  if (hasSession && first === 'sign-in') return '/(tabs)'
  return null
}
