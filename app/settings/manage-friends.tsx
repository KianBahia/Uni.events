// Manage Friends screen — mirrors ManageFriendsScreen.kt
// Sorted: people you follow first (with green badge), then everyone else alphabetically.
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SearchBar } from '../../src/ui/components/SearchBar';
import { useManageFriendsViewModel } from '../../src/ui/hooks/useManageFriendsViewModel';
import { User } from '../../src/model/user/User';
import { light, brand, typeScale, spacing } from '../../src/ui/theme';

export default function ManageFriendsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { state, users, query, setQuery, followingUserIds } = useManageFriendsViewModel();

  const navigateToProfile = (userId: string) => {
    router.push(`/profile/${userId}`);
  };

  if (state.status === 'loading') {
    return (
      <View style={[styles.center, { backgroundColor: brand.pageBackground }]}>
        <ActivityIndicator size="large" color={light.primary} />
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={[styles.center, { backgroundColor: brand.pageBackground }]}>
        <Text style={styles.errorText}>{state.message}</Text>
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: brand.pageBackground }}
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
        <Text style={styles.empty}>No users found</Text>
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
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.rowShadow, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.row}>
        {/* Avatar circle */}
        <View style={[styles.avatar, isFollowing && styles.avatarFollowing]}>
          <Ionicons
            name="person"
            size={22}
            color={isFollowing ? light.primary : light.onSurfaceVariant}
          />
        </View>

        {/* Name */}
        <Text style={[styles.name, isFollowing && styles.nameFollowing]}>{user.display_name}</Text>

        {/* Following badge */}
        {isFollowing && (
          <View style={styles.followingBadge}>
            <Ionicons name="checkmark" size={12} color="#FFFFFF" />
            <Text style={styles.followingText}>Following</Text>
          </View>
        )}

        <Ionicons name="chevron-forward" size={16} color={light.onSurfaceVariant} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { ...typeScale.bodyMedium, color: light.error },

  searchWrap: { paddingHorizontal: spacing.base, paddingBottom: spacing.sm },

  rowShadow: {
    backgroundColor: brand.cardBackground,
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
    backgroundColor: brand.cardBackground,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: light.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarFollowing: {
    backgroundColor: light.primaryContainer,
  },
  name: {
    ...typeScale.bodyLarge,
    color: light.onSurface,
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
    color: light.onSurfaceVariant,
    textAlign: 'center',
    paddingTop: spacing['3xl'],
  },
});
