import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Event } from '../../model/event/Event';
import { brand, typeScale, spacing, useDynamicColors } from '../theme';

interface CalendarCardProps {
  event: Event;
  isEnrolled?: boolean;
  onPress: () => void;
}

function parseDateLabel(isoString: string): { month: string; day: string } {
  try {
    const d = new Date(isoString)
    if (isNaN(d.getTime())) return { month: '?', day: '?' }
    return {
      month: d.toLocaleString('en', { month: 'short' }).toUpperCase(),
      day: String(d.getDate()),
    }
  } catch {
    return { month: '?', day: '?' }
  }
}

const ACCENT_ENROLLED = '#4CAF50';

export function CalendarCard({ event, isEnrolled = false, onPress }: CalendarCardProps) {
  const { colors, cardBg } = useDynamicColors();
  const { month, day } = parseDateLabel(event.start_date)
  const accentColor = isEnrolled ? ACCENT_ENROLLED : colors.primary

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.shadow, { backgroundColor: cardBg }, pressed && styles.pressed]}
    >
      <View style={[styles.card, { backgroundColor: cardBg }]}>
        <View style={styles.dateColumn}>
          <View style={[styles.accentBar, { backgroundColor: accentColor }]} />
          <View style={styles.dateText}>
            <Text style={[styles.dateMonth, { color: accentColor }]}>{month}</Text>
            <Text style={[styles.dateDay, { color: accentColor }]}>{day}</Text>
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />

        <View style={styles.textBlock}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: colors.onSurface }]} numberOfLines={1}>{event.title}</Text>
            {isEnrolled && (
              <View style={styles.enrolledBadge}>
                <Text style={styles.enrolledText}>Enrolled</Text>
              </View>
            )}
          </View>
          <Text style={[styles.association, { color: colors.onSurfaceVariant }]} numberOfLines={1}>{event.category}</Text>
        </View>

        <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceVariant} />
      </View>
    </Pressable>
  );
}

export default CalendarCard;

const styles = StyleSheet.create({
  shadow: {
    borderRadius: 14,
    marginHorizontal: spacing.base,
    marginBottom: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
    elevation: 4,
  },
  card: {
    borderRadius: 14,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingRight: spacing.md,
    gap: spacing.md,
  },
  pressed: { opacity: 0.85 },
  dateColumn: { flexDirection: 'row', alignItems: 'center', width: 60, flexShrink: 0 },
  accentBar: {
    width: 4, height: 44, borderRadius: 2,
    marginLeft: spacing.md, marginRight: spacing.sm,
  },
  dateText: { alignItems: 'center' },
  dateMonth: { ...typeScale.labelSmall, fontWeight: '700', letterSpacing: 0.5 },
  dateDay: { ...typeScale.titleSmall, fontWeight: '800', lineHeight: 20 },
  divider: { width: StyleSheet.hairlineWidth, height: 40 },
  textBlock: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...typeScale.titleSmall, fontWeight: '600', flex: 1 },
  association: { ...typeScale.bodySmall, marginTop: 2 },
  enrolledBadge: {
    backgroundColor: brand.enrolled,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexShrink: 0,
  },
  enrolledText: { ...typeScale.labelSmall, color: '#FFFFFF', fontWeight: '500' },
});
