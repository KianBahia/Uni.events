// Attendee list for an event — friends (followed users) shown first with a tag.
import { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SearchBar } from '../../../src/ui/components/SearchBar';
import { userRepository } from '../../../src/model/db/repositoryFactory';
import { User, sortUsers } from '../../../src/model/user/User';
import { typeScale, spacing, useDynamicColors } from '../../../src/ui/theme';

export default function AttendeeListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { colors, pageBg, cardBg } = useDynamicColors();

  const [attendees, setAttendees] = useState<User[]>([]);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    (async () => {
      const [list, currentUser] = await Promise.all([
        userRepository.getUsersEnrolledInEvent(id ?? ''),
        userRepository.getCurrentUser(),
      ])
      setAttendees(list)
      if (currentUser) {
        const ids = await userRepository.getFollowingUserIds(currentUser.id)
        setFollowingIds(ids)
      }
    })()
  }, [id])

  const sorted = useMemo(() => sortUsers(followingIds, attendees), [followingIds, attendees])

  const filtered = useMemo(() => {
    const q = query.toLowerCase()
    return q ? sorted.filter((u) => u.display_name.toLowerCase().includes(q)) : sorted
  }, [sorted, query])

  const followingSet = new Set(followingIds)

  return (
    <View style={[styles.root, { backgroundColor: pageBg }]}>
      <FlatList
        data={filtered}
        keyExtractor={(u) => u.id}
        ListHeaderComponent={
          <View style={styles.searchWrap}>
            <SearchBar value={query} onChangeText={setQuery} onClear={() => setQuery('')} />
          </View>
        }
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + spacing.base }]}
        renderItem={({ item }) => (
          <AttendeeRow user={item} isFriend={followingSet.has(item.id)} cardBg={cardBg} colors={colors} />
        )}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.onSurfaceVariant }]}>No attendees found</Text>
        }
      />
    </View>
  );
}

function AttendeeRow({ user, isFriend, cardBg, colors }: { user: User; isFriend: boolean; cardBg: string; colors: any }) {
  return (
    <View style={[styles.row, { backgroundColor: cardBg }]}>
      <Ionicons name="person-outline" size={22} color={colors.onSurfaceVariant} />
      <Text style={[styles.name, { color: colors.onSurface }, isFriend && styles.friendName]}>{user.display_name}</Text>
      {isFriend && <Text style={[styles.friendTag, { color: colors.primary }]}>(Friend)</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  searchWrap: { paddingHorizontal: spacing.base, paddingBottom: spacing.md },
  list: { paddingTop: spacing.md },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    borderRadius: 12,
    paddingHorizontal: spacing.base, paddingVertical: spacing.md,
    marginHorizontal: spacing.base, marginBottom: spacing.sm,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  name: { ...typeScale.bodyLarge, flex: 1 },
  friendName: { fontWeight: '700' },
  friendTag: { ...typeScale.bodySmall },
  empty: { ...typeScale.bodyMedium, textAlign: 'center', marginTop: spacing['3xl'] },
});
