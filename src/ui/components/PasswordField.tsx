// Secure password input shared by the change-password (R11) and reset-password (R19) screens.
// Extracted from app/settings/change-password.tsx. Optional label row and optional show/hide
// toggle. Any other TextInput prop (testID, accessibilityLabel, textContentType, autoComplete,
// returnKeyType, …) is passed straight through to the underlying TextInput.
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { typeScale, spacing, useDynamicColors } from '../theme';

export interface PasswordFieldProps extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  value: string;
  onChangeText: (text: string) => void;
  /** Label shown above the field; omitted when not given. */
  label?: string;
  /** Whether the password is shown in clear text (only meaningful with onToggleVisible). */
  visible?: boolean;
  /** Renders the eye toggle when provided. */
  onToggleVisible?: () => void;
}

export function PasswordField({
  value,
  onChangeText,
  label,
  visible = false,
  onToggleVisible,
  placeholder = '••••••••',
  ...inputProps
}: PasswordFieldProps) {
  const { colors, pageBg } = useDynamicColors();
  const input = (
    <View style={[styles.inputBox, { borderColor: colors.outlineVariant, backgroundColor: pageBg }]}>
      <TextInput
        style={[styles.input, { color: colors.onSurface }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.onSurfaceVariant}
        secureTextEntry={!visible}
        autoCapitalize="none"
        returnKeyType="done"
        {...inputProps}
      />
      {onToggleVisible ? (
        <Pressable onPress={onToggleVisible} hitSlop={8}>
          <Ionicons name={visible ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.onSurfaceVariant} />
        </Pressable>
      ) : null}
    </View>
  );

  if (!label) return input;
  return (
    <View style={styles.fieldGroup}>
      <Text style={[styles.fieldLabel, { color: colors.onSurfaceVariant }]}>{label}</Text>
      {input}
    </View>
  );
}

const styles = StyleSheet.create({
  fieldGroup: { gap: spacing.xs },
  fieldLabel: { ...typeScale.labelLarge, fontWeight: '500' },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: spacing.sm,
  },
  input: {
    ...typeScale.bodyMedium,
    flex: 1,
    padding: 0,
  },
});
