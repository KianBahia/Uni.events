// Push-token persistence (findings 14 and 15), extracted from app/_layout.tsx (testability change #4).
//
// - savePushToken stores this device's token for the SIGNED-IN user (user_id is required by the table
//   and by RLS), does nothing when signed out, and surfaces and logs failures instead of ignoring them.
// - removePushToken is the sign-out cleanup. It deletes the token saved in this app session for the
//   signed-in user, using the token kept in memory, so sign-out never triggers a token or permission
//   request. This is what lets another user on the same device own the token afterwards (the token is
//   unique, and RLS stops one user from taking over another's row).
import { supabase } from '../db/supabaseClient'

export type PushTokenResult =
  | { success: true }
  | { success: false; skipped: true }
  | { success: false; error: Error }

/** The last token successfully saved in this app session (used by removePushToken). */
let savedToken: string | null = null

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser()
  return data.user?.id ?? null
}

/** Stores this device's Expo push token for the signed-in user. */
export async function savePushToken(token: string): Promise<PushTokenResult> {
  const userId = await currentUserId()
  if (!userId) return { success: false, skipped: true }

  const { error } = await supabase
    .from('push_tokens')
    .upsert(
      { user_id: userId, token, platform: 'expo', updated_at: new Date().toISOString() },
      { onConflict: 'token' }
    )
  if (error) {
    console.warn('[pushTokens] save push token failed:', error.message)
    return { success: false, error: new Error(error.message) }
  }
  savedToken = token
  return { success: true }
}

/** Removes this device's push token for the signed-in user (sign-out cleanup). */
export async function removePushToken(): Promise<PushTokenResult> {
  if (!savedToken) return { success: false, skipped: true }
  const userId = await currentUserId()
  if (!userId) return { success: false, skipped: true }

  const { error } = await supabase
    .from('push_tokens')
    .delete()
    .eq('token', savedToken)
    .eq('user_id', userId)
  if (error) {
    console.warn('[pushTokens] remove push token failed:', error.message)
    return { success: false, error: new Error(error.message) }
  }
  savedToken = null
  return { success: true }
}
