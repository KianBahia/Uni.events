// Home tab — event feed with search, filter, enrolment-aware sorting, and pull-to-refresh.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { EventCard } from '../../src/ui/components/EventCard';
import { SearchBar } from '../../src/ui/components/SearchBar';
import { SubscriptionFilter } from '../../src/ui/components/SubscriptionFilter';
import { eventRepository, userRepository } from '../../src/model/db/repositoryFactory';
import { SubscriptionFilter as FilterValue } from '../../src/model/enums/SubscriptionFilter';
import { light, brand, spacing, typeScale } from '../../src/ui/theme';
import { Event } from '../../src/model/event/Event';

export default function HomeTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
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

  useEffect(() => { load(); }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const displayed = useMemo(() => {
    const q = query.toLowerCase();
    const matchesQuery = (e: Event) =>
      !q || e.title.toLowerCase().includes(q) || e.category.toLowerCase().includes(q);

    if (filter === FilterValue.All) {
      return events.filter(matchesQuery);
    }

    const all = events.filter(matchesQuery);
    const enrolled = all.filter((e) => enrolledEventIds.includes(e.id));
    const fromSubscribed = all.filter(
      (e) => !enrolledEventIds.includes(e.id) && subscribedAssociationIds.includes(e.association_id)
    );
    return [...enrolled, ...fromSubscribed];
  }, [events, query, filter, enrolledEventIds, subscribedAssociationIds]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + 80 },
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={brand.lifeRed} />
      }
    >
      <Text style={styles.brandTitle}>OnCampus</Text>

      <View style={styles.row}>
        <SearchBar value={query} onChangeText={setQuery} onClear={() => setQuery('')} placeholder="Search…" />
      </View>

      <View style={styles.row}>
        <SubscriptionFilter
          selected={filter}
          onSelect={setFilter}
          subscribedLabel="For You"
          allLabel="All Events"
        />
      </View>

      {displayed.map((event) => (
        <EventCard
          key={event.id}
          event={event}
          isEnrolled={enrolledEventIds.includes(event.id)}
          onPress={() => router.push(`/event-details/${event.id}`)}
        />
      ))}

      {displayed.length === 0 && (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            {filter === FilterValue.Subscribed
              ? 'No events from your clubs yet. Switch to "All Events" or subscribe to clubs.'
              : 'No events found'}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: brand.pageBackground },
  content: { gap: 0 },
  brandTitle: {
    ...typeScale.headlineSmall,
    fontWeight: '700',
    color: brand.lifeRed,
    marginHorizontal: spacing.base,
    marginBottom: spacing.md,
  },
  row: { marginHorizontal: spacing.base, marginBottom: spacing.md },
  empty: { alignItems: 'center', paddingTop: spacing['3xl'] },
  emptyText: { ...typeScale.bodyMedium, color: light.onSurfaceVariant, textAlign: 'center', marginHorizontal: spacing.xl },
});
