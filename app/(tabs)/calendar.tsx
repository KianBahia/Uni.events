// Calendar tab — grid (month) view only.
// The calendar card, date header, and filter pills are fixed in place.
// Only the event cards below scroll and support pull-to-refresh.
import { useMemo, useState, useCallback } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CalendarCard } from '../../src/ui/components/CalendarCard';
import { useCalendarGridViewModel } from '../../src/ui/hooks/useCalendarGridViewModel';
import { light, brand, typeScale, spacing } from '../../src/ui/theme';
import { Event } from '../../src/model/event/Event';

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export default function CalendarTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const vm = useCalendarGridViewModel();
  const [refreshing, setRefreshing] = useState(false);
  const [showEnrolled, setShowEnrolled] = useState(true);
  const [showOthers, setShowOthers] = useState(true);

  const calendarDays = useMemo(
    () => vm.calculateCalendarDays(vm.currentMonth),
    [vm.currentMonth, vm.calculateCalendarDays]
  );

  const allEventsForDay = vm.getEventsForDate(vm.selectedDate);

  const filteredEvents = useMemo(() => {
    return allEventsForDay.filter((e) => {
      const enrolled = vm.enrolledEventIds.includes(e.id);
      return enrolled ? showEnrolled : showOthers;
    });
  }, [allEventsForDay, vm.enrolledEventIds, showEnrolled, showOthers]);

  const monthName = new Date(vm.currentMonth.year, vm.currentMonth.month, 1).toLocaleString(
    'en',
    { month: 'long', year: 'numeric' }
  );
  const selectedLabel = vm.selectedDate.toLocaleString('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await vm.refresh();
    setRefreshing(false);
  }, [vm.refresh]);

  function navigateToEvent(eventId: string) {
    router.push(`/event-details/${eventId}`);
  }

  const topPadding = insets.top + spacing.sm;
  const bottomPadding = insets.bottom + 80;

  const emptyMessage = !showEnrolled && !showOthers
    ? 'No filters selected'
    : 'No events on this day';

  return (
    <View style={[styles.root, { backgroundColor: brand.pageBackground }]}>

      {/* ── Fixed: brand header ── */}
      <View style={[styles.header, { paddingTop: topPadding }]}>
        <Text style={styles.brandTitle}>OnCampus</Text>
      </View>

      {/* ── Fixed: month calendar card ── */}
      <View style={styles.monthCard}>
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={vm.previousMonth} hitSlop={8}>
            <Ionicons name="chevron-back" size={22} color={light.onSurface} />
          </TouchableOpacity>
          <View style={styles.monthNamePill}>
            <Text style={styles.monthNameText}>{monthName}</Text>
          </View>
          <TouchableOpacity onPress={vm.nextMonth} hitSlop={8}>
            <Ionicons name="chevron-forward" size={22} color={light.onSurface} />
          </TouchableOpacity>
        </View>

        {/* Weekday headers */}
        <View style={styles.weekdayRow}>
          {WEEKDAYS.map((d) => (
            <Text key={d} style={styles.weekdayLabel}>{d}</Text>
          ))}
        </View>

        {/* Day cells — 7 per row */}
        {Array.from({ length: Math.ceil(calendarDays.length / 7) }, (_, row) => (
          <View key={row} style={styles.weekRow}>
            {calendarDays.slice(row * 7, row * 7 + 7).map((date, col) => {
              const isCurrentMonth = date.getMonth() === vm.currentMonth.month;
              const today = new Date();
              const isToday =
                date.getFullYear() === today.getFullYear() &&
                date.getMonth() === today.getMonth() &&
                date.getDate() === today.getDate();
              const isSelected =
                date.getFullYear() === vm.selectedDate.getFullYear() &&
                date.getMonth() === vm.selectedDate.getMonth() &&
                date.getDate() === vm.selectedDate.getDate();
              const hasDot = vm.hasEnrolledEventsOnDate(date);

              return (
                <TouchableOpacity
                  key={col}
                  style={styles.dayCell}
                  onPress={() => vm.selectDate(date)}
                >
                  <View
                    style={[
                      styles.dayCircle,
                      isSelected && styles.dayCircleSelected,
                      !isSelected && isToday && styles.dayCircleToday,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        !isCurrentMonth && styles.dayNumberDim,
                        isToday && !isSelected && styles.dayNumberToday,
                        isSelected && styles.dayNumberSelected,
                      ]}
                    >
                      {date.getDate()}
                    </Text>
                  </View>
                  {hasDot && (
                    <View style={[styles.dot, isSelected && styles.dotSelected]} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>

      {/* ── Fixed: day label + filter pills ── */}
      <View style={styles.dayEventsSection}>
        <Text style={styles.dayEventsTitle}>Events for {selectedLabel}</Text>
        <View style={styles.filterRow}>
          <FilterPill
            label="Enrolled"
            icon="checkmark-circle"
            active={showEnrolled}
            onPress={() => setShowEnrolled((v) => !v)}
          />
          <FilterPill
            label="Others"
            icon="calendar-outline"
            active={showOthers}
            onPress={() => setShowOthers((v) => !v)}
          />
        </View>
      </View>

      {/* ── Scrollable: event cards only ── */}
      <FlatList
        data={filteredEvents}
        keyExtractor={(e) => e.id}
        renderItem={({ item }) => (
          <CalendarCard
            event={item}
            isEnrolled={vm.enrolledEventIds.includes(item.id)}
            onPress={() => navigateToEvent(item.id)}
          />
        )}
        contentContainerStyle={{ paddingBottom: bottomPadding, paddingTop: spacing.xs }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={brand.lifeRed} />
        }
        ListEmptyComponent={
          <Text style={styles.noDayEvents}>{emptyMessage}</Text>
        }
      />
    </View>
  );
}

// ── Filter pill ──────────────────────────────────────────────────

function FilterPill({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={[styles.pill, active ? styles.pillActive : styles.pillInactive]}
    >
      <Ionicons
        name={active ? icon : (icon.replace('-outline', '') as any)}
        size={16}
        color={active ? '#FFFFFF' : light.onSurfaceVariant}
      />
      <Text style={[styles.pillLabel, active ? styles.pillLabelActive : styles.pillLabelInactive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  header: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.md,
  },
  brandTitle: {
    ...typeScale.headlineSmall,
    fontWeight: '700',
    color: brand.lifeRed,
  },

  // Month card — fixed, never scrolls
  monthCard: {
    backgroundColor: brand.cardBackground,
    borderRadius: 16,
    marginHorizontal: spacing.base,
    padding: spacing.base,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
    elevation: 4,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.base,
  },
  monthNamePill: {
    flex: 1,
    alignItems: 'center',
  },
  monthNameText: { ...typeScale.titleMedium, fontWeight: '700', color: light.onSurface },

  weekdayRow: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    ...typeScale.labelMedium,
    color: light.onSurfaceVariant,
    fontWeight: '500',
  },

  weekRow: { flexDirection: 'row', marginBottom: 2 },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleSelected: { backgroundColor: light.primary },
  dayCircleToday: {
    borderWidth: 1.5,
    borderColor: light.primary,
  },
  dayNumber: { ...typeScale.bodyMedium, color: light.onSurface },
  dayNumberDim: { color: light.outlineVariant },
  dayNumberToday: { color: light.primary, fontWeight: '600' },
  dayNumberSelected: { color: '#FFFFFF', fontWeight: '700' },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: light.primary,
    marginTop: 2,
  },
  dotSelected: { backgroundColor: '#FFFFFF' },

  // Fixed section header
  dayEventsSection: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.base,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  dayEventsTitle: { ...typeScale.titleMedium, fontWeight: '600', color: light.onSurface },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  noDayEvents: {
    ...typeScale.bodyMedium,
    color: light.onSurfaceVariant,
    textAlign: 'center',
    paddingTop: spacing.lg,
  },

  // Filter pill
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderRadius: 20,
  },
  pillActive: {
    backgroundColor: light.primary,
  },
  pillInactive: {
    backgroundColor: light.surfaceVariant,
  },
  pillLabel: {
    ...typeScale.labelMedium,
    fontWeight: '600',
  },
  pillLabelActive: { color: '#FFFFFF' },
  pillLabelInactive: { color: light.onSurfaceVariant },
});
