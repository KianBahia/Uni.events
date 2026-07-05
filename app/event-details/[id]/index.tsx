import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useEventDetailsViewModel } from '../../../src/ui/hooks/useEventDetailsViewModel';
import { ActionButton } from '../../../src/ui/components/SubmitButton';
import { MiniMap } from '../../../src/ui/components/MapView';
import { brand, typeScale, spacing, useDynamicColors } from '../../../src/ui/theme';
import { Event } from '../../../src/model/event/Event';

const FALLBACK_IMAGE =
  'https://www.epfl.ch/campus/services/events/wp-content/uploads/2024/09/WEB_Image-Home-Events_ORGANISER.png';

function formatPrice(event: Event): string {
  if (event.price_type === 'free') return 'Free'
  if (!event.price_amount) return event.price_type === 'donation' ? 'Donation' : 'Paid'
  return `${event.price_currency ?? 'CHF'} ${event.price_amount.toFixed(2)}`
}

function formatDate(isoString: string): string {
  const d = new Date(isoString)
  if (isNaN(d.getTime())) return isoString
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
}

function formatTime(isoString: string): string {
  const d = new Date(isoString)
  if (isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', hour12: false })
}

/** "Sarah, Alex +3 more" — keeps the inline summary short regardless of how many friends are going. */
function summarizeFriendNames(names: string[]): string {
  if (names.length <= 2) return names.join(', ')
  return `${names.slice(0, 2).join(', ')} +${names.length - 2} more`
}

export default function EventDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, pageBg } = useDynamicColors();
  const { state, isEnrolled, handleEnroll, handleUnenroll } = useEventDetailsViewModel(id ?? '');
  const [descExpanded, setDescExpanded] = useState(false);
  const [descOverflows, setDescOverflows] = useState(false);

  if (state.status === 'loading') {
    return (
      <View style={[styles.center, { backgroundColor: pageBg }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={[styles.center, { backgroundColor: pageBg }]}>
        <Text style={[styles.errorText, { color: colors.error }]}>{state.message}</Text>
      </View>
    );
  }

  const { event, association, attendees, friendAttendeeNames } = state;
  const hasLocation = event.location_lat != null && event.location_lng != null;
  const location = hasLocation
    ? { latitude: event.location_lat!, longitude: event.location_lng!, name: event.location_name ?? '' }
    : null;

  return (
    <View style={[styles.root, { backgroundColor: pageBg }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
      >
        <Image
          source={{ uri: event.image_url ?? FALLBACK_IMAGE }}
          style={styles.banner}
          contentFit="cover"
        />

        <View style={styles.content}>
          {/* Title + price */}
          <View style={styles.headerRow}>
            <View style={styles.titleBlock}>
              <Text style={[styles.title, { color: colors.onSurface }]}>{event.title}</Text>
              <View style={styles.metaRow}>
                {association ? (
                  <Pressable
                    style={styles.assocLink}
                    onPress={() => router.push(`/association/${event.association_id}`)}
                    hitSlop={4}
                  >
                    <Text style={[styles.assocName, { color: colors.primary }]}>{association.name}</Text>
                  </Pressable>
                ) : null}
                {event.category ? (
                  <View style={[styles.categoryChip, { borderColor: colors.outlineVariant }]}>
                    <Text style={[styles.categoryChipText, { color: colors.onSurfaceVariant }]}>{event.category}</Text>
                  </View>
                ) : null}
              </View>
            </View>
            <Text style={[styles.price, { color: colors.onSurface }]}>{formatPrice(event)}</Text>
          </View>

          {/* Date/time chip */}
          <View style={[styles.dateChip, { backgroundColor: colors.surfaceVariant }]}>
            <View style={styles.dateChipLeft}>
              <Ionicons name="calendar-outline" size={18} color={colors.onSurfaceVariant} />
              <View style={{ marginLeft: spacing.sm }}>
                <Text style={[styles.chipText, { color: colors.onSurface }]}>{formatDate(event.start_date)}</Text>
                {event.location_name ? (
                  <Text style={[styles.chipSubText, { color: colors.onSurfaceVariant }]}>{event.location_name}</Text>
                ) : null}
              </View>
            </View>
            <View style={styles.dateChipRight}>
              <Ionicons name="time-outline" size={18} color={colors.onSurfaceVariant} />
              <Text style={[styles.chipText, { marginLeft: spacing.sm, color: colors.onSurface }]}>
                {formatTime(event.start_date)}
              </Text>
            </View>
          </View>

          {/* Attendees row */}
          <Pressable
            style={styles.attendeesRow}
            onPress={() => router.push({ pathname: '/event-details/[id]/attendees', params: { id } })}
          >
            <Ionicons name="people-outline" size={20} color={colors.onSurfaceVariant} />
            <Text style={[styles.attendeesText, { color: colors.onSurfaceVariant }]} numberOfLines={1}>
              {attendees.length > 0 ? `${attendees.length} Attending` : 'Be the first to attend'}
              {friendAttendeeNames.length > 0 ? ` · ${summarizeFriendNames(friendAttendeeNames)}` : ''}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceVariant} />
          </Pressable>

          {/* Description */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>Description</Text>
            <Text
              style={[styles.description, { color: colors.onSurface }]}
              numberOfLines={descExpanded ? undefined : 3}
              onTextLayout={(e) => { if (e.nativeEvent.lines.length >= 3) setDescOverflows(true) }}
            >
              {event.description}
            </Text>
            {descOverflows && (
              <Pressable onPress={() => setDescExpanded((v) => !v)}>
                <Text style={[styles.showMore, { color: colors.onSurfaceVariant }]}>{descExpanded ? 'Show less' : 'Show more…'}</Text>
              </Pressable>
            )}
          </View>

          {/* Map — only shown if location is set */}
          {location ? (
            <View style={styles.section}>
              <MiniMap
                location={location}
                onPress={() => router.push({ pathname: '/event-details/[id]/map', params: { id } })}
              />
            </View>
          ) : null}
        </View>
      </ScrollView>

      <View style={[styles.enrollBar, { paddingBottom: insets.bottom > 0 ? insets.bottom : spacing.base, backgroundColor: pageBg, borderTopColor: colors.outlineVariant }]}>
        <ActionButton
          label={isEnrolled ? 'Enrolled' : 'Enrol in event'}
          variant={isEnrolled ? 'done' : 'primary'}
          onPress={isEnrolled ? handleUnenroll : handleEnroll}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { ...typeScale.bodyMedium },
  banner: { width: '100%', height: 260 },
  content: { padding: spacing.base, gap: spacing.base },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  titleBlock: { flex: 1 },
  title: { ...typeScale.headlineSmall, fontWeight: '700' },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm, marginTop: 4 },
  assocLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  assocName: { ...typeScale.bodyMedium, fontWeight: '500' },
  categoryChip: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  categoryChipText: { ...typeScale.labelSmall, fontWeight: '600', letterSpacing: 0.5 },
  price: { ...typeScale.titleMedium, fontWeight: '600', flexShrink: 0 },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    padding: spacing.md,
  },
  dateChipLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  dateChipRight: { flexDirection: 'row', alignItems: 'center', marginLeft: spacing.base },
  chipText: { ...typeScale.bodyMedium, fontWeight: '500' },
  chipSubText: { ...typeScale.bodySmall, marginTop: 1 },
  attendeesRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  attendeesText: { ...typeScale.bodyMedium, flex: 1 },
  section: { gap: spacing.sm },
  sectionTitle: { ...typeScale.titleMedium, fontWeight: '600' },
  description: { ...typeScale.bodyMedium, lineHeight: 22 },
  showMore: { ...typeScale.bodySmall, marginTop: 4 },
  enrollBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingHorizontal: spacing.base,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
