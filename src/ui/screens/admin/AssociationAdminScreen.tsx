import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Association } from '../../../model/association/Association';
import { associationRepository } from '../../../model/db/repositoryFactory';
import { brand, typeScale, spacing, useDynamicColors } from '../../theme';

interface Props {
  associationId: string;
  /** Name passed from the list the user tapped, shown until the full record loads — avoids a title flash. */
  initialName?: string;
}

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

interface AdminAction {
  icon: IoniconsName;
  label: string;
  subtitle: string;
  onPress: () => void;
  tint?: string;
}

export default function AssociationAdminScreen({ associationId, initialName }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, pageBg, cardBg } = useDynamicColors();
  const [association, setAssociation] = useState<Association | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Refetch on every focus (not just once) so edits made in Edit Club — a renamed
  // club, a new logo — show up here as soon as you navigate back, no full re-entry needed.
  useFocusEffect(
    useCallback(() => {
      associationRepository.getAssociation(associationId).then(setAssociation);
    }, [associationId])
  );

  function onDelete() {
    Alert.alert(
      'Delete Club',
      `Delete "${association?.name ?? 'this club'}"? This cannot be undone.`,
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
      label: 'Edit Club',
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
      subtitle: 'Create a new event for this club',
      onPress: () => router.push(`/admin/${associationId}/events/add`),
    },
  ];

  return (
    <View style={[styles.root, { backgroundColor: pageBg }]}>
      <Stack.Screen options={{ title: association?.name ?? initialName ?? 'Club' }} />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionLabel, { color: colors.onSurfaceVariant }]}>Actions</Text>
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          {actions.map((action, index) => (
            <View key={action.label}>
              {index > 0 && <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />}
              <Pressable
                onPress={action.onPress}
                style={({ pressed }) => [
                  styles.row,
                  { backgroundColor: pressed ? colors.surfaceVariant : cardBg },
                ]}
              >
                <View style={[styles.iconWrap, { backgroundColor: (action.tint ?? colors.primary) + '18' }]}>
                  <Ionicons name={action.icon} size={20} color={action.tint ?? colors.primary} />
                </View>
                <View style={styles.rowText}>
                  <Text style={[styles.rowLabel, { color: colors.onSurface }]}>{action.label}</Text>
                  <Text style={[styles.rowSubtitle, { color: colors.onSurfaceVariant }]}>{action.subtitle}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceVariant} />
              </Pressable>
            </View>
          ))}
        </View>

        {/* Danger zone */}
        <Text style={[styles.sectionLabel, { color: colors.onSurfaceVariant }]}>Danger Zone</Text>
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
              <Text style={styles.deleteLabel}>Delete Club</Text>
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
  },
  content: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.sm,
  },
  sectionLabel: {
    ...typeScale.labelLarge,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },
  card: {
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
  },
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
    fontWeight: '500',
  },
  rowSubtitle: {
    ...typeScale.bodySmall,
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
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
