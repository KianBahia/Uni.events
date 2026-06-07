// AttendeeList screen — mirrors AttendeeListScreen.kt
// Header title is set by the native stack ("Event Attendees").
// Friends shown first with blue "(Friend)" tag.
import { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SearchBar } from '../../../src/ui/components/SearchBar';
import { userRepositoryLocal } from '../../../src/model/user/userRepositoryLocal';
import { User, sortUsers } from '../../../src/model/user/User';
import { light, brand, typeScale, spacing } from '../../../src/ui/theme';

export default function AttendeeListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  const [attendees, setAttendees] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    Promise.all([
      userRepositoryLocal.getUsersEnrolledInEvent(id ?? ''),
      userRepositoryLocal.getCurrentUser(),
    ]).then(([list, user]) => {
      setAttendees(list);
      setCurrentUser(user);
    });
  }, [id]);

  const sorted = useMemo(
    () => (currentUser ? sortUsers(currentUser, attendees) : attendees),
    [attendees, currentUser]
  );

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return q ? sorted.filter((u) => u.name.toLowerCase().includes(q)) : sorted;
  }, [sorted, query]);

  const followingSet = new Set(currentUser?.following ?? []);

  return (
    <View style={[styles.root, { backgroundColor: brand.pageBackground }]}>
      <FlatList
        data={filtered}
        keyExtractor={(u) => u.id}
        ListHeaderComponent={
          <View style={styles.searchWrap}>
            <SearchBar value={query} onChangeText={setQuery} onClear={() => setQuery('')} />
          </View>
        }
        contentContainerStyle={[
          styles.list,
          { paddingBottom: insets.bottom + spacing.base },
        ]}
        renderItem={({ item }) => (
          <AttendeeRow user={item} isFriend={followingSet.has(item.id)} />
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>No attendees found</Text>
        }
      />
    </View>
  );
}

function AttendeeRow({ user, isFriend }: { user: User; isFriend: boolean }) {
  return (
    <View style={styles.row}>
      <Ionicons name="person-outline" size={22} color={light.onSurfaceVariant} />
      <Text style={[styles.name, isFriend && styles.friendName]}>{user.name}</Text>
      {isFriend && <Text style={styles.friendTag}>(Friend)</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  searchWrap: { paddingHorizontal: spacing.base, paddingBottom: spacing.md },
  list: { paddingTop: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: brand.cardBackground,
    borderRadius: 12,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    marginHorizontal: spacing.base,
    marginBottom: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  name: { ...typeScale.bodyLarge, color: light.onSurface, flex: 1 },
  friendName: { fontWeight: '700' },
  friendTag: { ...typeScale.bodySmall, color: light.primary },
  empty: {
    ...typeScale.bodyMedium,
    color: light.onSurfaceVariant,
    textAlign: 'center',
    marginTop: spacing['3xl'],
  },
});
