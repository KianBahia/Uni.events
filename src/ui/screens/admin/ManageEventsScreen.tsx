import { ActivityIndicator, FlatList, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Event } from '../../../model/event/Event';
import { useManageEventsViewModel } from '../../hooks/useManageEventsViewModel';
import { light, brand, typeScale, spacing } from '../../theme';

interface Props {
  associationId: string;
}

interface EventRowProps {
  event: Event;
  onEdit: () => void;
  onDelete: () => void;
}

function EventRow({ event, onEdit, onDelete }: EventRowProps) {
  const d = new Date(event.start_date);
  const dateStr = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const timeStr = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  return (
    <View style={styles.eventRow}>
      <View style={styles.eventInfo}>
        <Text style={styles.eventTitle} numberOfLines={1}>{event.title}</Text>
        <Text style={styles.eventMeta}>{dateStr} · {timeStr}</Text>
        {event.location_name ? (
          <Text style={styles.eventLocation} numberOfLines={1}>
            {event.location_name.split(',')[0]}
          </Text>
        ) : null}
      </View>
      <View style={styles.eventActions}>
        <Pressable
          onPress={onEdit}
          style={({ pressed }) => [styles.actionButton, pressed && { opacity: 0.7 }]}
          hitSlop={6}
        >
          <Ionicons name="pencil-outline" size={18} color={light.primary} />
        </Pressable>
        <Pressable
          onPress={onDelete}
          style={({ pressed }) => [styles.actionButton, pressed && { opacity: 0.7 }]}
          hitSlop={6}
        >
          <Ionicons name="trash-outline" size={18} color={brand.dangerRed} />
        </Pressable>
      </View>
    </View>
  );
}

export default function ManageEventsScreen({ associationId }: Props) {
  const vm = useManageEventsViewModel(associationId);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.7 }]}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={22} color={light.onSurface} />
        </Pressable>
        <Text style={styles.title}>Manage Events</Text>
        <Pressable
          onPress={vm.onAddEvent}
          style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.7 }]}
          hitSlop={8}
        >
          <Ionicons name="add" size={26} color={light.primary} />
        </Pressable>
      </View>

      {/* Future-only toggle */}
      <View style={styles.filterRow}>
        <Text style={styles.filterLabel}>Future events only</Text>
        <Switch
          value={vm.futureOnly}
          onValueChange={vm.toggleFutureFilter}
          trackColor={{ false: light.outlineVariant, true: light.primary + '88' }}
          thumbColor={vm.futureOnly ? light.primary : light.outline}
        />
      </View>

      {vm.isLoading ? (
        <ActivityIndicator style={styles.center} size="large" color={light.primary} />
      ) : vm.error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{vm.error}</Text>
          <Pressable onPress={vm.refresh} style={styles.actionChip}>
            <Text style={styles.actionChipText}>Retry</Text>
          </Pressable>
        </View>
      ) : vm.events.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="calendar-outline" size={48} color={light.outlineVariant} />
          <Text style={styles.emptyText}>
            {vm.futureOnly ? 'No upcoming events' : 'No events yet'}
          </Text>
          <Pressable onPress={vm.onAddEvent} style={styles.actionChip}>
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={styles.actionChipText}>Add Event</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={vm.events}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <EventRow
              event={item}
              onEdit={() => vm.onEditEvent(item.id)}
              onDelete={() => vm.deleteEvent(item.id)}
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
  root: { flex: 1, backgroundColor: brand.pageBackground },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  iconButton: {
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
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    backgroundColor: brand.cardBackground,
    marginHorizontal: spacing.base,
    borderRadius: 12,
    marginBottom: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  filterLabel: {
    ...typeScale.bodyMedium,
    color: light.onSurface,
    fontWeight: '500',
  },
  list: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: brand.cardBackground,
    borderRadius: 12,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  eventInfo: { flex: 1, marginRight: spacing.sm },
  eventTitle: {
    ...typeScale.bodyLarge,
    fontWeight: '600',
    color: light.onSurface,
  },
  eventMeta: {
    ...typeScale.bodySmall,
    color: light.onSurfaceVariant,
    marginTop: 2,
  },
  eventLocation: {
    ...typeScale.bodySmall,
    color: light.onSurfaceVariant,
    marginTop: 1,
  },
  eventActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: light.surfaceVariant,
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
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: light.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: 8,
  },
  actionChipText: {
    ...typeScale.labelLarge,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
