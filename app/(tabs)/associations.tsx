// Associations tab — shows AssociationCards with pull-to-refresh.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { AssociationCard } from '../../src/ui/components/AssociationCard';
import { SearchBar } from '../../src/ui/components/SearchBar';
import { SubscriptionFilter } from '../../src/ui/components/SubscriptionFilter';
import { associationRepository, userRepository } from '../../src/model/db/repositoryFactory';
import { Association } from '../../src/model/association/Association';
import { SubscriptionFilter as FilterValue } from '../../src/model/enums/SubscriptionFilter';
import { light, brand, spacing, typeScale } from '../../src/ui/theme';

export default function AssociationsTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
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

  useEffect(() => { load(); }, [load]);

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
        <SearchBar value={query} onChangeText={setQuery} onClear={() => setQuery('')} />
      </View>

      <View style={styles.row}>
        <SubscriptionFilter
          selected={filter}
          onSelect={setFilter}
          subscribedLabel="Subscribed"
          allLabel="All Clubs"
        />
      </View>

      {displayed.length === 0 && filter === FilterValue.Subscribed && (
        <Text style={styles.empty}>
          No subscribed clubs yet. Switch to "All Clubs" to discover and subscribe.
        </Text>
      )}

      {displayed.map((a) => (
        <AssociationCard
          key={a.id}
          association={a}
          onPress={() => router.push(`/association/${a.id}`)}
        />
      ))}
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
  empty: {
    ...typeScale.bodyMedium,
    color: light.onSurfaceVariant,
    textAlign: 'center',
    marginTop: spacing['3xl'],
    marginHorizontal: spacing.xl,
  },
});
