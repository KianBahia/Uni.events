import { useEffect, useRef, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Session } from '@supabase/supabase-js';
import * as Notifications from 'expo-notifications';
import { supabase } from '../src/model/db/supabaseClient';
import { brand, useDynamicColors } from '../src/ui/theme';
import { useThemeStore } from '../src/model/store/themeStore';
import { prefetchProfile } from '../src/ui/hooks/useProfileViewModel';
import { getAuthRedirect } from '../src/ui/navigation/authGate';
import { savePushToken } from '../src/model/notifications/pushTokens';
import {
  getExpoPushToken,
  isUniEventsNotificationData,
} from '../src/model/notifications/notificationService';
import '../src/i18n';
import '../global.css';

const queryClient = new QueryClient();

const USE_LOCAL_DATA = process.env.EXPO_PUBLIC_USE_LOCAL_DATA !== 'false';

export default function RootLayout() {
  const [session, setSession] = useState<Session | null | undefined>(
    USE_LOCAL_DATA ? null : undefined
  );
  const segments = useSegments();
  const router = useRouter();
  const notificationListener = useRef<Notifications.EventSubscription | null>(null);
  const responseListener = useRef<Notifications.EventSubscription | null>(null);

  // Load persisted theme preference on startup
  useEffect(() => {
    useThemeStore.getState().loadPreference();
  }, []);

  const { pageBg, colors } = useDynamicColors();

  // Kick off the Profile tab's data fetch as early as possible — right when we know
  // there's a signed-in user, well before the user could ever navigate to that tab —
  // so its module-level cache is already warm by the time they tap it and it never
  // has to show its loading fallback on the first visit of the app session.
  useEffect(() => {
    if (USE_LOCAL_DATA) {
      prefetchProfile();
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) prefetchProfile();
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (s && event === 'SIGNED_IN') prefetchProfile();
    });

    return () => subscription.unsubscribe();
  }, []);

  // Store this device's push token for the signed-in user (findings 14/15). Keyed on the user id,
  // so it runs on launch with a stored session and again after a fresh sign-in or account switch.
  const signedInUserId = session?.user.id;
  useEffect(() => {
    if (USE_LOCAL_DATA || !signedInUserId) return;
    getExpoPushToken().then((token) => {
      if (token) savePushToken(token);
    });
  }, [signedInUserId]);

  useEffect(() => {
    notificationListener.current = Notifications.addNotificationReceivedListener(() => {});

    responseListener.current = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data;
        if (!isUniEventsNotificationData(data)) return;
        // Ids come from an untrusted push payload: encode them so '/' or '..' can't change the route,
        // and skip dot-only ids, which encoding leaves unchanged (finding 10).
        const isRoutableId = (id?: string): id is string => !!id && !/^\.+$/.test(id);
        if (isRoutableId(data.eventId)) {
          router.push(`/event-details/${encodeURIComponent(data.eventId)}`);
        } else if (isRoutableId(data.associationId)) {
          router.push(`/association/${encodeURIComponent(data.associationId)}`);
        }
      }
    );

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, []);

  useEffect(() => {
    if (USE_LOCAL_DATA) return;
    if (session === undefined) return;

    const target = getAuthRedirect(segments as string[], !!session);
    if (target) router.replace(target);
  }, [session, segments]);

  const uniEventsTitleOptions = {
    title: 'Uni.Events',
    headerTitleStyle: { color: brand.lifeRed, fontWeight: '700' as const },
  };

  return (
    <QueryClientProvider client={queryClient}>
      <Stack
        screenOptions={{
          headerBackTitle: '',
          headerBackButtonDisplayMode: 'minimal',
          headerStyle: { backgroundColor: pageBg },
          headerTintColor: colors.onSurface,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="reset-password" options={{ title: 'Reset Password' }} />
        <Stack.Screen name="event-details/[id]/index" options={uniEventsTitleOptions} />
        <Stack.Screen name="event-details/[id]/attendees" options={{ title: 'Event Attendees' }} />
        <Stack.Screen name="event-details/[id]/map" options={{ title: 'Map', headerTransparent: true }} />
        <Stack.Screen name="association/[id]" options={uniEventsTitleOptions} />
        <Stack.Screen name="calendar/grid" options={{ title: 'Calendar' }} />
        <Stack.Screen name="profile/[userId]" options={{ title: 'Profile' }} />
        <Stack.Screen name="settings/index" options={{ title: 'Settings' }} />
        <Stack.Screen name="settings/manage-profile" options={{ title: 'Edit Profile' }} />
        <Stack.Screen name="settings/manage-friends" options={{ title: 'Friends' }} />
        <Stack.Screen name="settings/notifications" options={{ title: 'Notifications & Privacy' }} />
        <Stack.Screen name="settings/change-password" options={{ title: 'Password' }} />
        <Stack.Screen name="admin/index" options={{ title: 'Admin Console' }} />
        <Stack.Screen name="admin/[associationId]/index" options={{ title: 'Club' }} />
        <Stack.Screen name="admin/[associationId]/edit" options={{ title: 'Edit Club' }} />
        <Stack.Screen name="admin/[associationId]/events/index" options={{ title: 'Manage Events' }} />
        <Stack.Screen name="admin/[associationId]/events/add" options={{ title: 'Add New Event' }} />
        <Stack.Screen name="admin/[associationId]/events/[eventId]/edit" options={{ title: 'Edit Event' }} />
      </Stack>
    </QueryClientProvider>
  );
}
