// Apple-style segmented control — mirrors DisplayedSubscriptionFilter.kt
// Uses the native iOS pill-within-rounded-rect pattern.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SubscriptionFilter as FilterValue } from '../../model/enums/SubscriptionFilter';
import { typeScale, spacing, useDynamicColors } from '../theme';

interface SubscriptionFilterProps {
  selected: FilterValue;
  onSelect: (value: FilterValue) => void;
  subscribedLabel: string;
  allLabel: string;
}

export function SubscriptionFilter({
  selected,
  onSelect,
  subscribedLabel,
  allLabel,
}: SubscriptionFilterProps) {
  const { colors, isDark } = useDynamicColors();
  // Active pill: white in light mode, slightly elevated dark in dark mode
  const activeSegmentBg = isDark ? '#2C2F33' : '#FFFFFF';

  return (
    <View style={[styles.track, { backgroundColor: colors.surfaceVariant }]}>
      <Segment
        label={subscribedLabel}
        active={selected === FilterValue.Subscribed}
        activeColor={colors.onSurface}
        inactiveColor={colors.onSurfaceVariant}
        activeBg={activeSegmentBg}
        onPress={() => onSelect(FilterValue.Subscribed)}
      />
      <Segment
        label={allLabel}
        active={selected === FilterValue.All}
        activeColor={colors.onSurface}
        inactiveColor={colors.onSurfaceVariant}
        activeBg={activeSegmentBg}
        onPress={() => onSelect(FilterValue.All)}
      />
    </View>
  );
}

function Segment({
  label,
  active,
  activeColor,
  inactiveColor,
  activeBg,
  onPress,
}: {
  label: string;
  active: boolean;
  activeColor: string;
  inactiveColor: string;
  activeBg: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.segment,
        active && [styles.segmentActive, { backgroundColor: activeBg }],
      ]}
    >
      <Text style={[
        styles.label,
        { color: active ? activeColor : inactiveColor },
        active && styles.labelActive,
      ]}>
        {label}
      </Text>
    </Pressable>
  );
}

export default SubscriptionFilter;

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 2,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 8,
  },
  segmentActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
  },
  label: {
    ...typeScale.labelLarge,
    fontWeight: '400',
  },
  labelActive: {
    fontWeight: '600',
  },
});
