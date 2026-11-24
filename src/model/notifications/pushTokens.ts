// Push-token persistence (findings 14 and 15). Extracted from app/_layout.tsx so it can be tested
// (testability change #4): the inline save only ran when USE_LOCAL_DATA was false, which no test
// can reach.
//
// REFACTOR STEP: behaviour is unchanged from the inline code. The fixes for finding 15 (user_id,
// signed-out skip, error handling) come in the TDD green step.
import { supabase } from '../db/supabaseClient'

export type PushTokenResult =
  | { success: true }
  | { success: false; skipped: true }
  | { success: false; error: Error }

/** Stores this device's Expo push token for the signed-in user. */
export async function savePushToken(token: string): Promise<PushTokenResult> {
  supabase.from('push_tokens').upsert(
    { token, platform: 'expo', updated_at: new Date().toISOString() },
    { onConflict: 'token' }
  )
  return { success: true }
}

/** Removes this device's push token for the signed-in user (sign-out cleanup). Not yet used. */
export async function removePushToken(): Promise<PushTokenResult> {
  return { success: true }
}
