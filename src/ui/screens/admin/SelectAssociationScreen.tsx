import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSelectAssociationViewModel } from '../../hooks/useSelectAssociationViewModel';
import { AssociationCard } from '../../components/AssociationCard';
import { light, brand, typeScale, spacing } from '../../theme';

export default function SelectAssociationScreen() {
  const vm = useSelectAssociationViewModel();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.7 }]}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={22} color={light.onSurface} />
        </Pressable>
        <Text style={styles.title}>Admin Console</Text>
        {vm.canAddAssociation ? (
          <Pressable
            onPress={vm.onAddAssociation}
            style={({ pressed }) => [styles.addButton, pressed && { opacity: 0.7 }]}
            hitSlop={8}
          >
            <Ionicons name="add" size={26} color={light.primary} />
          </Pressable>
        ) : (
          <View style={styles.addButton} />
        )}
      </View>

      {vm.isLoading ? (
        <ActivityIndicator style={styles.center} size="large" color={light.primary} />
      ) : vm.error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{vm.error}</Text>
          <Pressable onPress={vm.refresh} style={styles.retryButton}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : vm.associations.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="business-outline" size={48} color={light.outlineVariant} />
          <Text style={styles.emptyText}>No associations to manage</Text>
        </View>
      ) : (
        <FlatList
          data={vm.associations}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <AssociationCard
              association={item}
              onPress={() => vm.onSelectAssociation(item.id)}
            />
          )}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          onRefresh={vm.refresh}
          refreshing={vm.isLoading}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: brand.pageBackground,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typeScale.titleLarge,
    fontWeight: '700',
    color: light.onSurface,
    flex: 1,
    textAlign: 'center',
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  emptyText: {
    ...typeScale.bodyLarge,
    color: light.onSurfaceVariant,
    textAlign: 'center',
  },
  errorText: {
    ...typeScale.bodyLarge,
    color: light.error,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    backgroundColor: light.primary,
    borderRadius: 8,
  },
  retryText: {
    ...typeScale.labelLarge,
    color: light.onPrimary,
    fontWeight: '600',
  },
});
