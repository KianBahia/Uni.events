// Mirrors EventCard.kt and CompactEventCard.kt
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Event, formatEventPrice } from '../../model/event/Event';
import { light, brand, typeScale, spacing } from '../theme';

const FALLBACK_IMAGE =
  'https://www.epfl.ch/campus/services/events/wp-content/uploads/2024/09/WEB_Image-Home-Events_ORGANISER.png';

function shortLocation(name: string): string {
  const normalized = name.split('\n').map((s) => s.trim()).join(' ').trim();
  const short = normalized.split(',')[0].trim();
  return short || normalized;
}

function formatEventDate(iso: string): string {
  try {
    const d = new Date(iso);
    const datePart = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    const timePart = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return `${datePart} · ${timePart}`;
  } catch {
    return iso;
  }
}

interface EventCardProps {
  event: Event;
  isEnrolled: boolean;
  associationName?: string;
  onPress: () => void;
}

export function EventCard({ event, isEnrolled, associationName, onPress }: EventCardProps) {
  const loc = event.location_name ? shortLocation(event.location_name) : '';
  const price = formatEventPrice(event);

  return (
    // Outer Pressable carries the shadow — must NOT have overflow:hidden or iOS clips it
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.shadow, pressed && styles.cardPressed]}
    >
      {/* Inner view clips the banner image to the card's rounded corners */}
      <View style={styles.card}>
        <Image
          source={{ uri: event.image_url ?? FALLBACK_IMAGE }}
          style={styles.banner}
          contentFit="cover"
          transition={200}
        />

        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={2}>
              {event.title}
            </Text>
            <View style={styles.titleRight}>
              {isEnrolled && (
                <View style={styles.enrolledBadge}>
                  <Text style={styles.enrolledText}>Enrolled</Text>
                </View>
              )}
              <Text style={styles.price}>{price}</Text>
              <Ionicons name="chevron-forward" size={18} color={light.onSurfaceVariant} />
            </View>
          </View>

          {associationName ? (
            <Text style={styles.association}>{associationName}</Text>
          ) : null}

          <View style={styles.metaRow}>
            <View style={styles.metaItemLeft}>
              <Ionicons name="location-outline" size={14} color={light.onSurfaceVariant} />
              <Text style={styles.metaText} numberOfLines={1}>{loc || '—'}</Text>
            </View>
            <View style={styles.metaItemRight}>
              <Ionicons name="calendar-outline" size={14} color={light.onSurfaceVariant} />
              <Text style={styles.metaTextRight} numberOfLines={1}>{formatEventDate(event.start_date)}</Text>
            </View>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/** Compact horizontal variant used in calendar / attendee lists */
export function CompactEventCard({ event, isEnrolled, associationName, onPress }: EventCardProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.compactShadow, pressed && styles.cardPressed]}
    >
      <View style={styles.compactCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={2}>{event.title}</Text>
          {associationName ? <Text style={styles.association}>{associationName}</Text> : null}
        </View>
        <View style={styles.compactRight}>
          {isEnrolled && (
            <View style={styles.enrolledBadge}>
              <Text style={styles.enrolledText}>Enrolled</Text>
            </View>
          )}
          <Text style={styles.price}>{formatEventPrice(event)}</Text>
        </View>
      </View>
    </Pressable>
  );
}

export default EventCard;

const RADIUS = 14;

const styles = StyleSheet.create({
  // Shadow lives here — no overflow:hidden so iOS renders it
  shadow: {
    borderRadius: RADIUS,
    marginHorizontal: spacing.base,
    marginBottom: spacing.lg,
    backgroundColor: brand.cardBackground,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 8,
  },
  // Clips the image to rounded corners — separate from the shadow wrapper
  card: {
    borderRadius: RADIUS,
    overflow: 'hidden',
    backgroundColor: brand.cardBackground,
  },
  cardPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.985 }],
  },
  banner: {
    width: '100%',
    height: 190,
  },
  body: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    ...typeScale.titleMedium,
    fontWeight: '600',
    color: light.onSurface,
    flex: 1,
  },
  titleRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 0,
  },
  price: {
    ...typeScale.bodyMedium,
    color: light.onSurfaceVariant,
  },
  association: {
    ...typeScale.bodySmall,
    color: light.onSurfaceVariant,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  metaItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
    marginRight: spacing.sm,
  },
  metaItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
    flexShrink: 0,
  },
  metaText: {
    ...typeScale.bodySmall,
    color: light.onSurfaceVariant,
    flex: 1,
  },
  metaTextRight: {
    ...typeScale.bodySmall,
    color: light.onSurfaceVariant,
  },
  enrolledBadge: {
    backgroundColor: brand.enrolled,
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  enrolledText: {
    ...typeScale.labelSmall,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  compactShadow: {
    borderRadius: RADIUS,
    marginHorizontal: spacing.base,
    marginBottom: spacing.sm,
    backgroundColor: brand.cardBackground,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  compactCard: {
    borderRadius: RADIUS,
    overflow: 'hidden',
    backgroundColor: brand.cardBackground,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  compactRight: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
});
