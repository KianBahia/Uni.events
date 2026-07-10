import { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { EventCard } from '../../src/ui/components/EventCard';
import { SearchBar } from '../../src/ui/components/SearchBar';
import { SubscriptionFilter } from '../../src/ui/components/SubscriptionFilter';
import { eventRepository, userRepository } from '../../src/model/db/repositoryFactory';
import { SubscriptionFilter as FilterValue } from '../../src/model/enums/SubscriptionFilter';
import { brand, spacing, typeScale, useDynamicColors } from '../../src/ui/theme';
import { Event } from '../../src/model/event/Event';

export default function HomeTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, pageBg } = useDynamicColors();
  const [events, setEvents] = useState<Event[]>([]);
  const [enrolledEventIds, setEnrolledEventIds] = useState<string[]>([]);
  const [subscribedAssociationIds, setSubscribedAssociationIds] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterValue>(FilterValue.All);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [allEvents, user] = await Promise.all([
      eventRepository.getAllEvents(),
      userRepository.getCurrentUser(),
    ]);
    setEvents(allEvents);
    if (user) {
      const [enrolled, subscribed] = await Promise.all([
        userRepository.getEnrolledEventIds(user.id),
        userRepository.getSubscribedAssociationIds(user.id),
      ]);
      setEnrolledEventIds(enrolled);
      setSubscribedAssociationIds(subscribed);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const displayed = useMemo(() => {
    const q = query.toLowerCase();
    const matchesQuery = (e: Event) =>
      !q || e.title.toLowerCase().includes(q) || e.category.toLowerCase().includes(q);
    if (filter === FilterValue.All) return events.filter(matchesQuery);
    const all = events.filter(matchesQuery);
    const enrolled = all.filter((e) => enrolledEventIds.includes(e.id));
    const fromSubscribed = all.filter(
      (e) => !enrolledEventIds.includes(e.id) && subscribedAssociationIds.includes(e.association_id)
    );
    return [...enrolled, ...fromSubscribed];
  }, [events, query, filter, enrolledEventIds, subscribedAssociationIds]);

  return (
    <View style={[styles.root, { backgroundColor: pageBg }]}>
      {/* Fixed header — never scrolls */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm, backgroundColor: pageBg }]}>
        <Text style={styles.brandTitle}>Uni.Events</Text>
        <View style={styles.headerRow}>
          <SearchBar value={query} onChangeText={setQuery} onClear={() => setQuery('')} placeholder="Search…" />
        </View>
        <SubscriptionFilter
          selected={filter}
          onSelect={setFilter}
          subscribedLabel="For You"
          allLabel="All Events"
        />
      </View>

      {/* Scrollable card list with pull-to-refresh */}
      <FlatList
        data={displayed}
        keyExtractor={(e) => e.id}
        renderItem={({ item }) => (
          <EventCard
            event={item}
            isEnrolled={enrolledEventIds.includes(item.id)}
            onPress={() => router.push(`/event-details/${item.id}`)}
          />
        )}
        contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={brand.lifeRed} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={[styles.emptyText, { color: colors.onSurfaceVariant }]}>
              {filter === FilterValue.Subscribed
                ? 'No events from your clubs yet. Switch to "All Events" or subscribe to clubs.'
                : 'No events found'}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  brandTitle: {
    ...typeScale.headlineSmall,
    fontWeight: '700',
    color: brand.lifeRed,
  },
  headerRow: {},
  empty: { alignItems: 'center', paddingTop: spacing['3xl'] },
  emptyText: {
    ...typeScale.bodyMedium,
    textAlign: 'center',
    marginHorizontal: spacing.xl,
  },
});
