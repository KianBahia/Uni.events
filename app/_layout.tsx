import { useEffect, useRef, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Session } from '@supabase/supabase-js';
import * as Notifications from 'expo-notifications';
import { supabase } from '../src/model/db/supabaseClient';
import { brand } from '../src/ui/theme';
import {
  getExpoPushToken,
  OnCampusNotificationData,
} from '../src/model/notifications/notificationService';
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
  const notificationListener = useRef<Notifications.EventSubscription | null>(null);
  const responseListener = useRef<Notifications.EventSubscription | null>(null);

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

  // ── Push notifications setup ──────────────────────────────────
  useEffect(() => {
    // Request permission and register token. Fails silently on simulators.
    getExpoPushToken().then((token) => {
      if (!token || USE_LOCAL_DATA) return;
      // Upsert token to Supabase so the backend can send pushes to this device
      supabase.from('push_tokens').upsert(
        { token, platform: 'expo', updated_at: new Date().toISOString() },
        { onConflict: 'token' }
      );
    });

    // Handle notification arriving while the app is open (foreground)
    notificationListener.current = Notifications.addNotificationReceivedListener(() => {
      // Notification is shown automatically by the handler set in notificationService.ts
    });

    // Handle tap on a notification (app backgrounded or killed)
    responseListener.current = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data as OnCampusNotificationData;
        if (data?.eventId) {
          router.push(`/event-details/${data.eventId}`);
        } else if (data?.associationId) {
          router.push(`/association/${data.associationId}`);
        }
      }
    );

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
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
        <Stack.Screen name="settings/notifications" options={{ title: 'Notifications & Privacy' }} />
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
