// Mirrors Db.kt / FirestoreUtils.kt — initialises the Supabase client from env vars.
// EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY must be set in .env.
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

if (__DEV__ && (!supabaseUrl || !supabaseAnonKey)) {
  console.warn(
    '[supabaseClient] EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY is not set. ' +
      'Supabase repository implementations will not work. Copy .env.example to .env and fill in your values.'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // React Native has no localStorage — without an explicit adapter the session
    // is never persisted, forcing a fresh sign-in on every app restart.
    storage: AsyncStorage,
    persistSession: true,
    autoRefreshToken: true,
    // Only relevant for web OAuth redirects; RN has no URL to parse a session from.
    detectSessionInUrl: false,
    // Microsoft Entra OAuth on mobile uses the PKCE flow: the auth code comes back
    // in the deep-link redirect and is exchanged for a session via
    // exchangeCodeForSession(). PKCE is the secure default for public (no-secret) clients.
    flowType: 'pkce',
  },
});
