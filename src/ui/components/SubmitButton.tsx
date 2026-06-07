// General-purpose full-width action button used for:
//   - Enrol in event / Enrolled (EventDetails)
//   - Subscribe / Unsubscribe (AssociationDetails)
// Colours match the spec: red #E92F31 for primary action, grey #898989 for completed state.
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { typeScale, spacing } from '../theme';

export type ActionButtonVariant = 'primary' | 'done' | 'danger';

const BG: Record<ActionButtonVariant, string> = {
  primary: '#E92F31',
  done: '#898989',
  danger: '#E92F31',
};

interface ActionButtonProps {
  label: string;
  onPress: () => void;
  variant?: ActionButtonVariant;
  loading?: boolean;
  disabled?: boolean;
}

export function ActionButton({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
}: ActionButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: BG[variant] },
        (pressed || disabled) && { opacity: 0.8 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#FFF" />
      ) : (
        <Text style={styles.label}>{label}</Text>
      )}
    </Pressable>
  );
}

export default ActionButton;

const styles = StyleSheet.create({
  button: {
    borderRadius: 14,
    paddingVertical: spacing.base,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    ...typeScale.titleSmall,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
