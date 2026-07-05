// Attendee list for an event — total count is visible to everyone, but only
// friends are listed individually; everyone else collapses into a single "+N others" line.
import { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SearchBar } from '../../../src/ui/components/SearchBar';
import { userRepository } from '../../../src/model/db/repositoryFactory';
import { User } from '../../../src/model/user/User';
import { typeScale, spacing, useDynamicColors } from '../../../src/ui/theme';

function initialsFor(name: string): string {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || '?';
}

export default function AttendeeListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { colors, pageBg, cardBg } = useDynamicColors();

  const [attendees, setAttendees] = useState<User[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [friendIds, setFriendIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');

  useEffect(() => {
    (async () => {
      const [list, currentUser] = await Promise.all([
        userRepository.getUsersEnrolledInEvent(id ?? ''),
        userRepository.getCurrentUser(),
      ]);
      setAttendees(list);
      setCurrentUserId(currentUser?.id ?? null);
      if (currentUser) {
        const friends = await userRepository.getFriends(currentUser.id);
        setFriendIds(new Set(friends.map((f) => f.id)));
      }
    })();
  }, [id]);

  const friendAttendees = useMemo(
    () =>
      attendees
        .filter((u) => friendIds.has(u.id) && u.id !== currentUserId)
        .sort((a, b) => a.display_name.localeCompare(b.display_name)),
    [attendees, friendIds, currentUserId]
  );
  const otherCount = attendees.length - friendAttendees.length;

  const isSearching = query.trim().length > 0;
  const filteredFriends = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return friendAttendees;
    return friendAttendees.filter((u) => u.display_name.toLowerCase().includes(q));
  }, [friendAttendees, query]);

  return (
    <View style={[styles.root, { backgroundColor: pageBg }]}>
      <FlatList
        data={filteredFriends}
        keyExtractor={(u) => u.id}
        ListHeaderComponent={
          <>
            <Text style={[styles.countHeader, { color: colors.onSurfaceVariant }]}>
              {attendees.length} {attendees.length === 1 ? 'Attendee' : 'Attendees'}
            </Text>
            <View style={styles.searchWrap}>
              <SearchBar value={query} onChangeText={setQuery} onClear={() => setQuery('')} placeholder="Search your friends" />
            </View>
            {friendAttendees.length > 0 && (
              <Text style={[styles.sectionLabel, { color: colors.onSurfaceVariant }]}>
                {isSearching ? 'Results' : 'Friends Going'}
              </Text>
            )}
          </>
        }
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + spacing.base }]}
        renderItem={({ item }) => <FriendAttendeeRow user={item} cardBg={cardBg} colors={colors} />}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.onSurfaceVariant }]}>
            {isSearching ? 'No friends match your search' : 'None of your friends are going yet'}
          </Text>
        }
        ListFooterComponent={
          !isSearching && otherCount > 0 ? (
            <View style={[styles.othersRow, { backgroundColor: cardBg }]}>
              <View style={[styles.othersIcon, { backgroundColor: colors.surfaceVariant }]}>
                <Ionicons name="people" size={18} color={colors.onSurfaceVariant} />
              </View>
              <Text style={[styles.othersText, { color: colors.onSurface }]}>
                +{otherCount} other{otherCount === 1 ? '' : 's'} attending
              </Text>
            </View>
          ) : null
        }
      />
    </View>
  );
}

function FriendAttendeeRow({
  user,
  cardBg,
  colors,
}: {
  user: User;
  cardBg: string;
  colors: ReturnType<typeof useDynamicColors>['colors'];
}) {
  return (
    <View style={[styles.row, { backgroundColor: cardBg }]}>
      <View style={[styles.avatar, { backgroundColor: colors.primaryContainer }]}>
        <Text style={[styles.avatarText, { color: colors.primary }]}>{initialsFor(user.display_name)}</Text>
      </View>
      <Text style={[styles.name, { color: colors.onSurface }]} numberOfLines={1}>{user.display_name}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  countHeader: {
    ...typeScale.labelLarge,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: spacing.base,
    paddingTop: spacing.md,
  },
  searchWrap: { paddingHorizontal: spacing.base, paddingTop: spacing.sm, paddingBottom: spacing.md },
  sectionLabel: {
    ...typeScale.labelLarge,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: spacing.base,
    marginBottom: spacing.sm,
  },
  list: { paddingTop: spacing.sm },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    borderRadius: 12,
    paddingHorizontal: spacing.base, paddingVertical: spacing.sm + 2,
    marginHorizontal: spacing.base, marginBottom: spacing.sm,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  avatar: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  avatarText: { ...typeScale.labelLarge, fontWeight: '700' },
  name: { ...typeScale.bodyLarge, flex: 1 },
  othersRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    borderRadius: 12,
    paddingHorizontal: spacing.base, paddingVertical: spacing.sm + 2,
    marginHorizontal: spacing.base, marginTop: spacing.sm,
  },
  othersIcon: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  othersText: { ...typeScale.bodyMedium, fontWeight: '500' },
  empty: { ...typeScale.bodyMedium, textAlign: 'center', marginTop: spacing.xl },
});
