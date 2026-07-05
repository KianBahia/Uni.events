// Friends screen — mirrors FriendsScreen.kt
// Empty search: incoming-requests banner + "X Friends" 2-column grid.
// Non-empty search: horizontal Instagram-style result rows with per-user action button.
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SearchBar } from '../../src/ui/components/SearchBar';
import { useManageFriendsViewModel, FriendSearchResult } from '../../src/ui/hooks/useManageFriendsViewModel';
import { User } from '../../src/model/user/User';
import { FriendshipStatus } from '../../src/model/user/userRepository';
import { typeScale, spacing, useDynamicColors } from '../../src/ui/theme';

export default function ManageFriendsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, pageBg } = useDynamicColors();
  const {
    state,
    friends,
    friendCount,
    incomingRequests,
    query,
    setQuery,
    searchResults,
    sendRequest,
    acceptRequest,
    declineRequest,
    removeFriend,
  } = useManageFriendsViewModel();

  const navigateToProfile = (userId: string) => router.push(`/profile/${userId}`);

  const confirmRemove = (user: User) => {
    Alert.alert(`Remove ${user.display_name} as friend?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeFriend(user.id) },
    ]);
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

  const isSearching = query.trim().length > 0;

  return (
    <View style={[styles.root, { backgroundColor: pageBg }]}>
      <View style={styles.searchWrap}>
        <SearchBar value={query} onChangeText={setQuery} onClear={() => setQuery('')} placeholder="Search people" />
      </View>

      {isSearching ? (
        <FlatList
          key="search-list"
          data={searchResults}
          keyExtractor={(r) => r.user.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl, paddingTop: spacing.sm }}
          renderItem={({ item }) => (
            <SearchRow
              result={item}
              onPress={() => navigateToProfile(item.user.id)}
              onSendRequest={() => sendRequest(item.user.id)}
              onAccept={() => acceptRequest(item.user.id)}
              onDecline={() => declineRequest(item.user.id)}
              onRemove={() => confirmRemove(item.user)}
            />
          )}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: colors.onSurfaceVariant }]}>No users found</Text>
          }
        />
      ) : (
        <FlatList
          key="grid-list"
          data={friends}
          keyExtractor={(u) => u.id}
          numColumns={2}
          showsVerticalScrollIndicator={false}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={{
            paddingHorizontal: spacing.base,
            paddingBottom: insets.bottom + spacing.xl,
            paddingTop: spacing.sm,
          }}
          ListHeaderComponent={
            <>
              {incomingRequests.length > 0 && (
                <View style={styles.requestsSection}>
                  <Text style={[styles.sectionHeader, { color: colors.onSurfaceVariant }]}>
                    {incomingRequests.length === 1 ? 'Friend Request' : `${incomingRequests.length} Friend Requests`}
                  </Text>
                  {incomingRequests.map((u) => (
                    <IncomingRequestRow
                      key={u.id}
                      user={u}
                      onPress={() => navigateToProfile(u.id)}
                      onAccept={() => acceptRequest(u.id)}
                      onDecline={() => declineRequest(u.id)}
                    />
                  ))}
                </View>
              )}
              <Text style={[styles.sectionHeader, { color: colors.onSurfaceVariant }]}>
                {friendCount} {friendCount === 1 ? 'Friend' : 'Friends'}
              </Text>
            </>
          }
          renderItem={({ item }) => (
            <FriendTile
              user={item}
              onPress={() => navigateToProfile(item.id)}
              onRemove={() => confirmRemove(item)}
            />
          )}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: colors.onSurfaceVariant }]}>
              No friends yet — search above to add some
            </Text>
          }
        />
      )}
    </View>
  );
}

function FriendTile({ user, onPress, onRemove }: { user: User; onPress: () => void; onRemove: () => void }) {
  const { colors, cardBg } = useDynamicColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { backgroundColor: cardBg }, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.tileAvatar, { backgroundColor: colors.surfaceVariant }]}>
        <Ionicons name="person" size={32} color={colors.onSurfaceVariant} />
      </View>
      <Text style={[styles.tileName, { color: colors.onSurface }]} numberOfLines={1}>
        {user.display_name}
      </Text>
      <Pressable onPress={onRemove} hitSlop={6} style={[styles.pillButton, styles.tilePill]}>
        <Text style={styles.pillButtonText}>Friends</Text>
        <Ionicons name="chevron-down" size={12} color="#FFFFFF" />
      </Pressable>
    </Pressable>
  );
}

function IncomingRequestRow({
  user,
  onPress,
  onAccept,
  onDecline,
}: {
  user: User;
  onPress: () => void;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const { colors, cardBg } = useDynamicColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.rowShadow, { backgroundColor: cardBg }, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.row, { backgroundColor: cardBg }]}>
        <View style={[styles.avatar, { backgroundColor: colors.surfaceVariant }]}>
          <Ionicons name="person" size={22} color={colors.onSurfaceVariant} />
        </View>
        <Text style={[styles.name, { color: colors.onSurface }]} numberOfLines={1}>
          {user.display_name}
        </Text>
        <FriendActionButton
          status="pending_received"
          onSendRequest={() => {}}
          onAccept={onAccept}
          onDecline={onDecline}
          onRemove={() => {}}
        />
      </View>
    </Pressable>
  );
}

function SearchRow({
  result,
  onPress,
  onSendRequest,
  onAccept,
  onDecline,
  onRemove,
}: {
  result: FriendSearchResult;
  onPress: () => void;
  onSendRequest: () => void;
  onAccept: () => void;
  onDecline: () => void;
  onRemove: () => void;
}) {
  const { colors, cardBg } = useDynamicColors();
  const { user, status } = result;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.rowShadow, { backgroundColor: cardBg }, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.row, { backgroundColor: cardBg }]}>
        <View style={[styles.avatar, { backgroundColor: colors.surfaceVariant }]}>
          <Ionicons name="person" size={22} color={colors.onSurfaceVariant} />
        </View>
        <Text style={[styles.name, { color: colors.onSurface }]} numberOfLines={1}>
          {user.display_name}
        </Text>
        <FriendActionButton
          status={status}
          onSendRequest={onSendRequest}
          onAccept={onAccept}
          onDecline={onDecline}
          onRemove={onRemove}
        />
      </View>
    </Pressable>
  );
}

function FriendActionButton({
  status,
  onSendRequest,
  onAccept,
  onDecline,
  onRemove,
}: {
  status: FriendshipStatus;
  onSendRequest: () => void;
  onAccept: () => void;
  onDecline: () => void;
  onRemove: () => void;
}) {
  const { colors } = useDynamicColors();

  if (status === 'friends') {
    return (
      <Pressable onPress={onRemove} style={styles.pillButton}>
        <Text style={styles.pillButtonText}>Friends</Text>
        <Ionicons name="chevron-down" size={12} color="#FFFFFF" />
      </Pressable>
    );
  }

  if (status === 'pending_sent') {
    return (
      <View style={[styles.pillButton, styles.pillDisabled]}>
        <Text style={[styles.pillButtonText, { color: colors.onSurfaceVariant }]}>Requested</Text>
      </View>
    );
  }

  if (status === 'pending_received') {
    return (
      <View style={styles.requestActions}>
        <Pressable testID="decline-request-button" onPress={onDecline} hitSlop={6} style={styles.declineButton}>
          <Ionicons name="close" size={16} color={colors.onSurfaceVariant} />
        </Pressable>
        <Pressable onPress={onAccept} style={styles.acceptButton}>
          <Text style={styles.acceptButtonText}>Accept</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <Pressable onPress={onSendRequest} style={styles.addButton}>
      <Text style={styles.addButtonText}>Add Friend</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { ...typeScale.bodyMedium },

  searchWrap: { paddingHorizontal: spacing.base, paddingTop: spacing.md, paddingBottom: spacing.sm },

  sectionHeader: {
    ...typeScale.labelLarge,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  requestsSection: { marginBottom: spacing.md },

  // 2-column friends grid
  gridRow: { justifyContent: 'space-between' },
  tile: {
    width: '48%',
    borderRadius: 14,
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 3,
  },
  tileAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  tileName: {
    ...typeScale.bodyLarge,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  tilePill: { alignSelf: 'center' },

  // Search / request rows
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

  // Buttons
  pillButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#898989',
    borderRadius: 20,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    flexShrink: 0,
  },
  pillButtonText: {
    ...typeScale.labelSmall,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  pillDisabled: { backgroundColor: '#E5E5E5' },
  addButton: {
    backgroundColor: '#E92F31',
    borderRadius: 20,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    flexShrink: 0,
  },
  addButtonText: {
    ...typeScale.labelSmall,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  requestActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 0,
  },
  declineButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E5E5E5',
  },
  acceptButton: {
    backgroundColor: '#E92F31',
    borderRadius: 20,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  acceptButtonText: {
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
