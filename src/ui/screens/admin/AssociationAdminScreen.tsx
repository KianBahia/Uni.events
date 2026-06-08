import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Association } from '../../../model/association/Association';
import { associationRepository } from '../../../model/db/repositoryFactory';
import { light, brand, typeScale, spacing } from '../../theme';

interface Props {
  associationId: string;
}

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

interface AdminAction {
  icon: IoniconsName;
  label: string;
  subtitle: string;
  onPress: () => void;
  tint?: string;
}

export default function AssociationAdminScreen({ associationId }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [association, setAssociation] = useState<Association | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    associationRepository.getAssociation(associationId).then(setAssociation);
  }, [associationId]);

  function onDelete() {
    Alert.alert(
      'Delete Association',
      `Delete "${association?.name ?? 'this association'}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            const result = await associationRepository.deleteAssociation(associationId);
            setIsDeleting(false);
            if (result.success) {
              router.replace('/admin');
            } else {
              Alert.alert('Error', result.error.message);
            }
          },
        },
      ]
    );
  }

  const actions: AdminAction[] = [
    {
      icon: 'pencil-outline',
      label: 'Edit Association',
      subtitle: 'Update name, description, logo, social links',
      onPress: () => router.push(`/admin/${associationId}/edit`),
    },
    {
      icon: 'list-outline',
      label: 'Manage Events',
      subtitle: 'View, edit and delete existing events',
      onPress: () => router.push(`/admin/${associationId}/events`),
    },
    {
      icon: 'add-circle-outline',
      label: 'Add New Event',
      subtitle: 'Create a new event for this association',
      onPress: () => router.push(`/admin/${associationId}/events/add`),
    },
  ];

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
        <Text style={styles.title} numberOfLines={1}>
          {association?.name ?? '…'}
        </Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionLabel}>Actions</Text>
        <View style={styles.card}>
          {actions.map((action, index) => (
            <View key={action.label}>
              {index > 0 && <View style={styles.divider} />}
              <Pressable
                onPress={action.onPress}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                <View style={[styles.iconWrap, { backgroundColor: (action.tint ?? light.primary) + '18' }]}>
                  <Ionicons name={action.icon} size={20} color={action.tint ?? light.primary} />
                </View>
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel}>{action.label}</Text>
                  <Text style={styles.rowSubtitle}>{action.subtitle}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={light.onSurfaceVariant} />
              </Pressable>
            </View>
          ))}
        </View>

        {/* Danger zone */}
        <Text style={styles.sectionLabel}>Danger Zone</Text>
        <Pressable
          onPress={onDelete}
          disabled={isDeleting}
          style={({ pressed }) => [styles.deleteButton, (pressed || isDeleting) && { opacity: 0.8 }]}
        >
          {isDeleting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
              <Text style={styles.deleteLabel}>Delete Association</Text>
            </>
          )}
        </Pressable>
      </ScrollView>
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
  content: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.sm,
  },
  sectionLabel: {
    ...typeScale.labelLarge,
    fontWeight: '600',
    color: light.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },
  card: {
    backgroundColor: brand.cardBackground,
    borderRadius: 14,
    marginBottom: spacing.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    gap: spacing.md,
    backgroundColor: brand.cardBackground,
  },
  rowPressed: { backgroundColor: light.surfaceVariant },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rowText: { flex: 1 },
  rowLabel: {
    ...typeScale.bodyLarge,
    color: light.onSurface,
    fontWeight: '500',
  },
  rowSubtitle: {
    ...typeScale.bodySmall,
    color: light.onSurfaceVariant,
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: light.outlineVariant,
    marginLeft: spacing.base + 36 + spacing.md,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: brand.dangerRed,
    borderRadius: 14,
    paddingVertical: spacing.base,
  },
  deleteLabel: {
    ...typeScale.titleSmall,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
