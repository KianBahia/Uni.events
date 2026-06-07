// Mirrors Auth.kt — Supabase implementation of authentication (Google OAuth).
// Firebase Auth is replaced by Supabase Auth; the sealed SignInResult type is preserved.

export type SignInResult =
  | { type: 'success'; userId: string }
  | { type: 'failure' }
  | { type: 'cancelled' };

// TODO: Implement signIn using Supabase Auth (Google OAuth via expo-auth-session).
// The interface is defined here so ViewModels can depend on it before the implementation is done.
export interface AuthService {
  signIn(): Promise<SignInResult>;
  signOut(): Promise<void>;
  getCurrentUserId(): string | null;
}
