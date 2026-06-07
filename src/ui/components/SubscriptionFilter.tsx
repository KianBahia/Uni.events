// Apple-style segmented control — mirrors DisplayedSubscriptionFilter.kt
// Uses the native iOS pill-within-rounded-rect pattern.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SubscriptionFilter as FilterValue } from '../../model/enums/SubscriptionFilter';
import { light, typeScale, spacing } from '../theme';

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
  return (
    <View style={styles.track}>
      <Segment
        label={subscribedLabel}
        active={selected === FilterValue.Subscribed}
        onPress={() => onSelect(FilterValue.Subscribed)}
      />
      <Segment
        label={allLabel}
        active={selected === FilterValue.All}
        onPress={() => onSelect(FilterValue.All)}
      />
    </View>
  );
}

function Segment({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.segment, active && styles.segmentActive]}>
      <Text style={[styles.label, active && styles.labelActive]}>{label}</Text>
    </Pressable>
  );
}

export default SubscriptionFilter;

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: light.surfaceVariant,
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
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
  },
  label: {
    ...typeScale.labelLarge,
    color: light.onSurfaceVariant,
    fontWeight: '400',
  },
  labelActive: {
    color: light.onSurface,
    fontWeight: '600',
  },
});
