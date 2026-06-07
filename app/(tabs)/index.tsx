// Home tab — event feed with search, filter, and enrolment-aware sorting.
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { EventCard } from '../../src/ui/components/EventCard';
import { SearchBar } from '../../src/ui/components/SearchBar';
import { SubscriptionFilter } from '../../src/ui/components/SubscriptionFilter';
import { eventRepositoryLocal } from '../../src/model/event/eventRepositoryLocal';
import { SubscriptionFilter as FilterValue } from '../../src/model/enums/SubscriptionFilter';
import { useUserStore } from '../../src/model/store/userStore';
import { light, brand, spacing, typeScale } from '../../src/ui/theme';
import { Event } from '../../src/model/event/Event';

export default function HomeTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [events, setEvents] = useState<Event[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterValue>(FilterValue.Subscribed);
  const { enrolledEventIds, subscribedAssociationIds } = useUserStore();

  useEffect(() => {
    eventRepositoryLocal.getAllEvents().then(setEvents);
  }, []);

  const displayed = useMemo(() => {
    const q = query.toLowerCase();
    const matchesQuery = (e: Event) =>
      !q ||
      e.title.toLowerCase().includes(q) ||
      e.association.name.toLowerCase().includes(q);

    if (filter === FilterValue.All) {
      return events.filter(matchesQuery);
    }

    // "For You":
    //   1. Events the user is enrolled in (pinned at top)
    //   2. Events from associations the user subscribes to (not yet enrolled)
    // Events from unsubscribed associations are hidden.
    const all = events.filter(matchesQuery);
    const enrolled = all.filter((e) => enrolledEventIds.includes(e.id));
    const fromSubscribed = all.filter(
      (e) =>
        !enrolledEventIds.includes(e.id) &&
        subscribedAssociationIds.includes(e.association.id)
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
              ? 'No events from your clubs yet. Subscribe to clubs in the Clubs tab.'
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
  emptyText: { ...typeScale.bodyMedium, color: light.onSurfaceVariant },
});
