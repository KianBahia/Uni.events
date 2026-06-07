// Associations tab — shows AssociationCards with mock data.
// Full AssociationBrowserScreen implementation comes in the next per-screen session.
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { AssociationCard } from '../../src/ui/components/AssociationCard';
import { SearchBar } from '../../src/ui/components/SearchBar';
import { SubscriptionFilter } from '../../src/ui/components/SubscriptionFilter';
import { associationRepositoryLocal } from '../../src/model/association/associationRepositoryLocal';
import { Association } from '../../src/model/association/Association';
import { SubscriptionFilter as FilterValue } from '../../src/model/enums/SubscriptionFilter';
import { useUserStore } from '../../src/model/store/userStore';
import { light, brand, spacing, typeScale } from '../../src/ui/theme';

export default function AssociationsTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [associations, setAssociations] = useState<Association[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterValue>(FilterValue.Subscribed);
  const { subscribedAssociationIds } = useUserStore();

  useEffect(() => {
    associationRepositoryLocal.getAllAssociations().then(setAssociations);
  }, []);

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
  container: {
    flex: 1,
    backgroundColor: brand.pageBackground,
  },
  content: {
    gap: 0,
  },
  brandTitle: {
    ...typeScale.headlineSmall,
    fontWeight: '700',
    color: brand.lifeRed,
    marginHorizontal: spacing.base,
    marginBottom: spacing.md,
  },
  row: {
    marginHorizontal: spacing.base,
    marginBottom: spacing.md,
  },
  empty: {
    ...typeScale.bodyMedium,
    color: light.onSurfaceVariant,
    textAlign: 'center',
    marginTop: spacing['3xl'],
    marginHorizontal: spacing.xl,
  },
});
