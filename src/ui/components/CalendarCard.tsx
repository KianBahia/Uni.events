// List-view event row — date displayed as a clean text column with a left accent bar,
// no filled colour box. More legible and easier on the eye than a solid red square.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Event } from '../../model/event/Event';
import { light, brand, typeScale, spacing } from '../theme';

interface CalendarCardProps {
  event: Event;
  isEnrolled?: boolean;
  onPress: () => void;
}

function parseDateLabel(time: string): { month: string; day: string } {
  try {
    const datePart = time.trim().substring(0, 10);
    const d = new Date(datePart + 'T00:00:00');
    if (isNaN(d.getTime())) return { month: '?', day: '?' };
    return {
      month: d.toLocaleString('en', { month: 'short' }).toUpperCase(),
      day: String(d.getDate()),
    };
  } catch {
    return { month: '?', day: '?' };
  }
}

export function CalendarCard({ event, isEnrolled = false, onPress }: CalendarCardProps) {
  const { month, day } = parseDateLabel(event.time);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.shadow, pressed && styles.pressed]}
    >
      <View style={styles.card}>
        {/* Left accent bar + date text */}
        <View style={styles.dateColumn}>
          <View style={[styles.accentBar, isEnrolled && styles.accentBarEnrolled]} />
          <View style={styles.dateText}>
            <Text style={[styles.dateMonth, isEnrolled && styles.dateAccentEnrolled]}>{month}</Text>
            <Text style={[styles.dateDay, isEnrolled && styles.dateAccentEnrolled]}>{day}</Text>
          </View>
        </View>

        {/* Vertical divider */}
        <View style={styles.divider} />

        {/* Title + association */}
        <View style={styles.textBlock}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1}>{event.title}</Text>
            {isEnrolled && (
              <View style={styles.enrolledBadge}>
                <Text style={styles.enrolledText}>Enrolled</Text>
              </View>
            )}
          </View>
          <Text style={styles.association} numberOfLines={1}>{event.association.name}</Text>
        </View>

        <Ionicons name="chevron-forward" size={18} color={light.onSurfaceVariant} />
      </View>
    </Pressable>
  );
}

export default CalendarCard;

const ACCENT = light.primary;       // teal — default accent
const ACCENT_ENROLLED = '#4CAF50';  // green when enrolled

const styles = StyleSheet.create({
  shadow: {
    borderRadius: 14,
    marginHorizontal: spacing.base,
    marginBottom: spacing.sm,
    backgroundColor: brand.cardBackground,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
    elevation: 4,
  },
  card: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: brand.cardBackground,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingRight: spacing.md,
    gap: spacing.md,
  },
  pressed: { opacity: 0.85 },

  dateColumn: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 60,
    flexShrink: 0,
  },
  accentBar: {
    width: 4,
    height: 44,
    borderRadius: 2,
    backgroundColor: ACCENT,
    marginLeft: spacing.md,
    marginRight: spacing.sm,
  },
  accentBarEnrolled: { backgroundColor: ACCENT_ENROLLED },
  dateText: { alignItems: 'center' },
  dateMonth: {
    ...typeScale.labelSmall,
    color: ACCENT,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  dateDay: {
    ...typeScale.titleSmall,
    color: ACCENT,
    fontWeight: '800',
    lineHeight: 20,
  },
  dateAccentEnrolled: { color: ACCENT_ENROLLED },

  divider: {
    width: StyleSheet.hairlineWidth,
    height: 40,
    backgroundColor: light.outlineVariant,
  },

  textBlock: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: {
    ...typeScale.titleSmall,
    fontWeight: '600',
    color: light.onSurface,
    flex: 1,
  },
  association: {
    ...typeScale.bodySmall,
    color: light.onSurfaceVariant,
    marginTop: 2,
  },
  enrolledBadge: {
    backgroundColor: brand.enrolled,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexShrink: 0,
  },
  enrolledText: {
    ...typeScale.labelSmall,
    color: '#FFFFFF',
    fontWeight: '500',
  },
});
