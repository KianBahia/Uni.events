import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { useSelectAssociationViewModel } from '../../hooks/useSelectAssociationViewModel';
import { AssociationCard } from '../../components/AssociationCard';
import { typeScale, spacing, useDynamicColors } from '../../theme';

export default function SelectAssociationScreen() {
  const vm = useSelectAssociationViewModel();
  const { colors, pageBg } = useDynamicColors();

  return (
    <View style={[styles.root, { backgroundColor: pageBg }]}>
      <Stack.Screen
        options={{
          title: 'Admin Console',
          headerRight: () =>
            vm.canAddAssociation ? (
              <Pressable onPress={vm.onAddAssociation} hitSlop={8}>
                <Ionicons name="add" size={26} color={colors.primary} />
              </Pressable>
            ) : null,
        }}
      />

      {vm.isLoading ? (
        <ActivityIndicator style={styles.center} size="large" color={colors.primary} />
      ) : vm.error ? (
        <View style={styles.center}>
          <Text style={[styles.errorText, { color: colors.error }]}>{vm.error}</Text>
          <Pressable onPress={vm.refresh} style={[styles.retryButton, { backgroundColor: colors.primary }]}>
            <Text style={[styles.retryText, { color: colors.onPrimary }]}>Retry</Text>
          </Pressable>
        </View>
      ) : vm.associations.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="business-outline" size={48} color={colors.outlineVariant} />
          <Text style={[styles.emptyText, { color: colors.onSurfaceVariant }]}>No clubs to manage</Text>
        </View>
      ) : (
        <FlatList
          data={vm.associations}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <AssociationCard
              association={item}
              onPress={() => vm.onSelectAssociation(item.id, item.name)}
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
    textAlign: 'center',
  },
  errorText: {
    ...typeScale.bodyLarge,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: 8,
  },
  retryText: {
    ...typeScale.labelLarge,
    fontWeight: '600',
  },
});
