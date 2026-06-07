// Calendar tab — list view and grid view, toggled with an icon button.
// Mirrors CalendarScreen.kt + CalendarGridScreen.kt
import { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SearchBar } from '../../src/ui/components/SearchBar';
import { SubscriptionFilter } from '../../src/ui/components/SubscriptionFilter';
import { CalendarCard } from '../../src/ui/components/CalendarCard';
import { useCalendarGridViewModel } from '../../src/ui/hooks/useCalendarGridViewModel';
import { SubscriptionFilter as FilterValue } from '../../src/model/enums/SubscriptionFilter';
import { light, brand, typeScale, spacing } from '../../src/ui/theme';
import { Event } from '../../src/model/event/Event';

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export default function CalendarTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const vm = useCalendarGridViewModel();

  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [filter, setFilter] = useState<FilterValue>(FilterValue.Subscribed);
  const [query, setQuery] = useState('');

  // ── List view data ──────────────────────────────────────────────
  const filteredEvents = useMemo(() => {
    let list =
      filter === FilterValue.Subscribed
        ? vm.events.filter((e) => vm.enrolledEventIds.includes(e.id))
        : vm.events;

    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.association.name.toLowerCase().includes(q)
      );
    }
    return list;
  }, [vm.events, vm.enrolledEventIds, filter, query]);

  const grouped = useMemo(
    () => vm.getGroupedEvents(filteredEvents),
    [filteredEvents, vm.getGroupedEvents]
  );

  // ── Grid view data ──────────────────────────────────────────────
  const calendarDays = useMemo(
    () => vm.calculateCalendarDays(vm.currentMonth),
    [vm.currentMonth, vm.calculateCalendarDays]
  );

  const eventsForSelected = vm.getEventsForDate(vm.selectedDate);
  const monthName = new Date(vm.currentMonth.year, vm.currentMonth.month, 1).toLocaleString(
    'en',
    { month: 'long', year: 'numeric' }
  );

  function navigateToEvent(eventId: string) {
    router.push(`/event-details/${eventId}`);
  }

  const topPadding = insets.top + spacing.sm;
  const bottomPadding = insets.bottom + 80;

  return (
    <View style={[styles.root, { backgroundColor: brand.pageBackground }]}>
      {/* ── Shared header ── */}
      <View style={[styles.header, { paddingTop: topPadding }]}>
        <Text style={styles.brandTitle}>OnCampus</Text>
        <View style={styles.searchRow}>
          <View style={{ flex: 1 }}>
            <SearchBar value={query} onChangeText={setQuery} onClear={() => setQuery('')} />
          </View>
          {/* Toggle between list / grid */}
          <Pressable
            onPress={() => setViewMode((v) => (v === 'list' ? 'grid' : 'list'))}
            style={styles.toggleButton}
          >
            <Ionicons
              name={viewMode === 'list' ? 'calendar-outline' : 'list-outline'}
              size={22}
              color={light.onSurface}
            />
          </Pressable>
        </View>

        {/* Filter only shown in list view */}
        {viewMode === 'list' && (
          <SubscriptionFilter
            selected={filter}
            onSelect={setFilter}
            subscribedLabel="Enrolled Events"
            allLabel="All Events"
          />
        )}
      </View>

      {viewMode === 'list' ? (
        <ListView grouped={grouped} enrolledEventIds={vm.enrolledEventIds} onEventPress={navigateToEvent} bottomPadding={bottomPadding} />
      ) : (
        <GridView
          monthName={monthName}
          calendarDays={calendarDays}
          currentMonth={vm.currentMonth}
          selectedDate={vm.selectedDate}
          eventsForSelected={eventsForSelected}
          enrolledEventIds={vm.enrolledEventIds}
          hasEnrolledEventsOnDate={vm.hasEnrolledEventsOnDate}
          onPrevMonth={vm.previousMonth}
          onNextMonth={vm.nextMonth}
          onSelectDate={vm.selectDate}
          onEventPress={navigateToEvent}
          bottomPadding={bottomPadding}
        />
      )}
    </View>
  );
}

// ── List View ────────────────────────────────────────────────────

