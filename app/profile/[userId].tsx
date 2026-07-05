// Public Profile screen — mirrors PublicProfileScreen.kt
// Shows another user's avatar, name, mutual friend count, a 4-state friend button,
// and a friends-only "Upcoming Events" section (locked placeholder otherwise).
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePublicProfileViewModel } from '../../src/ui/hooks/usePublicProfileViewModel';
import { ActionButton } from '../../src/ui/components/SubmitButton';
import { CompactEventCard } from '../../src/ui/components/EventCard';
import { FriendshipStatus } from '../../src/model/user/userRepository';
import { typeScale, spacing, useDynamicColors } from '../../src/ui/theme';

export default function PublicProfileScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, pageBg } = useDynamicColors();
  const {
    state,
    isSelf,
    friendshipStatus,
    mutualFriendsCount,
    upcomingEvents,
    sendRequest,
    acceptRequest,
    declineRequest,
    removeFriend,
  } = usePublicProfileViewModel(userId ?? '');

  if (state.status === 'loading') {
    return (
      <View style={[styles.center, { backgroundColor: pageBg }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={[styles.center, { backgroundColor: pageBg }]}>
        <Text style={[styles.errorText, { color: colors.error }]}>{state.message}</Text>
      </View>
    );
  }

  const { user } = state;
  const showEvents = isSelf || friendshipStatus === 'friends';

  const confirmRemove = () => {
    Alert.alert(`Remove ${user.display_name} as friend?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeFriend() },
    ]);
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: pageBg }]}
      contentContainerStyle={{
        paddingTop: insets.top + spacing.xl,
        paddingBottom: insets.bottom + spacing.xl,
        paddingHorizontal: spacing.xl,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Avatar + name */}
      <View style={styles.header}>
        {user.photo_url ? (
          <Image source={{ uri: user.photo_url }} style={styles.avatar} contentFit="cover" />
        ) : (
          <View style={[styles.avatarPlaceholder, { backgroundColor: colors.surfaceVariant }]}>
            <Ionicons name="person" size={56} color={colors.onSurfaceVariant} />
          </View>
        )}
        <Text style={[styles.name, { color: colors.onSurface }]}>{user.display_name}</Text>
        {!isSelf && (
          <Text style={[styles.mutual, { color: colors.onSurfaceVariant }]}>
            {mutualFriendsCount} mutual friend{mutualFriendsCount === 1 ? '' : 's'}
          </Text>
        )}
      </View>

      {/* 4-state friend button */}
      {!isSelf && (
        <View style={styles.buttonWrap}>
          <FriendButton
            status={friendshipStatus}
            onAdd={sendRequest}
            onAccept={acceptRequest}
            onDecline={declineRequest}
            onRemove={confirmRemove}
          />
        </View>
      )}

      {/* Upcoming events */}
      <View style={styles.eventsSection}>
        <Text style={[styles.sectionHeader, { color: colors.onSurfaceVariant }]}>Upcoming Events</Text>
        {showEvents ? (
          upcomingEvents.length > 0 ? (
            upcomingEvents.map((event) => (
              <CompactEventCard
                key={event.id}
                event={event}
                isEnrolled
                onPress={() => router.push(`/event-details/${event.id}`)}
              />
            ))
          ) : (
            <Text style={[styles.emptyEvents, { color: colors.onSurfaceVariant }]}>No upcoming events</Text>
          )
        ) : (
          <View style={[styles.lockedPlaceholder, { backgroundColor: colors.surfaceVariant }]}>
            <Ionicons name="lock-closed-outline" size={22} color={colors.onSurfaceVariant} />
            <Text style={[styles.lockedText, { color: colors.onSurfaceVariant }]}>
              Add as a friend to see upcoming events
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function FriendButton({
  status,
  onAdd,
  onAccept,
  onDecline,
  onRemove,
}: {
  status: FriendshipStatus;
  onAdd: () => void;
  onAccept: () => void;
  onDecline: () => void;
  onRemove: () => void;
}) {
  const { colors } = useDynamicColors();

  if (status === 'friends') {
    return <ActionButton label="Friends ▾" variant="done" onPress={onRemove} />;
  }

  if (status === 'pending_sent') {
    return <ActionButton label="Requested" variant="done" disabled onPress={() => {}} />;
  }

  if (status === 'pending_received') {
    return (
      <View style={{ gap: spacing.sm }}>
        <ActionButton label="Accept Request" variant="primary" onPress={onAccept} />
        <Pressable onPress={onDecline} style={styles.declineLink}>
          <Text style={[styles.declineLinkText, { color: colors.onSurfaceVariant }]}>Decline</Text>
        </Pressable>
      </View>
    );
  }

  return <ActionButton label="Add Friend" variant="primary" onPress={onAdd} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { ...typeScale.bodyMedium },

  header: { alignItems: 'center' },
  avatar: { width: 120, height: 120, borderRadius: 60, marginBottom: spacing.lg },
  avatarPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },

  name: {
    ...typeScale.headlineMedium,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  mutual: {
    ...typeScale.bodyMedium,
    marginBottom: spacing.sm,
  },

  buttonWrap: {
    width: '100%',
    marginTop: spacing.lg,
  },
  declineLink: {
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  declineLinkText: {
    ...typeScale.bodyMedium,
    fontWeight: '500',
  },

  eventsSection: {
    width: '100%',
    marginTop: spacing['3xl'],
  },
  sectionHeader: {
    ...typeScale.labelLarge,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: spacing.md,
  },
  emptyEvents: {
    ...typeScale.bodyMedium,
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
  lockedPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: 14,
    paddingVertical: spacing['3xl'],
    paddingHorizontal: spacing.lg,
  },
  lockedText: {
    ...typeScale.bodyMedium,
    textAlign: 'center',
  },
});
