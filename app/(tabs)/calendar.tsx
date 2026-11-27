// Calendar tab — grid (month) view only.
// The calendar card, date header, and filter pills are fixed in place.
// Only the event cards below scroll and support pull-to-refresh.
import { useMemo, useState, useCallback } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { CalendarCard } from '../../src/ui/components/CalendarCard';
import { useCalendarGridViewModel } from '../../src/ui/hooks/useCalendarGridViewModel';
import { brand, typeScale, spacing, useDynamicColors } from '../../src/ui/theme';

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export default function CalendarTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, pageBg, cardBg } = useDynamicColors();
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
    <View style={[styles.root, { backgroundColor: pageBg }]}>

      {/* ── Fixed: brand header ── */}
      <View style={[styles.header, { paddingTop: topPadding }]}>
        <Text style={styles.brandTitle}>Uni.Events</Text>
      </View>

      {/* R13 (finding 44): load failure, same pattern as the Home screen */}
      {vm.loadError ? (
        <View style={[styles.errorBanner, { backgroundColor: colors.errorContainer }]}>
          <Ionicons name="alert-circle-outline" size={16} color={colors.error} />
          <Text style={[styles.errorText, { color: colors.error }]}>
            {t('errors.loading_events_generic')}
          </Text>
          <Pressable onPress={vm.refresh} accessibilityRole="button" hitSlop={8}>
            <Text style={[styles.retryText, { color: colors.error }]}>{t('errors.retry')}</Text>
          </Pressable>
        </View>
      ) : null}

      {/* ── Fixed: month calendar card ── */}
      <View style={[styles.monthCard, { backgroundColor: cardBg }]}>
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={vm.previousMonth} hitSlop={8}>
            <Ionicons name="chevron-back" size={22} color={colors.onSurface} />
          </TouchableOpacity>
          <View style={styles.monthNamePill}>
            <Text style={[styles.monthNameText, { color: colors.onSurface }]}>{monthName}</Text>
          </View>
          <TouchableOpacity onPress={vm.nextMonth} hitSlop={8}>
            <Ionicons name="chevron-forward" size={22} color={colors.onSurface} />
          </TouchableOpacity>
        </View>

        {/* Weekday headers */}
        <View style={styles.weekdayRow}>
          {WEEKDAYS.map((d) => (
            <Text key={d} style={[styles.weekdayLabel, { color: colors.onSurfaceVariant }]}>{d}</Text>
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
                      isSelected && { backgroundColor: colors.primary },
                      !isSelected && isToday && { borderWidth: 1.5, borderColor: colors.primary },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        { color: colors.onSurface },
                        !isCurrentMonth && { color: colors.outlineVariant },
                        isToday && !isSelected && { color: colors.primary, fontWeight: '600' },
                        isSelected && { color: '#FFFFFF', fontWeight: '700' },
                      ]}
                    >
                      {date.getDate()}
                    </Text>
                  </View>
                  {hasDot && (
                    <View style={[styles.dot, { backgroundColor: isSelected ? '#FFFFFF' : colors.primary }]} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>

      {/* ── Fixed: day label + filter pills ── */}
      <View style={styles.dayEventsSection}>
        <Text style={[styles.dayEventsTitle, { color: colors.onSurface }]}>Events for {selectedLabel}</Text>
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
          <Text style={[styles.noDayEvents, { color: colors.onSurfaceVariant }]}>{emptyMessage}</Text>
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
  const { colors } = useDynamicColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={[
        styles.pill,
        active
          ? { backgroundColor: colors.primary }
          : { backgroundColor: colors.surfaceVariant },
      ]}
    >
      <Ionicons
        name={active ? icon : (icon.replace('-outline', '') as any)}
        size={16}
        color={active ? '#FFFFFF' : colors.onSurfaceVariant}
      />
      <Text style={[styles.pillLabel, { color: active ? '#FFFFFF' : colors.onSurfaceVariant }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: 10,
    padding: spacing.md,
    marginHorizontal: spacing.base,
    marginBottom: spacing.sm,
  },
  errorText: { ...typeScale.bodySmall, flex: 1, lineHeight: 18 },
  retryText: { ...typeScale.bodySmall, fontWeight: '700' },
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

  monthCard: {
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
  monthNameText: { ...typeScale.titleMedium, fontWeight: '700' },

  weekdayRow: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    ...typeScale.labelMedium,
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
  dayNumber: { ...typeScale.bodyMedium },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 2,
  },

  dayEventsSection: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.base,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  dayEventsTitle: { ...typeScale.titleMedium, fontWeight: '600' },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  noDayEvents: {
    ...typeScale.bodyMedium,
    textAlign: 'center',
    paddingTop: spacing.lg,
  },

  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderRadius: 20,
  },
  pillLabel: {
    ...typeScale.labelMedium,
    fontWeight: '600',
  },
});
