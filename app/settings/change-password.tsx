// Change Password screen — reached from the Password row on Edit Profile.
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useChangePasswordViewModel } from '../../src/ui/hooks/useChangePasswordViewModel';
import { ActionButton } from '../../src/ui/components/SubmitButton';
import { brand, typeScale, spacing, useDynamicColors } from '../../src/ui/theme';

export default function ChangePasswordScreen() {
  const router = useRouter();
  const vm = useChangePasswordViewModel();
  const { isDark, colors, pageBg } = useDynamicColors();
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const handleSubmit = () => {
    vm.submit(() => {
      Alert.alert('Password Updated', 'Your password has been changed.');
      router.back();
    });
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: pageBg }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {vm.error ? (
        <View style={[styles.bannerError, { backgroundColor: colors.errorContainer }]}>
          <Ionicons name="alert-circle-outline" size={16} color={colors.error} />
          <Text style={[styles.bannerErrorText, { color: colors.error }]}>{vm.error}</Text>
        </View>
      ) : null}

      {vm.info ? (
        <View style={[styles.bannerInfo, { backgroundColor: isDark ? '#0D2E0D' : '#E8F5E9' }]}>
          <Ionicons name="checkmark-circle-outline" size={16} color={brand.enrolled} />
          <Text style={[styles.bannerInfoText, { color: isDark ? '#81C784' : '#2E7D32' }]}>{vm.info}</Text>
        </View>
      ) : null}

      <PasswordField
        label="Old password"
        value={vm.oldPassword}
        onChangeText={vm.setOldPassword}
        visible={showOld}
        onToggleVisible={() => setShowOld((v) => !v)}
      />
      <PasswordField
        label="New password"
        value={vm.newPassword}
        onChangeText={vm.setNewPassword}
        visible={showNew}
        onToggleVisible={() => setShowNew((v) => !v)}
      />
      <PasswordField
        label="Confirm password"
        value={vm.confirmPassword}
        onChangeText={vm.setConfirmPassword}
        visible={showNew}
        onToggleVisible={() => setShowNew((v) => !v)}
      />

      <Pressable onPress={vm.forgotPassword} disabled={vm.loading} style={styles.forgotRow} hitSlop={8}>
        <Text style={[styles.forgotText, { color: colors.primary }]}>
          Forgot your current password?
        </Text>
      </Pressable>

      <ActionButton
        label="Save"
        variant="primary"
        disabled={!vm.isFormValid}
        loading={vm.loading}
        onPress={handleSubmit}
      />
    </ScrollView>
  );
}

function PasswordField({
  label,
  value,
  onChangeText,
  visible,
  onToggleVisible,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  visible: boolean;
  onToggleVisible: () => void;
}) {
  const { colors, pageBg } = useDynamicColors();
  return (
    <View style={styles.fieldGroup}>
      <Text style={[styles.fieldLabel, { color: colors.onSurfaceVariant }]}>{label}</Text>
      <View style={[styles.inputBox, { borderColor: colors.outlineVariant, backgroundColor: pageBg }]}>
        <TextInput
          style={[styles.input, { color: colors.onSurface }]}
          value={value}
          onChangeText={onChangeText}
          placeholder="••••••••"
          placeholderTextColor={colors.onSurfaceVariant}
          secureTextEntry={!visible}
          autoCapitalize="none"
          returnKeyType="done"
        />
        <Pressable onPress={onToggleVisible} hitSlop={8}>
          <Ionicons name={visible ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.onSurfaceVariant} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.base, gap: spacing.lg },

  bannerError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    borderRadius: 10,
    padding: spacing.md,
  },
  bannerErrorText: {
    ...typeScale.bodySmall,
    flex: 1,
    lineHeight: 18,
  },

  bannerInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    borderRadius: 10,
    padding: spacing.md,
  },
  bannerInfoText: {
    ...typeScale.bodySmall,
    flex: 1,
    lineHeight: 18,
  },

  forgotRow: { alignSelf: 'flex-start' },
  forgotText: { ...typeScale.bodySmall, fontWeight: '600' },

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
