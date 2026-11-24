// R19 reset-password screen, reached via uni-events://reset-password from the password-reset email.
// The link arrives through Expo Router's route params: the URL fragment is under params['#'] and
// query values under their own keys (assumption A5). Spec: docs/testing/requirements.md (R19).
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useResetPasswordViewModel } from '../src/ui/hooks/useResetPasswordViewModel';
import { ActionButton } from '../src/ui/components/SubmitButton';
import { typeScale, spacing, useDynamicColors } from '../src/ui/theme';

type Params = Record<string, string | string[] | undefined>;

/** Rebuilds the deep link's query and fragment from route params so the view model can parse it. */
function linkFromParams(params: Params): string | null {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const query = Object.keys(params)
    .filter((k) => k !== '#' && first(params[k]) !== undefined)
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(first(params[k]) as string)}`)
    .join('&');
  const hash = first(params['#']);
  if (!query && !hash) return null;
  return `reset-password${query ? `?${query}` : ''}${hash ? `#${hash}` : ''}`;
}

export default function ResetPasswordScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams() as Params;
  const link = useMemo(() => linkFromParams(params), [params]);
  const vm = useResetPasswordViewModel(link);
  const { colors, pageBg } = useDynamicColors();

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: pageBg }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Stack.Screen options={{ title: t('reset_password.title') }} />

      {vm.linkState === 'invalid' ? (
        <View style={styles.invalidBox}>
          <Ionicons name="link-outline" size={32} color={colors.onSurfaceVariant} />
          <Text style={[styles.invalidTitle, { color: colors.onSurface }]}>
            {t('reset_password.invalid_link')}
          </Text>
          <Text style={[styles.invalidHint, { color: colors.onSurfaceVariant }]}>
            {t('reset_password.invalid_link_hint')}
          </Text>
        </View>
      ) : (
        <>
          {vm.error ? (
            <View style={[styles.bannerError, { backgroundColor: colors.errorContainer }]}>
              <Ionicons name="alert-circle-outline" size={16} color={colors.error} />
              <Text style={[styles.bannerErrorText, { color: colors.error }]}>{vm.error}</Text>
            </View>
          ) : null}

          <View style={[styles.inputBox, { borderColor: colors.outlineVariant, backgroundColor: pageBg }]}>
            <TextInput
              style={[styles.input, { color: colors.onSurface }]}
              value={vm.newPassword}
              onChangeText={vm.setNewPassword}
              placeholder={t('reset_password.new_placeholder')}
              placeholderTextColor={colors.onSurfaceVariant}
              secureTextEntry
              autoCapitalize="none"
              returnKeyType="next"
            />
          </View>
          <View style={[styles.inputBox, { borderColor: colors.outlineVariant, backgroundColor: pageBg }]}>
            <TextInput
              style={[styles.input, { color: colors.onSurface }]}
              value={vm.confirmPassword}
              onChangeText={vm.setConfirmPassword}
              placeholder={t('reset_password.confirm_placeholder')}
              placeholderTextColor={colors.onSurfaceVariant}
              secureTextEntry
              autoCapitalize="none"
              returnKeyType="done"
            />
          </View>

          <ActionButton
            label={t('reset_password.submit')}
            variant="primary"
            loading={vm.loading}
            onPress={vm.submit}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.base, gap: spacing.lg },

  invalidBox: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  invalidTitle: { ...typeScale.titleMedium, textAlign: 'center' },
  invalidHint: { ...typeScale.bodyMedium, textAlign: 'center' },

  bannerError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    borderRadius: 10,
    padding: spacing.md,
  },
  bannerErrorText: { ...typeScale.bodySmall, flex: 1, lineHeight: 18 },

  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  input: { ...typeScale.bodyMedium, flex: 1, padding: 0 },
});
