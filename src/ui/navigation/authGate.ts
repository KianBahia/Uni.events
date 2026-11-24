// Auth gate decision, extracted from app/_layout.tsx so it can be tested without a Supabase
// session (the layout skips the gate entirely under USE_LOCAL_DATA). R19 clause C9.
// RED-PHASE STUB: always returns '/sign-in', which is today's behaviour for a signed-out user.
// The real logic, and the call from _layout.tsx, come in the green phase.

export type AuthRedirect = '/sign-in' | '/(tabs)' | null

export function getAuthRedirect(_segments: string[], _hasSession: boolean): AuthRedirect {
  return '/sign-in'
}
