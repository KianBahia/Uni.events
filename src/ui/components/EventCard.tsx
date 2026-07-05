// Mirrors EventCard.kt and CompactEventCard.kt
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Event, formatEventPrice } from '../../model/event/Event';
import { brand, typeScale, spacing, useDynamicColors } from '../theme';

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

function parseDateLabel(iso: string): { month: string; day: string } {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return { month: '?', day: '?' };
    return { month: d.toLocaleString('en', { month: 'short' }).toUpperCase(), day: String(d.getDate()) };
  } catch {
    return { month: '?', day: '?' };
  }
}

/** Replaces the price with a plain (uncircled) check + "Enrolled" — avoids reading as a verified badge. */
function EnrolledLabel({ small = false }: { small?: boolean }) {
  return (
    <View style={styles.enrolledLabel}>
      <Ionicons testID="enrolled-check" name="checkmark" size={small ? 14 : 16} color={brand.enrolled} />
      <Text style={[styles.price, small && styles.compactMetaText, { color: brand.enrolled, fontWeight: '600' }]}>
        Enrolled
      </Text>
    </View>
  );
}

interface EventCardProps {
  event: Event;
  isEnrolled: boolean;
  associationName?: string;
  onPress: () => void;
}

export function EventCard({ event, isEnrolled, associationName, onPress }: EventCardProps) {
  const { colors, cardBg } = useDynamicColors();
  const loc = event.location_name ? shortLocation(event.location_name) : '';
  const price = formatEventPrice(event);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.shadow, { backgroundColor: cardBg }, pressed && styles.cardPressed]}
    >
      <View style={[styles.card, { backgroundColor: cardBg }]}>
        <Image
          source={{ uri: event.image_url ?? FALLBACK_IMAGE }}
          style={styles.banner}
          contentFit="cover"
          transition={200}
        />

        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: colors.onSurface }]} numberOfLines={2}>
              {event.title}
            </Text>
            <View style={styles.titleRight}>
              {isEnrolled ? (
                <EnrolledLabel />
              ) : (
                <Text style={[styles.price, { color: colors.onSurfaceVariant }]}>{price}</Text>
              )}
              <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceVariant} />
            </View>
          </View>

          {associationName ? (
            <Text style={[styles.association, { color: colors.onSurfaceVariant }]}>{associationName}</Text>
          ) : null}

          <View style={styles.metaRow}>
            <View style={styles.metaItemLeft}>
              <Ionicons name="location-outline" size={14} color={colors.onSurfaceVariant} />
              <Text style={[styles.metaText, { color: colors.onSurfaceVariant }]} numberOfLines={1}>{loc || '—'}</Text>
            </View>
            <View style={styles.metaItemRight}>
              <Ionicons name="calendar-outline" size={14} color={colors.onSurfaceVariant} />
              <Text style={[styles.metaTextRight, { color: colors.onSurfaceVariant }]} numberOfLines={1}>{formatEventDate(event.start_date)}</Text>
            </View>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/** Compact horizontal variant used for shorter event lists (e.g. a profile's upcoming events) */
export function CompactEventCard({ event, isEnrolled, associationName, onPress }: EventCardProps) {
  const { colors, cardBg } = useDynamicColors();
  const { month, day } = parseDateLabel(event.start_date);
  const loc = event.location_name ? shortLocation(event.location_name) : '';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.compactShadow, { backgroundColor: cardBg }, pressed && styles.cardPressed]}
    >
      <View style={[styles.compactCard, { backgroundColor: cardBg }]}>
        <View style={styles.compactDateColumn}>
          <Text style={[styles.compactDateMonth, { color: colors.onSurfaceVariant }]}>{month}</Text>
          <Text style={[styles.compactDateDay, { color: colors.onSurface }]}>{day}</Text>
        </View>

        <View style={[styles.compactDivider, { backgroundColor: colors.outlineVariant }]} />

        <View style={styles.compactBody}>
          <Text style={[styles.compactTitle, { color: colors.onSurface }]} numberOfLines={1}>{event.title}</Text>
          {associationName ? (
            <Text style={[styles.association, { color: colors.onSurfaceVariant }]} numberOfLines={1}>{associationName}</Text>
          ) : null}
          <View style={styles.compactMetaRow}>
            <View style={styles.metaItemLeft}>
              {loc ? (
                <>
                  <Ionicons name="location-outline" size={12} color={colors.onSurfaceVariant} />
                  <Text style={[styles.compactMetaText, { color: colors.onSurfaceVariant }]} numberOfLines={1}>{loc}</Text>
                </>
              ) : null}
            </View>
            {isEnrolled ? (
              <EnrolledLabel small />
            ) : (
              <Text style={[styles.price, { color: colors.onSurfaceVariant }]}>{formatEventPrice(event)}</Text>
            )}
          </View>
        </View>

        <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceVariant} />
      </View>
    </Pressable>
  );
}

export default EventCard;

const RADIUS = 14;

const styles = StyleSheet.create({
  shadow: {
    borderRadius: RADIUS,
    marginHorizontal: spacing.base,
    marginBottom: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 8,
  },
  card: {
    borderRadius: RADIUS,
    overflow: 'hidden',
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
    flex: 1,
  },
  enrolledLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  titleRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 0,
  },
  price: { ...typeScale.bodyMedium },
  association: { ...typeScale.bodySmall, marginTop: 2 },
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
  metaText: { ...typeScale.bodySmall, flex: 1 },
  metaTextRight: { ...typeScale.bodySmall },
  compactShadow: {
    borderRadius: RADIUS,
    marginHorizontal: spacing.base,
    marginBottom: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
    elevation: 4,
  },
  compactCard: {
    borderRadius: RADIUS,
    overflow: 'hidden',
    paddingVertical: spacing.md,
    paddingRight: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  compactDateColumn: {
    width: 44,
    alignItems: 'center',
    marginLeft: spacing.md,
    flexShrink: 0,
  },
  compactDateMonth: { ...typeScale.labelSmall, fontWeight: '700', letterSpacing: 0.5 },
  compactDateDay: { ...typeScale.titleSmall, fontWeight: '800', lineHeight: 20 },
  compactDivider: { width: StyleSheet.hairlineWidth, height: 36 },
  compactBody: { flex: 1 },
  compactTitle: {
    ...typeScale.titleMedium,
    fontWeight: '600',
  },
  compactMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  compactMetaText: { ...typeScale.bodySmall },
});
