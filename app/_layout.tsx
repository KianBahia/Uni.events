import { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../src/model/db/supabaseClient';
import { brand } from '../src/ui/theme';
import '../src/i18n';
import '../global.css';

const onCampusTitleOptions = {
  title: 'OnCampus',
  headerTitleStyle: { color: brand.lifeRed, fontWeight: '700' as const },
};

const queryClient = new QueryClient();

// When USE_LOCAL_DATA=true, bypass Supabase auth entirely (dev mode).
const USE_LOCAL_DATA = process.env.EXPO_PUBLIC_USE_LOCAL_DATA !== 'false';

export default function RootLayout() {
  // undefined = still checking | null = no session | Session = authenticated
  const [session, setSession] = useState<Session | null | undefined>(
    USE_LOCAL_DATA ? null : undefined
  );
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (USE_LOCAL_DATA) return; // Skip auth in local-data dev mode

    // Check current session on mount
    supabase.auth.getSession().then(({ data }) => setSession(data.session));

    // Listen to auth state changes (sign-in, sign-out, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (USE_LOCAL_DATA) return; // No redirect guard in local mode
    if (session === undefined) return; // Still loading

    const onSignIn = segments[0] === 'sign-in';
    if (!session && !onSignIn) {
      // Not authenticated — send to sign-in
      router.replace('/sign-in');
    } else if (session && onSignIn) {
      // Just authenticated — send to app
      router.replace('/(tabs)');
    }
  }, [session, segments]);

  return (
    <QueryClientProvider client={queryClient}>
      <Stack
        screenOptions={{
          headerBackTitle: '',
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="event-details/[id]/index" options={onCampusTitleOptions} />
        <Stack.Screen name="event-details/[id]/attendees" options={{ title: 'Event Attendees' }} />
        <Stack.Screen name="event-details/[id]/map" options={{ title: 'Map', headerTransparent: true }} />
        <Stack.Screen name="association/[id]" options={onCampusTitleOptions} />
        <Stack.Screen name="calendar/grid" options={{ title: 'Calendar' }} />
        <Stack.Screen name="profile/[userId]" options={{ title: 'Profile' }} />
        <Stack.Screen name="settings/manage-profile" options={{ title: 'Manage Profile' }} />
        <Stack.Screen name="settings/manage-friends" options={{ title: 'Manage Friends' }} />
        <Stack.Screen name="admin/index" options={{ headerShown: false }} />
        <Stack.Screen name="admin/[associationId]/index" options={{ headerShown: false }} />
        <Stack.Screen name="admin/[associationId]/edit" options={{ headerShown: false }} />
        <Stack.Screen name="admin/[associationId]/events/index" options={{ headerShown: false }} />
        <Stack.Screen name="admin/[associationId]/events/add" options={{ headerShown: false }} />
        <Stack.Screen name="admin/[associationId]/events/[eventId]/edit" options={{ headerShown: false }} />
      </Stack>
    </QueryClientProvider>
  );
}
