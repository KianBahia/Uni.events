// Sign-in / Sign-up screen — email + password auth via Supabase
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSignInViewModel } from '../src/ui/hooks/useSignInViewModel';
import { userRepositoryLocal } from '../src/model/user/userRepositoryLocal';
import { brand, typeScale, spacing, useDynamicColors } from '../src/ui/theme';

const USE_LOCAL_DATA = process.env.EXPO_PUBLIC_USE_LOCAL_DATA !== 'false';

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const vm = useSignInViewModel();
  const [showPassword, setShowPassword] = useState(false);
  const { isDark, colors, pageBg, cardBg } = useDynamicColors();

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: pageBg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Brand */}
        <Text style={styles.brand}>Uni.Events</Text>
        <Text style={[styles.tagline, { color: colors.onSurfaceVariant }]}>Your campus, connected.</Text>

        {/* Card */}
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <Text style={[styles.cardTitle, { color: colors.onSurface }]}>
            {vm.mode === 'sign-in' ? 'Sign In' : 'Create Account'}
          </Text>

          {/* Mode toggle */}
          <View style={styles.toggleRow}>
            <Text style={[styles.toggleText, { color: colors.onSurfaceVariant }]}>
              {vm.mode === 'sign-in' ? "Don't have an account? " : 'Already have an account? '}
            </Text>
            <Pressable onPress={vm.toggleMode}>
              <Text style={[styles.toggleLink, { color: colors.primary }]}>
                {vm.mode === 'sign-in' ? 'Sign Up' : 'Sign In'}
              </Text>
            </Pressable>
          </View>

          {/* Error / Info banners */}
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

          {/* Display name — sign-up only */}
          {vm.mode === 'sign-up' && (
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.onSurfaceVariant }]}>Your name</Text>
              <View style={[styles.inputBox, { borderColor: colors.outlineVariant, backgroundColor: pageBg }]}>
                <TextInput
                  style={[styles.input, { color: colors.onSurface }]}
                  value={vm.displayName}
                  onChangeText={vm.setDisplayName}
                  placeholder="First name or display name"
                  placeholderTextColor={colors.onSurfaceVariant}
                  autoCapitalize="words"
                  returnKeyType="next"
                />
              </View>
            </View>
          )}

          {/* Email */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.onSurfaceVariant }]}>University email</Text>
            <View style={[styles.inputBox, { borderColor: colors.outlineVariant, backgroundColor: pageBg }]}>
              <TextInput
                style={[styles.input, { color: colors.onSurface }]}
                value={vm.email}
                onChangeText={vm.setEmail}
                placeholder="you@epfl.ch"
                placeholderTextColor={colors.onSurfaceVariant}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
              />
            </View>
          </View>

          {/* Password */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.onSurfaceVariant }]}>Password</Text>
            <View style={[styles.inputBox, { borderColor: colors.outlineVariant, backgroundColor: pageBg }]}>
              <TextInput
                style={[styles.input, { flex: 1, color: colors.onSurface }]}
                value={vm.password}
                onChangeText={vm.setPassword}
                placeholder="••••••••"
                placeholderTextColor={colors.onSurfaceVariant}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                returnKeyType={vm.mode === 'sign-up' ? 'next' : 'done'}
                onSubmitEditing={vm.mode === 'sign-in' ? vm.submit : undefined}
              />
              <Pressable onPress={() => setShowPassword(v => !v)} hitSlop={8}>
                <Ionicons
                  name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                  size={20}
                  color={colors.onSurfaceVariant}
                />
              </Pressable>
            </View>
          </View>

          {/* Confirm password — sign-up only */}
          {vm.mode === 'sign-up' && (
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.onSurfaceVariant }]}>Confirm password</Text>
              <View style={[styles.inputBox, { borderColor: colors.outlineVariant, backgroundColor: pageBg }]}>
                <TextInput
                  style={[styles.input, { color: colors.onSurface }]}
                  value={vm.confirmPassword}
                  onChangeText={vm.setConfirmPassword}
                  placeholder="••••••••"
                  placeholderTextColor={colors.onSurfaceVariant}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  returnKeyType="done"
                  onSubmitEditing={vm.submit}
                />
              </View>
            </View>
          )}

          {/* Forgot password — sign-in only */}
          {vm.mode === 'sign-in' && (
            <Pressable onPress={vm.forgotPassword} style={styles.forgotRow}>
              <Text style={[styles.forgotText, { color: colors.primary }]}>Forgot Password?</Text>
            </Pressable>
          )}

          {/* Submit button */}
          <Pressable
            style={({ pressed }) => [styles.submitButton, pressed && { opacity: 0.85 }]}
            onPress={vm.submit}
            disabled={vm.loading}
          >
            {vm.loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitText}>
                {vm.mode === 'sign-in' ? 'Sign In' : 'Create Account'}
              </Text>
            )}
          </Pressable>

          {/* Supported universities hint */}
          <Text style={[styles.hint, { color: colors.onSurfaceVariant }]}>
            Supported: epfl.ch · ethz.ch · ed.ac.uk · cam.ac.uk · imperial.ac.uk
          </Text>

          {/* Dev bypass — only in local-data mode */}
          {USE_LOCAL_DATA && <DevBypass />}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function DevBypass() {
  const router = useRouter();
  const { colors } = useDynamicColors();
  return (
    <Pressable
      style={({ pressed }) => [styles.devButton, { backgroundColor: colors.surfaceVariant }, pressed && { opacity: 0.8 }]}
      onPress={() => {
        userRepositoryLocal.simulateLogin('user202');
        router.replace('/(tabs)');
      }}
    >
      <Ionicons name="code-slash-outline" size={16} color={colors.onSurfaceVariant} />
      <Text style={[styles.devText, { color: colors.onSurfaceVariant }]}>Dev: Skip auth (local mock data)</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.base,
  },
  brand: {
    ...typeScale.displaySmall,
    fontWeight: '800',
    color: brand.lifeRed,
    marginBottom: spacing.xs,
  },
  tagline: {
    ...typeScale.bodyMedium,
    marginBottom: spacing['3xl'],
  },
  card: {
    width: '100%',
    borderRadius: 20,
    padding: spacing.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.10,
    shadowRadius: 20,
    elevation: 6,
    gap: spacing.base,
  },
  cardTitle: {
    ...typeScale.headlineSmall,
    fontWeight: '800',
    textAlign: 'center',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  toggleText: { ...typeScale.bodyMedium },
  toggleLink: { ...typeScale.bodyMedium, fontWeight: '600' },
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
  bannerInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    borderRadius: 10,
    padding: spacing.sm,
  },
  bannerInfoText: {
    ...typeScale.bodySmall,
    flex: 1,
    lineHeight: 18,
  },
  fieldGroup: { gap: spacing.xs },
  fieldLabel: { ...typeScale.labelLarge, fontWeight: '500' },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  input: {
    ...typeScale.bodyMedium,
    flex: 1,
    padding: 0,
  },
  forgotRow: { alignSelf: 'flex-end' },
  forgotText: { ...typeScale.bodySmall, fontWeight: '600' },
  submitButton: {
    backgroundColor: '#E92F31',
    borderRadius: 12,
    paddingVertical: spacing.base,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
    shadowColor: '#E92F31',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.30,
    shadowRadius: 8,
    elevation: 4,
  },
  submitText: { ...typeScale.titleSmall, fontWeight: '700', color: '#FFFFFF' },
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
  },
  devText: { ...typeScale.bodySmall },
});