function ListView({
  grouped,
  enrolledEventIds,
  onEventPress,
  bottomPadding,
}: {
  grouped: { monthLabel: string; events: Event[] }[];
  enrolledEventIds: string[];
  onEventPress: (id: string) => void;
  bottomPadding: number;
}) {
  if (grouped.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No events found</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={grouped}
      keyExtractor={(item) => item.monthLabel}
      contentContainerStyle={{ paddingBottom: bottomPadding, paddingTop: spacing.md }}
      showsVerticalScrollIndicator={false}
      renderItem={({ item }) => (
        <View>
          <Text style={styles.monthHeader}>{item.monthLabel.split(' ')[0]}</Text>
          {item.events.map((event) => (
            <CalendarCard
              key={event.id}
              event={event}
              isEnrolled={enrolledEventIds.includes(event.id)}
              onPress={() => onEventPress(event.id)}
            />
          ))}
        </View>
      )}
    />
  );
}

// ── Grid View ────────────────────────────────────────────────────

function GridView({
  monthName,
  calendarDays,
  currentMonth,
  selectedDate,
  eventsForSelected,
  enrolledEventIds,
  hasEnrolledEventsOnDate,
  onPrevMonth,
  onNextMonth,
  onSelectDate,
  onEventPress,
  bottomPadding,
}: {
  monthName: string;
  calendarDays: Date[];
  currentMonth: { year: number; month: number };
  selectedDate: Date;
  eventsForSelected: Event[];
  enrolledEventIds: string[];
  hasEnrolledEventsOnDate: (d: Date) => boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onSelectDate: (d: Date) => void;
  onEventPress: (id: string) => void;
  bottomPadding: number;
}) {
  const selectedLabel = selectedDate.toLocaleString('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <ScrollView
      contentContainerStyle={{ paddingBottom: bottomPadding }}
      showsVerticalScrollIndicator={false}
    >
      {/* Month card */}
      <View style={styles.monthCard}>
        {/* Month navigation */}
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={onPrevMonth} hitSlop={8}>
            <Ionicons name="chevron-back" size={22} color={light.onSurface} />
          </TouchableOpacity>
          <View style={styles.monthNamePill}>
            <Text style={styles.monthNameText}>{monthName}</Text>
          </View>
          <TouchableOpacity onPress={onNextMonth} hitSlop={8}>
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
              const isCurrentMonth = date.getMonth() === currentMonth.month;
              const today = new Date();
              const isToday =
                date.getFullYear() === today.getFullYear() &&
                date.getMonth() === today.getMonth() &&
                date.getDate() === today.getDate();
              const isSelected =
                date.getFullYear() === selectedDate.getFullYear() &&
                date.getMonth() === selectedDate.getMonth() &&
                date.getDate() === selectedDate.getDate();
              const hasDot = hasEnrolledEventsOnDate(date);

              return (
                <TouchableOpacity
                  key={col}
                  style={styles.dayCell}
                  onPress={() => onSelectDate(date)}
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

      {/* Events for selected day */}
      <View style={styles.dayEventsSection}>
        <Text style={styles.dayEventsTitle}>Events for {selectedLabel}</Text>
      </View>

      {eventsForSelected.length === 0 ? (
        <Text style={styles.noDayEvents}>No events on this day</Text>
      ) : (
        eventsForSelected.map((event) => (
          <CalendarCard
            key={event.id}
            event={event}
            isEnrolled={enrolledEventIds.includes(event.id)}
            onPress={() => onEventPress(event.id)}
          />
        ))
      )}
    </ScrollView>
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
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  toggleButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: light.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },

  // List view
  monthHeader: {
    ...typeScale.titleMedium,
    fontWeight: '700',
    color: light.onSurface,
    marginHorizontal: spacing.base,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: spacing['3xl'] },
  emptyText: { ...typeScale.bodyMedium, color: light.onSurfaceVariant },

  // Grid view — month card
  monthCard: {
    backgroundColor: brand.cardBackground,
    borderRadius: 16,
    marginHorizontal: spacing.base,
    marginTop: spacing.sm,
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
  // Selected: solid teal fill
  dayCircleSelected: { backgroundColor: light.primary },
  // Today (unselected): teal outline ring
  dayCircleToday: {
    borderWidth: 1.5,
    borderColor: light.primary,
  },
  dayNumber: { ...typeScale.bodyMedium, color: light.onSurface },
  dayNumberDim: { color: light.outlineVariant },
  // Today (unselected): teal number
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

  dayEventsSection: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.base,
    paddingBottom: spacing.sm,
  },
  dayEventsTitle: { ...typeScale.titleMedium, fontWeight: '600', color: light.onSurface },
  noDayEvents: {
    ...typeScale.bodyMedium,
    color: light.onSurfaceVariant,
    textAlign: 'center',
    paddingTop: spacing.lg,
  },
});
