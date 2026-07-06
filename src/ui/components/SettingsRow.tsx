// Shared row/section/divider building blocks used across Profile and Settings screens.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { typeScale, spacing, useDynamicColors } from '../theme';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

interface SettingsRowProps {
  icon: IoniconsName;
  label: string;
  onPress: () => void;
  tint?: string;
  disabled?: boolean;
}

export function SettingsRow({ icon, label, onPress, tint, disabled = false }: SettingsRowProps) {
  const { colors, cardBg } = useDynamicColors();
  const rowTint = tint ?? colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? colors.surfaceVariant : cardBg },
      ]}
    >
      <View style={[styles.rowIcon, { backgroundColor: rowTint + '18' }]}>
        <Ionicons name={icon} size={20} color={rowTint} />
      </View>
      <Text style={[styles.rowLabel, { color: disabled ? colors.onSurfaceVariant : colors.onSurface }]}>
        {label}
      </Text>
      <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceVariant} />
    </Pressable>
  );
}

export function SectionCard({ children }: { children: React.ReactNode }) {
  const { cardBg } = useDynamicColors();
  return <View style={[styles.sectionCard, { backgroundColor: cardBg }]}>{children}</View>;
}

export function Divider() {
  const { colors } = useDynamicColors();
  return <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />;
}

export const styles = StyleSheet.create({
  sectionLabel: {
    ...typeScale.labelLarge,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },

  sectionCard: {
    borderRadius: 14,
    marginBottom: spacing.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    overflow: 'hidden',
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    ...typeScale.bodyLarge,
    flex: 1,
  },

  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: spacing.base + 36 + spacing.md,
  },
});
