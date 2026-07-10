import { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { AssociationCard } from '../../src/ui/components/AssociationCard';
import { SearchBar } from '../../src/ui/components/SearchBar';
import { SubscriptionFilter } from '../../src/ui/components/SubscriptionFilter';
import { associationRepository, userRepository } from '../../src/model/db/repositoryFactory';
import { Association } from '../../src/model/association/Association';
import { SubscriptionFilter as FilterValue } from '../../src/model/enums/SubscriptionFilter';
import { brand, spacing, typeScale, useDynamicColors } from '../../src/ui/theme';

export default function AssociationsTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, pageBg } = useDynamicColors();
  const [associations, setAssociations] = useState<Association[]>([]);
  const [subscribedAssociationIds, setSubscribedAssociationIds] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterValue>(FilterValue.All);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [allAssociations, user] = await Promise.all([
      associationRepository.getAllAssociations(),
      userRepository.getCurrentUser(),
    ]);
    setAssociations(allAssociations);
    if (user) {
      const subscribed = await userRepository.getSubscribedAssociationIds(user.id);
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
    let list = associations.filter(
      (a) => !q || a.name.toLowerCase().includes(q) || a.description.toLowerCase().includes(q)
    );
    if (filter === FilterValue.Subscribed) {
      list = list.filter((a) => subscribedAssociationIds.includes(a.id));
    }
    return list;
  }, [associations, query, filter, subscribedAssociationIds]);

  return (
    <View style={[styles.root, { backgroundColor: pageBg }]}>
      {/* Fixed header — never scrolls */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm, backgroundColor: pageBg }]}>
        <Text style={styles.brandTitle}>Uni.Events</Text>
        <SearchBar value={query} onChangeText={setQuery} onClear={() => setQuery('')} />
        <SubscriptionFilter
          selected={filter}
          onSelect={setFilter}
          subscribedLabel="Subscribed"
          allLabel="All Clubs"
        />
      </View>

      {/* Scrollable card list with pull-to-refresh */}
      <FlatList
        data={displayed}
        keyExtractor={(a) => a.id}
        renderItem={({ item }) => (
          <AssociationCard
            association={item}
            onPress={() => router.push(`/association/${item.id}`)}
          />
        )}
        contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={brand.lifeRed} />
        }
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.onSurfaceVariant }]}>
            {filter === FilterValue.Subscribed
              ? 'No subscribed clubs yet. Switch to "All Clubs" to discover and subscribe.'
              : 'No clubs found'}
          </Text>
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
  empty: {
    ...typeScale.bodyMedium,
    textAlign: 'center',
    marginTop: spacing['3xl'],
    marginHorizontal: spacing.xl,
  },
});
