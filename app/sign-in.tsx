// Sign-in screen — mirrors SignInScreen.kt
// Three auth paths:
//   1. Email + password  — UI complete, backend pending (Supabase Auth)
//   2. Google OAuth      — implemented via expo-auth-session (needs client IDs in .env)
//   3. Entra ID (EPFL)   — UI stub, backend pending (SAML/Azure AD)
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { Ionicons } from '@expo/vector-icons';
import { light, brand, typeScale, spacing } from '../src/ui/theme';
import { userRepositoryLocal } from '../src/model/user/userRepositoryLocal';
import { makeDefaultUser } from '../src/model/user/User';

// Required for expo-auth-session on iOS/Android — completes the auth session
// when the browser redirects back to the app.
WebBrowser.maybeCompleteAuthSession();

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // ── Form state ────────────────────────────────────────────────
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);

  // ── Google OAuth ──────────────────────────────────────────────
  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: WEB_CLIENT_ID,
    iosClientId: IOS_CLIENT_ID,
  });

  useEffect(() => {
    if (response?.type === 'success') {
      handleGoogleSuccess(response.authentication?.accessToken ?? '');
    } else if (response?.type === 'error') {
      Alert.alert('Google Sign-In failed', response.error?.message ?? 'Unknown error');
    }
  }, [response]);

  const handleGoogleSuccess = async (accessToken: string) => {
    setLoading(true);
    try {
      // Fetch Google profile
      const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const profile = await profileRes.json();

      const userId = `google_${profile.sub}`;
      const existing = await userRepositoryLocal.getUser(userId);
      if (!existing) {
        await userRepositoryLocal.createUser({
          ...makeDefaultUser(userId, profile.name ?? profile.email ?? 'User'),
          photoUrl: profile.picture ?? null,
        });
      }
      userRepositoryLocal.simulateLogin(userId);
      router.replace('/(tabs)');
    } catch (e) {
      Alert.alert('Sign-in error', 'Could not complete Google sign-in.');
    } finally {
      setLoading(false);
    }
  };

  // ── Email/password submit ─────────────────────────────────────
  const handleEmailSignIn = () => {
    Alert.alert(
      'Coming Soon',
      'Email & password login will be available once Supabase Auth is configured. Use Google sign-in for now.'
    );
  };

  // ── Entra ID (EPFL SSO) ───────────────────────────────────────
  const handleEntraSignIn = () => {
    Alert.alert('Coming Soon', 'EPFL student login (Entra ID / Azure AD) is not yet configured.');
  };

  // ── Dev quick-login (only shown when no Google client ID) ─────
  const handleDevLogin = async () => {
    userRepositoryLocal.simulateLogin('user202'); // Bella — has subscriptions
    router.replace('/(tabs)');
  };

  const googleConfigured = WEB_CLIENT_ID.length > 0 || IOS_CLIENT_ID.length > 0;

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

        {/* Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Login</Text>
          <View style={styles.signUpRow}>
            <Text style={styles.signUpText}>Don't have an account? </Text>
            <Pressable onPress={() => Alert.alert('Coming Soon', 'Account creation coming soon.')}>
              <Text style={styles.signUpLink}>Sign Up</Text>
            </Pressable>
          </View>

          {/* Email */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Email</Text>
            <View style={styles.inputBox}>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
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
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={light.onSurfaceVariant}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                returnKeyType="done"
                onSubmitEditing={handleEmailSignIn}
              />
              <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                <Ionicons
                  name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                  size={20}
                  color={light.onSurfaceVariant}
                />
              </Pressable>
            </View>
          </View>

          {/* Remember me + Forgot password */}
          <View style={styles.optionsRow}>
            <Pressable
              style={styles.rememberRow}
              onPress={() => setRememberMe((v) => !v)}
            >
              <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                {rememberMe && <Ionicons name="checkmark" size={12} color="#FFFFFF" />}
              </View>
              <Text style={styles.rememberText}>Remember me</Text>
            </Pressable>
            <Pressable
              onPress={() => Alert.alert('Coming Soon', 'Password reset coming soon.')}
            >
              <Text style={styles.forgotText}>Forgot Password?</Text>
            </Pressable>
          </View>

          {/* Log In button */}
          <Pressable
            style={({ pressed }) => [styles.loginButton, pressed && { opacity: 0.85 }]}
            onPress={handleEmailSignIn}
          >
            <Text style={styles.loginButtonText}>Log In</Text>
          </Pressable>

          {/* Divider */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>Or</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Google */}
          <Pressable
            style={({ pressed }) => [styles.oauthButton, pressed && { opacity: 0.85 }]}
            onPress={() => {
              if (!googleConfigured) {
                Alert.alert(
                  'Google Sign-In not configured',
                  'Add EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID and EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID to your .env file. See .env.example for instructions.'
                );
                return;
              }
              promptAsync();
            }}
            disabled={loading || !request}
          >
            {loading ? (
              <ActivityIndicator size="small" color={light.onSurface} />
            ) : (
              <>
                <GoogleLogo />
                <Text style={styles.oauthText}>Continue with Google</Text>
              </>
            )}
          </Pressable>

          {/* Entra ID */}
          <Pressable
            style={({ pressed }) => [styles.oauthButton, pressed && { opacity: 0.85 }]}
            onPress={handleEntraSignIn}
          >
            <EntraLogo />
            <Text style={styles.oauthText}>Continue with Entra ID</Text>
          </Pressable>

          {/* Dev bypass — only shown when Google client IDs are not set */}
          {!googleConfigured && (
            <Pressable
              style={({ pressed }) => [styles.devButton, pressed && { opacity: 0.8 }]}
              onPress={handleDevLogin}
            >
              <Ionicons name="code-slash-outline" size={16} color={light.onSurfaceVariant} />
              <Text style={styles.devText}>Dev: Enter as Bella (mock user)</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ── Inline brand logos (SVG-free, pure JS) ───────────────────────

function GoogleLogo() {
  return (
    <View style={logoStyles.gWrap}>
      <Text style={logoStyles.gB}>G</Text>
    </View>
  );
}

function EntraLogo() {
  return (
    <View style={logoStyles.eWrap}>
      <Ionicons name="diamond" size={20} color="#0078D4" />
    </View>
  );
}

const logoStyles = StyleSheet.create({
  gWrap: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E0E0E0' },
  gB: { fontSize: 14, fontWeight: '700', color: '#4285F4' },
  eWrap: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
});

// ── Styles ────────────────────────────────────────────────────────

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
  signUpRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  signUpText: { ...typeScale.bodyMedium, color: light.onSurfaceVariant },
  signUpLink: { ...typeScale.bodyMedium, color: light.primary, fontWeight: '600' },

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

  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rememberRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: light.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: light.primary, borderColor: light.primary },
  rememberText: { ...typeScale.bodySmall, color: light.onSurface },
  forgotText: { ...typeScale.bodySmall, color: light.primary, fontWeight: '600' },

  loginButton: {
    backgroundColor: '#E92F31',
    borderRadius: 12,
    paddingVertical: spacing.base,
    alignItems: 'center',
    shadowColor: '#E92F31',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.30,
    shadowRadius: 8,
    elevation: 4,
  },
  loginButtonText: { ...typeScale.titleSmall, fontWeight: '700', color: '#FFFFFF' },

  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: light.outlineVariant },
  dividerText: { ...typeScale.bodySmall, color: light.onSurfaceVariant },

  oauthButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: light.outlineVariant,
    paddingVertical: spacing.md,
    backgroundColor: '#FFFFFF',
  },
  oauthText: { ...typeScale.bodyMedium, fontWeight: '600', color: light.onSurface },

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
