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
import { light, brand, typeScale, spacing } from '../../../src/ui/theme';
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

export default function EventDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, isEnrolled, handleEnroll, handleUnenroll } = useEventDetailsViewModel(id ?? '');
  const [descExpanded, setDescExpanded] = useState(false);
  const [descOverflows, setDescOverflows] = useState(false);

  const handleShare = () => {
    if (state.status !== 'success') return
    Share.share({
      message: `You've been invited to ${state.event.title} by ${state.currentUserName}! Check it out on OnCampus.`,
    })
  }

  if (state.status === 'loading') {
    return (
      <View style={[styles.center, { backgroundColor: brand.pageBackground }]}>
        <ActivityIndicator size="large" color={light.primary} />
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={[styles.center, { backgroundColor: brand.pageBackground }]}>
        <Text style={styles.errorText}>{state.message}</Text>
      </View>
    );
  }

  const { event, association, attendees } = state;
  const hasLocation = event.location_lat != null && event.location_lng != null;
  const location = hasLocation
    ? { latitude: event.location_lat!, longitude: event.location_lng!, name: event.location_name ?? '' }
    : null;

  return (
    <View style={[styles.root, { backgroundColor: brand.pageBackground }]}>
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
              <Text style={styles.title}>{event.title}</Text>
              <View style={styles.metaRow}>
                {association ? (
                  <Pressable
                    style={styles.assocLink}
                    onPress={() => router.push(`/association/${event.association_id}`)}
                    hitSlop={4}
                  >
                    <Text style={styles.assocName}>{association.name}</Text>
                  </Pressable>
                ) : null}
                {event.category ? (
                  <View style={styles.categoryChip}>
                    <Text style={styles.categoryChipText}>{event.category}</Text>
                  </View>
                ) : null}
              </View>
            </View>
            <Text style={styles.price}>{formatPrice(event)}</Text>
          </View>

          {/* Date/time chip */}
          <View style={styles.dateChip}>
            <View style={styles.dateChipLeft}>
              <Ionicons name="calendar-outline" size={18} color={light.onSurfaceVariant} />
              <View style={{ marginLeft: spacing.sm }}>
                <Text style={styles.chipText}>{formatDate(event.start_date)}</Text>
                {event.location_name ? (
                  <Text style={styles.chipSubText}>{event.location_name}</Text>
                ) : null}
              </View>
            </View>
            <View style={styles.dateChipRight}>
              <Ionicons name="time-outline" size={18} color={light.onSurfaceVariant} />
              <Text style={[styles.chipText, { marginLeft: spacing.sm }]}>
                {formatTime(event.start_date)}
              </Text>
            </View>
          </View>

          {/* Attendees row */}
          <Pressable
            style={styles.attendeesRow}
            onPress={() => router.push({ pathname: '/event-details/[id]/attendees', params: { id } })}
          >
            <Ionicons name="people-outline" size={20} color={light.onSurfaceVariant} />
            <Text style={styles.attendeesText}>
              {attendees.length > 0 ? `${attendees.length} Attending` : 'Be the first to attend'}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={light.onSurfaceVariant} />
          </Pressable>

          {/* Description */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Description</Text>
            <Text
              style={styles.description}
              numberOfLines={descExpanded ? undefined : 3}
              onTextLayout={(e) => { if (e.nativeEvent.lines.length >= 3) setDescOverflows(true) }}
            >
              {event.description}
            </Text>
            {descOverflows && (
              <Pressable onPress={() => setDescExpanded((v) => !v)}>
                <Text style={styles.showMore}>{descExpanded ? 'Show less' : 'Show more…'}</Text>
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

      <View style={[styles.enrollBar, { paddingBottom: insets.bottom > 0 ? insets.bottom : spacing.base }]}>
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
  errorText: { ...typeScale.bodyMedium, color: light.error },
  banner: { width: '100%', height: 260 },
  content: { padding: spacing.base, gap: spacing.base },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  titleBlock: { flex: 1 },
  title: { ...typeScale.headlineSmall, fontWeight: '700', color: light.onSurface },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm, marginTop: 4 },
  assocLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  assocName: { ...typeScale.bodyMedium, color: light.primary, fontWeight: '500' },
  categoryChip: {
    borderWidth: 1,
    borderColor: light.outlineVariant,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  categoryChipText: { ...typeScale.labelSmall, color: light.onSurfaceVariant, fontWeight: '600', letterSpacing: 0.5 },
  price: { ...typeScale.titleMedium, fontWeight: '600', color: light.onSurface, flexShrink: 0 },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: light.surfaceVariant,
    borderRadius: 12,
    padding: spacing.md,
  },
  dateChipLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  dateChipRight: { flexDirection: 'row', alignItems: 'center', marginLeft: spacing.base },
  chipText: { ...typeScale.bodyMedium, color: light.onSurface, fontWeight: '500' },
  chipSubText: { ...typeScale.bodySmall, color: light.onSurfaceVariant, marginTop: 1 },
  attendeesRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  attendeesText: { ...typeScale.bodyMedium, color: light.onSurfaceVariant, flex: 1 },
  section: { gap: spacing.sm },
  sectionTitle: { ...typeScale.titleMedium, fontWeight: '600', color: light.onSurface },
  description: { ...typeScale.bodyMedium, color: light.onSurface, lineHeight: 22 },
  showMore: { ...typeScale.bodySmall, color: light.onSurfaceVariant, marginTop: 4 },
  enrollBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: brand.pageBackground,
    paddingHorizontal: spacing.base,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: light.outlineVariant,
  },
});
