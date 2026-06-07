import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '../src/i18n';
import '../global.css';

const queryClient = new QueryClient();

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <Stack
        screenOptions={{
          // Show only the back chevron — no "Back" label, no previous screen title
          headerBackTitle: '',
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="event-details/[id]/index" options={{ title: 'Event Details' }} />
        <Stack.Screen name="event-details/[id]/attendees" options={{ title: 'Event Attendees' }} />
        <Stack.Screen name="event-details/[id]/map" options={{ title: 'Map', headerTransparent: true }} />
        <Stack.Screen name="association/[id]" options={{ title: 'Association' }} />
        <Stack.Screen name="calendar/grid" options={{ title: 'Calendar' }} />
        <Stack.Screen name="profile/[userId]" options={{ title: 'Profile' }} />
        <Stack.Screen name="settings/manage-profile" options={{ title: 'Manage Profile' }} />
        <Stack.Screen name="settings/manage-friends" options={{ title: 'Manage Friends' }} />
        <Stack.Screen name="admin/index" options={{ title: 'Select Association' }} />
        <Stack.Screen name="admin/[associationId]/index" options={{ title: 'Association Admin' }} />
        <Stack.Screen name="admin/[associationId]/edit" options={{ title: 'Edit Association' }} />
        <Stack.Screen name="admin/[associationId]/events/index" options={{ title: 'Manage Events' }} />
        <Stack.Screen name="admin/[associationId]/events/add" options={{ title: 'Add Event' }} />
        <Stack.Screen name="admin/[associationId]/events/[eventId]/edit" options={{ title: 'Edit Event' }} />
      </Stack>
    </QueryClientProvider>
  );
}
