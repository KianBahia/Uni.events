// Manage Friends screen — mirrors ManageFriendsScreen.kt
// Sorted: people you follow first (with green badge), then everyone else alphabetically.
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SearchBar } from '../../src/ui/components/SearchBar';
import { useManageFriendsViewModel } from '../../src/ui/hooks/useManageFriendsViewModel';
import { User } from '../../src/model/user/User';
import { brand, typeScale, spacing, useDynamicColors } from '../../src/ui/theme';

export default function ManageFriendsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, pageBg, cardBg } = useDynamicColors();
  const { state, users, query, setQuery, followingUserIds } = useManageFriendsViewModel();

  const navigateToProfile = (userId: string) => {
    router.push(`/profile/${userId}`);
  };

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

  return (
    <FlatList
      style={{ backgroundColor: pageBg }}
      data={users}
      keyExtractor={(u) => u.id}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        <View style={styles.searchWrap}>
          <SearchBar value={query} onChangeText={setQuery} onClear={() => setQuery('')} />
        </View>
      }
      contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl, paddingTop: spacing.md }}
      renderItem={({ item }) => (
        <UserRow
          user={item}
          isFollowing={followingUserIds.includes(item.id)}
          onPress={() => navigateToProfile(item.id)}
        />
      )}
      ListEmptyComponent={
        <Text style={[styles.empty, { color: colors.onSurfaceVariant }]}>No users found</Text>
      }
    />
  );
}

function UserRow({
  user,
  isFollowing,
  onPress,
}: {
  user: User;
  isFollowing: boolean;
  onPress: () => void;
}) {
  const { colors, cardBg } = useDynamicColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.rowShadow, { backgroundColor: cardBg }, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.row, { backgroundColor: cardBg }]}>
        {/* Avatar circle */}
        <View style={[
          styles.avatar,
          { backgroundColor: isFollowing ? colors.primaryContainer : colors.surfaceVariant },
        ]}>
          <Ionicons
            name="person"
            size={22}
            color={isFollowing ? colors.primary : colors.onSurfaceVariant}
          />
        </View>

        {/* Name */}
        <Text style={[styles.name, { color: colors.onSurface }, isFollowing && styles.nameFollowing]}>
          {user.display_name}
        </Text>

        {/* Following badge */}
        {isFollowing && (
          <View style={styles.followingBadge}>
            <Ionicons name="checkmark" size={12} color="#FFFFFF" />
            <Text style={styles.followingText}>Following</Text>
          </View>
        )}

        <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceVariant} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { ...typeScale.bodyMedium },

  searchWrap: { paddingHorizontal: spacing.base, paddingBottom: spacing.sm },

  rowShadow: {
    borderRadius: 14,
    marginHorizontal: spacing.base,
    marginBottom: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    overflow: 'hidden',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  name: {
    ...typeScale.bodyLarge,
    flex: 1,
  },
  nameFollowing: { fontWeight: '600' },
  followingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: brand.enrolled,
    borderRadius: 20,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    flexShrink: 0,
  },
  followingText: {
    ...typeScale.labelSmall,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  empty: {
    ...typeScale.bodyMedium,
    textAlign: 'center',
    paddingTop: spacing['3xl'],
  },
});
