// Sign-in screen — Microsoft Entra ID OAuth only. Students sign in with their
// existing university Microsoft account; there are no email/password fields.
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSignInViewModel } from '../src/ui/hooks/useSignInViewModel';
import { userRepositoryLocal } from '../src/model/user/userRepositoryLocal';
import { brand, typeScale, spacing, useDynamicColors } from '../src/ui/theme';

const USE_LOCAL_DATA = process.env.EXPO_PUBLIC_USE_LOCAL_DATA !== 'false';

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const vm = useSignInViewModel();
  const { isDark, colors, pageBg, cardBg } = useDynamicColors();

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: pageBg, paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <View style={styles.content}>
        {/* Brand */}
        <View style={styles.brandBlock}>
          <Text style={styles.brand}>Uni.Events</Text>
          <Text style={[styles.tagline, { color: colors.onSurfaceVariant }]}>
            Your campus, connected.
          </Text>
        </View>

        {/* Error banner */}
        {vm.error ? (
          <View style={[styles.bannerError, { backgroundColor: colors.errorContainer }]}>
            <Ionicons name="alert-circle-outline" size={18} color={colors.error} />
            <Text style={[styles.bannerErrorText, { color: colors.error }]}>{vm.error}</Text>
          </View>
        ) : null}

        {/* Microsoft sign-in button */}
        <Pressable
          onPress={vm.handleMicrosoftSignIn}
          disabled={vm.isLoading}
          style={({ pressed }) => [
            styles.msButton,
            { backgroundColor: cardBg, borderColor: colors.outlineVariant },
            pressed && { opacity: 0.85 },
            vm.isLoading && { opacity: 0.7 },
          ]}
        >
          {vm.isLoading ? (
            <>
              <ActivityIndicator color={colors.onSurface} />
              <Text style={[styles.msButtonText, { color: colors.onSurface }]}>
                {t('signin.signing_in')}
              </Text>
            </>
          ) : (
            <>
              <MicrosoftLogo />
              <Text style={[styles.msButtonText, { color: colors.onSurface }]}>
                {t('signin.with_microsoft')}
              </Text>
            </>
          )}
        </Pressable>

        <Text style={[styles.hint, { color: colors.onSurfaceVariant }]}>
          {t('signin.university_account_hint')}
        </Text>

        {/* Dev bypass — only in local-data mode */}
        {USE_LOCAL_DATA && <DevBypass isDark={isDark} />}
      </View>
    </View>
  );
}

/** Microsoft's four-square logo, drawn inline so we don't ship an image asset. */
function MicrosoftLogo() {
  return (
    <View style={styles.msLogo}>
      <View style={[styles.msSquare, { backgroundColor: '#F25022' }]} />
      <View style={[styles.msSquare, { backgroundColor: '#7FBA00' }]} />
      <View style={[styles.msSquare, { backgroundColor: '#00A4EF' }]} />
      <View style={[styles.msSquare, { backgroundColor: '#FFB900' }]} />
    </View>
  );
}

function DevBypass({ isDark }: { isDark: boolean }) {
  const router = useRouter();
  const { colors } = useDynamicColors();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.devButton,
        { backgroundColor: colors.surfaceVariant },
        pressed && { opacity: 0.8 },
      ]}
      onPress={() => {
        userRepositoryLocal.simulateLogin('user202');
        router.replace('/(tabs)');
      }}
    >
      <Ionicons name="code-slash-outline" size={16} color={colors.onSurfaceVariant} />
      <Text style={[styles.devText, { color: colors.onSurfaceVariant }]}>
        Dev: Skip auth (local mock data)
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.base,
  },
  brandBlock: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  brand: {
    ...typeScale.displaySmall,
    fontWeight: '800',
    color: brand.lifeRed,
    marginBottom: spacing.xs,
  },
  tagline: { ...typeScale.bodyMedium },
  bannerError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    borderRadius: 10,
    padding: spacing.sm,
  },
  bannerErrorText: {
    ...typeScale.bodySmall,
    flex: 1,
    lineHeight: 18,
  },
  msButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: 12,
    borderWidth: 1.5,
    paddingVertical: spacing.base,
    minHeight: 52,
  },
  msButtonText: {
    ...typeScale.titleSmall,
    fontWeight: '600',
  },
  msLogo: {
    width: 20,
    height: 20,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  msSquare: {
    width: 9,
    height: 9,
  },
  hint: {
    ...typeScale.labelSmall,
    textAlign: 'center',
    lineHeight: 16,
  },
  devButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: 8,
    marginTop: spacing.xl,
  },
  devText: { ...typeScale.bodySmall },
});
