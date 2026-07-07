// Profile tab — BeReal-inspired own-profile screen: a stretchy square photo banner,
// a 3-column stat row (Friends / Clubs / Events Attended), Admin Console front and
// center for admins, an Add Friends + Edit pencil row, and a friends carousel.
import { useRef } from 'react';
import {
  Animated,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { brand, typeScale, spacing, useDynamicColors } from '../../src/ui/theme';
import { useProfileViewModel } from '../../src/ui/hooks/useProfileViewModel';
import SettingsButton from '../../src/ui/components/SettingsButton';
import { SettingsRow, SectionCard, styles as settingsStyles } from '../../src/ui/components/SettingsRow';
import { User } from '../../src/model/user/User';

function initialsFor(name: string): string {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || '?';
}

export default function ProfileTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { user, isLoading, isAdmin, friends, friendCount, clubCount, eventsAttendedCount } = useProfileViewModel();
  const { colors, pageBg } = useDynamicColors();
  const scrollY = useRef(new Animated.Value(0)).current;

  const BANNER = width;

  // Grows the banner by exactly the overscroll distance and shifts it up by the same
  // amount, so its top edge always stays pinned at y=0 — no gap ever opens above it,
  // and everything below (stats, carousel) lines up with zero seam. Both interpolations
  // must move in perfect lockstep, so this runs on the JS thread (no native driver) —
  // acceptable since it's one view, and it guarantees they never fall out of sync.
  const translateY = scrollY.interpolate({
    inputRange: [-1, 0],
    outputRange: [-1, 0],
    extrapolateLeft: 'extend',
    extrapolateRight: 'clamp',
  });
  const bannerHeight = scrollY.interpolate({
    inputRange: [-1, 0],
    outputRange: [BANNER + 1, BANNER],
    extrapolateLeft: 'extend',
    extrapolateRight: 'clamp',
  });

  const initials = initialsFor(user?.display_name ?? '');

  return (
    <Animated.ScrollView
      style={[styles.root, { backgroundColor: pageBg }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={Animated.event(
        [{ nativeEvent: { contentOffset: { y: scrollY } } }],
        { useNativeDriver: false }
      )}
    >
      {/* Square banner — name and gear are children of this same animated view, so
          they grow/shift together with it and can never drift outside the photo. */}
      <Animated.View style={[styles.bannerContainer, { width: BANNER, height: bannerHeight, transform: [{ translateY }] }]}>
        {user?.photo_url ? (
          <ExpoImage source={{ uri: user.photo_url }} style={styles.bannerImage} contentFit="cover" />
        ) : isLoading ? (
          // Data hasn't arrived yet (should be rare — the root layout prefetches this
          // as soon as the session is confirmed) — a neutral placeholder instead of the
          // colored initials fallback, which would otherwise misleadingly read as "this
          // user has no photo" while we're still finding out.
          <View style={[styles.bannerFallback, { backgroundColor: colors.surfaceVariant }]} />
        ) : (
          <View style={[styles.bannerFallback, { backgroundColor: brand.lifeRed }]}>
            <Text style={styles.bannerInitials}>{initials}</Text>
          </View>
        )}

        <View style={styles.nameOverlay} pointerEvents="none">
          <Text style={styles.bannerName} numberOfLines={1}>{user?.display_name}</Text>
        </View>

        <View style={[styles.gearWrap, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
          <SettingsButton onPress={() => router.push('/settings')} color="#FFFFFF" />
        </View>
      </Animated.View>

      {user && (
        <View style={styles.content}>
          {/* 3-column stat row */}
          <View style={styles.statRow}>
            <Pressable style={styles.statColumn} onPress={() => router.push('/settings/manage-friends')} hitSlop={4}>
              <Text style={[styles.statValue, { color: colors.onSurface }]} testID="stat-friends-value">{friendCount}</Text>
              <Text style={[styles.statLabel, { color: colors.onSurfaceVariant }]}>Friends</Text>
            </Pressable>
            <View style={styles.statColumn}>
              <Text style={[styles.statValue, { color: colors.onSurface }]} testID="stat-clubs-value">{clubCount}</Text>
              <Text style={[styles.statLabel, { color: colors.onSurfaceVariant }]}>Clubs</Text>
            </View>
            <View style={styles.statColumn}>
              <Text style={[styles.statValue, { color: colors.onSurface }]} testID="stat-events-value">{eventsAttendedCount}</Text>
              <Text style={[styles.statLabel, { color: colors.onSurfaceVariant }]}>Events Attended</Text>
            </View>
          </View>

          {/* Admin Console — kept front and center, directly above Add Friends */}
          {isAdmin && (
            <>
              <Text style={[settingsStyles.sectionLabel, { color: colors.onSurfaceVariant }]}>Admin</Text>
              <SectionCard>
                <SettingsRow
                  icon="terminal-outline"
                  label="Admin Console"
                  tint="#7C3AED"
                  onPress={() => router.push('/admin')}
                />
              </SectionCard>
            </>
          )}

          {/* Add Friends + Edit pencil */}
          <View style={styles.actionRow}>
            <Pressable
              style={({ pressed }) => [styles.addFriendsButton, pressed && { opacity: 0.85 }]}
              onPress={() => router.push('/settings/manage-friends')}
            >
              <Ionicons name="person-add-outline" size={18} color="#FFFFFF" />
              <Text style={styles.addFriendsLabel}>Add Friends</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="Edit Profile"
              style={({ pressed }) => [
                styles.pencilButton,
                { backgroundColor: colors.surfaceVariant },
                pressed && { opacity: 0.85 },
              ]}
              onPress={() => router.push('/settings/manage-profile')}
            >
              <Ionicons name="pencil-outline" size={18} color={colors.onSurface} />
            </Pressable>
          </View>

          {/* Friends carousel */}
          <Pressable onPress={() => router.push('/settings/manage-friends')} hitSlop={4}>
            <Text style={[settingsStyles.sectionLabel, { color: colors.onSurfaceVariant }]}>Friends</Text>
          </Pressable>
          {friends.length > 0 ? (
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={friends}
              keyExtractor={(f) => f.id}
              contentContainerStyle={styles.carousel}
              renderItem={({ item }) => (
                <FriendTile user={item} onPress={() => router.push(`/profile/${item.id}`)} />
              )}
            />
          ) : (
            <Text style={[styles.emptyFriends, { color: colors.onSurfaceVariant }]}>
              Add friends to see them here
            </Text>
          )}
        </View>
      )}
    </Animated.ScrollView>
  );
}

function FriendTile({ user, onPress }: { user: User; onPress: () => void }) {
  const { colors } = useDynamicColors();
  return (
    <Pressable style={styles.friendTile} onPress={onPress}>
      <View style={[styles.friendTileAvatar, { backgroundColor: colors.primaryContainer }]}>
        {user.photo_url ? (
          <ExpoImage source={{ uri: user.photo_url }} style={styles.friendTileImage} contentFit="cover" />
        ) : (
          <Text style={[styles.friendTileInitials, { color: colors.primary }]}>{initialsFor(user.display_name)}</Text>
        )}
      </View>
      <Text style={[styles.friendTileName, { color: colors.onSurface }]} numberOfLines={1}>{user.display_name}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  bannerContainer: {
    overflow: 'hidden',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  bannerImage: { width: '100%', height: '100%' },
  bannerFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerInitials: {
    ...typeScale.headlineLarge,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  nameOverlay: {
    position: 'absolute',
    bottom: spacing.base,
    left: spacing.base,
    right: spacing.base,
  },
  bannerName: {
    ...typeScale.headlineSmall,
    fontWeight: '700',
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  gearWrap: {
    position: 'absolute',
    right: spacing.base,
  },

  content: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.md,
  },

  statRow: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  statColumn: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    ...typeScale.titleLarge,
    fontWeight: '700',
  },
  statLabel: {
    ...typeScale.bodySmall,
    marginTop: 1,
  },

  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  addFriendsButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: brand.lifeRed,
    borderRadius: 14,
    paddingVertical: spacing.sm + 2,
  },
  addFriendsLabel: {
    ...typeScale.titleSmall,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  pencilButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  carousel: {
    gap: spacing.md,
    paddingBottom: spacing.xs,
  },
  friendTile: {
    width: 76,
    alignItems: 'center',
  },
  friendTileAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: spacing.xs,
  },
  friendTileImage: { width: 64, height: 64 },
  friendTileInitials: {
    ...typeScale.titleMedium,
    fontWeight: '700',
  },
  friendTileName: {
    ...typeScale.bodySmall,
    textAlign: 'center',
  },
  emptyFriends: {
    ...typeScale.bodyMedium,
    paddingVertical: spacing.md,
  },
});
