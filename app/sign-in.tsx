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
import { light, brand, typeScale, spacing } from '../src/ui/theme';

const USE_LOCAL_DATA = process.env.EXPO_PUBLIC_USE_LOCAL_DATA !== 'false';

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const vm = useSignInViewModel();
  const [showPassword, setShowPassword] = useState(false);

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: brand.pageBackground }]}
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
        <Text style={styles.brand}>OnCampus</Text>
        <Text style={styles.tagline}>Your campus, connected.</Text>

        {/* Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {vm.mode === 'sign-in' ? 'Sign In' : 'Create Account'}
          </Text>

          {/* Mode toggle */}
          <View style={styles.toggleRow}>
            <Text style={styles.toggleText}>
              {vm.mode === 'sign-in' ? "Don't have an account? " : 'Already have an account? '}
            </Text>
            <Pressable onPress={vm.toggleMode}>
              <Text style={styles.toggleLink}>
                {vm.mode === 'sign-in' ? 'Sign Up' : 'Sign In'}
              </Text>
            </Pressable>
          </View>

          {/* Error / Info banners */}
          {vm.error ? (
            <View style={styles.bannerError}>
              <Ionicons name="alert-circle-outline" size={16} color={light.error} />
              <Text style={styles.bannerErrorText}>{vm.error}</Text>
            </View>
          ) : null}
          {vm.info ? (
            <View style={styles.bannerInfo}>
              <Ionicons name="checkmark-circle-outline" size={16} color={brand.enrolled} />
              <Text style={styles.bannerInfoText}>{vm.info}</Text>
            </View>
          ) : null}

          {/* Display name — sign-up only */}
          {vm.mode === 'sign-up' && (
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Your name</Text>
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.input}
                  value={vm.displayName}
                  onChangeText={vm.setDisplayName}
                  placeholder="First name or display name"
                  placeholderTextColor={light.onSurfaceVariant}
                  autoCapitalize="words"
                  returnKeyType="next"
                />
              </View>
            </View>
          )}

          {/* Email */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>University email</Text>
            <View style={styles.inputBox}>
              <TextInput
                style={styles.input}
                value={vm.email}
                onChangeText={vm.setEmail}
                placeholder="you@epfl.ch"
                placeholderTextColor={light.onSurfaceVariant}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
              />
            </View>
          </View>

          {/* Password */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Password</Text>
            <View style={styles.inputBox}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={vm.password}
                onChangeText={vm.setPassword}
                placeholder="••••••••"
                placeholderTextColor={light.onSurfaceVariant}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                returnKeyType={vm.mode === 'sign-up' ? 'next' : 'done'}
                onSubmitEditing={vm.mode === 'sign-in' ? vm.submit : undefined}
              />
              <Pressable onPress={() => setShowPassword(v => !v)} hitSlop={8}>
                <Ionicons
                  name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                  size={20}
                  color={light.onSurfaceVariant}
                />
              </Pressable>
            </View>
          </View>

          {/* Confirm password — sign-up only */}
          {vm.mode === 'sign-up' && (
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Confirm password</Text>
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.input}
                  value={vm.confirmPassword}
                  onChangeText={vm.setConfirmPassword}
                  placeholder="••••••••"
                  placeholderTextColor={light.onSurfaceVariant}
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
              <Text style={styles.forgotText}>Forgot Password?</Text>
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
          <Text style={styles.hint}>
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
  return (
    <Pressable
      style={({ pressed }) => [styles.devButton, pressed && { opacity: 0.8 }]}
      onPress={() => {
        userRepositoryLocal.simulateLogin('user202');
        router.replace('/(tabs)');
      }}
    >
      <Ionicons name="code-slash-outline" size={16} color={light.onSurfaceVariant} />
      <Text style={styles.devText}>Dev: Skip auth (local mock data)</Text>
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
    color: light.onSurfaceVariant,
    marginBottom: spacing['3xl'],
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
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
    color: light.onSurface,
    textAlign: 'center',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  toggleText: { ...typeScale.bodyMedium, color: light.onSurfaceVariant },
  toggleLink: { ...typeScale.bodyMedium, color: light.primary, fontWeight: '600' },
  bannerError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    backgroundColor: light.errorContainer,
    borderRadius: 10,
    padding: spacing.sm,
  },
  bannerErrorText: {
    ...typeScale.bodySmall,
    color: light.error,
    flex: 1,
    lineHeight: 18,
  },
  bannerInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    backgroundColor: '#E8F5E9',
    borderRadius: 10,
    padding: spacing.sm,
  },
  bannerInfoText: {
    ...typeScale.bodySmall,
    color: '#2E7D32',
    flex: 1,
    lineHeight: 18,
  },
  fieldGroup: { gap: spacing.xs },
  fieldLabel: { ...typeScale.labelLarge, color: light.onSurfaceVariant, fontWeight: '500' },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: light.outlineVariant,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: brand.pageBackground,
  },
  input: {
    ...typeScale.bodyMedium,
    color: light.onSurface,
    flex: 1,
    padding: 0,
  },
  forgotRow: { alignSelf: 'flex-end' },
  forgotText: { ...typeScale.bodySmall, color: light.primary, fontWeight: '600' },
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
    color: light.onSurfaceVariant,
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
    backgroundColor: light.surfaceVariant,
  },
  devText: { ...typeScale.bodySmall, color: light.onSurfaceVariant },
});
