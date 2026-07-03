// Public Profile screen — mirrors PublicProfileScreen.kt
// Shows another user's avatar and name with a Follow / Unfollow button.
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePublicProfileViewModel } from '../../src/ui/hooks/usePublicProfileViewModel';
import { ActionButton } from '../../src/ui/components/SubmitButton';
import { brand, typeScale, spacing, useDynamicColors } from '../../src/ui/theme';

export default function PublicProfileScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const insets = useSafeAreaInsets();
  const { colors, pageBg } = useDynamicColors();
  const { state, isFollowing, toggleFollow } = usePublicProfileViewModel(userId ?? '');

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

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: pageBg, paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl },
      ]}
    >
      {/* Avatar */}
      <View style={styles.avatarWrap}>
        {user.photo_url ? (
          <Image source={{ uri: user.photo_url }} style={styles.avatar} contentFit="cover" />
        ) : (
          <View style={[styles.avatarPlaceholder, { backgroundColor: colors.surfaceVariant }]}>
            <Ionicons name="person" size={56} color={colors.onSurfaceVariant} />
          </View>
        )}

        {/* Following ring */}
        {isFollowing && <View style={styles.followingRing} />}
      </View>

      {/* Name */}
      <Text style={[styles.name, { color: colors.onSurface }]}>{user.display_name}</Text>

      {/* Following label */}
      {isFollowing && (
        <View style={styles.followingBadge}>
          <Ionicons name="checkmark-circle" size={14} color={brand.enrolled} />
          <Text style={styles.followingText}>Following</Text>
        </View>
      )}

      {/* Follow / Unfollow button */}
      <View style={styles.buttonWrap}>
        <ActionButton
          label={isFollowing ? 'Unfollow' : 'Follow'}
          variant={isFollowing ? 'done' : 'primary'}
          onPress={toggleFollow}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { ...typeScale.bodyMedium },

  avatarWrap: { position: 'relative', marginBottom: spacing.lg },
  avatar: { width: 120, height: 120, borderRadius: 60 },
  avatarPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followingRing: {
    position: 'absolute',
    top: -3,
    left: -3,
    right: -3,
    bottom: -3,
    borderRadius: 66,
    borderWidth: 3,
    borderColor: brand.enrolled,
  },

  name: {
    ...typeScale.headlineMedium,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },

  followingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xl,
  },
  followingText: {
    ...typeScale.bodyMedium,
    color: brand.enrolled,
    fontWeight: '600',
  },

  buttonWrap: {
    width: '100%',
    marginTop: spacing.xl,
  },
});
