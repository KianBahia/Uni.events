// Microsoft Entra ID (Azure AD) OAuth via Supabase.
//
// Flow on mobile (PKCE):
//  1. signInWithOAuth({ provider: 'azure', skipBrowserRedirect: true }) returns the
//     Microsoft authorization URL (Supabase stashes the PKCE verifier internally).
//  2. WebBrowser.openAuthSessionAsync opens that URL and waits for the redirect back
//     to our `unievents://auth/callback` deep link, carrying an auth `code`.
//  3. exchangeCodeForSession(code) swaps the code for a Supabase session, which the
//     auth-state listener in app/_layout.tsx then picks up to drive navigation.
//
// The tenant is configured as `.../common` in the Supabase dashboard, so any
// university Microsoft account can sign in — no per-tenant setup here.
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { makeRedirectUri } from 'expo-auth-session';
import { supabase } from '../db/supabaseClient';

// Must match a Redirect URL registered in the Supabase dashboard. In a standalone
// build this resolves to `unievents://auth/callback`; in Expo Go it resolves to the
// `exp://…` dev URL (also registered), so the same call works in both environments.
export const redirectUri = makeRedirectUri({ scheme: 'unievents', path: 'auth/callback' });

export type MicrosoftSignInResult =
  | { type: 'success' }
  | { type: 'cancelled' }
  | { type: 'failure'; error: Error };

export async function signInWithMicrosoft(): Promise<MicrosoftSignInResult> {
  try {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'azure',
      options: {
        redirectTo: redirectUri,
        scopes: 'email openid profile',
        // Return the URL instead of trying to redirect the (non-existent) web page —
        // we drive the browser ourselves so we can await the redirect back.
        skipBrowserRedirect: true,
      },
    });
    if (error) return { type: 'failure', error: new Error(error.message) };
    if (!data?.url) return { type: 'failure', error: new Error('No authorization URL returned') };

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUri);
    if (result.type === 'cancel' || result.type === 'dismiss') {
      return { type: 'cancelled' };
    }
    if (result.type !== 'success' || !result.url) {
      return { type: 'failure', error: new Error('Sign in was not completed') };
    }

    const code = Linking.parse(result.url).queryParams?.code;
    if (typeof code !== 'string') {
      return { type: 'failure', error: new Error('No authorization code in redirect') };
    }

    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) return { type: 'failure', error: new Error(exchangeError.message) };

    return { type: 'success' };
  } catch (e) {
    return { type: 'failure', error: e instanceof Error ? e : new Error('Sign in failed') };
  }
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}
