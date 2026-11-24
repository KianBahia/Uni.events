// Settings screen — pure app preferences, reached via the gear icon on the Profile tab.
// Profile/friends/admin content lives on the Profile tab instead.
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { typeScale, spacing, useDynamicColors } from '../../src/ui/theme';
import { useThemeStore } from '../../src/model/store/themeStore';
import { supabase } from '../../src/model/db/supabaseClient';
import { removePushToken } from '../../src/model/notifications/pushTokens';
import { SettingsRow, SectionCard, Divider, styles as rowStyles } from '../../src/ui/components/SettingsRow';
import { clearCachedProfile } from '../../src/ui/hooks/useProfileViewModel';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isDark, colors, pageBg, cardBg } = useDynamicColors();
  const { setPreference } = useThemeStore();
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          clearCachedProfile();
          // Release this device's push token first, while still signed in, so the next user on this
          // device can own it (findings 14/15). It uses the token saved this session: no permission prompt.
          await removePushToken();
          await supabase.auth.signOut();
        },
      },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'This permanently deletes your account and all your data — friends, enrollments, and club subscriptions. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsDeletingAccount(true);
            const { data, error } = await supabase.functions.invoke('delete-account');
            // functions.invoke returns a non-2xx response as a FunctionsHttpError whose
            // real message is the JSON body on error.context — pull it out so a failure
            // shows the actual reason (e.g. "Function not found", a FK error) instead of
            // a generic "try again".
            let failure: string | null = null;
            if (error) {
              failure = error.message;
              const ctx = (error as { context?: Response }).context;
              if (ctx && typeof ctx.json === 'function') {
                try {
                  const body = await ctx.json();
                  if (body?.error) failure = body.error;
                } catch {
                  // response body wasn't JSON — fall back to error.message
                }
              }
            } else if (data?.error) {
              failure = data.error;
            }
            if (failure) {
              setIsDeletingAccount(false);
              Alert.alert('Could not delete account', failure);
              return;
            }
            // The auth user is gone server-side; sign out locally to clear the
            // session and let the app's auth listener redirect to sign-in.
            clearCachedProfile();
            await supabase.auth.signOut();
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: pageBg }]}
      contentContainerStyle={{
        paddingTop: spacing.md,
        paddingBottom: insets.bottom + 80,
        paddingHorizontal: spacing.base,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Appearance section */}
      <Text style={[rowStyles.sectionLabel, { color: colors.onSurfaceVariant }]}>Appearance</Text>
      <SectionCard>
        <View style={[rowStyles.row, { backgroundColor: cardBg }]}>
          <View style={[rowStyles.rowIcon, { backgroundColor: '#7C3AED18' }]}>
            <Ionicons name="moon-outline" size={20} color="#7C3AED" />
          </View>
          <Text style={[rowStyles.rowLabel, { color: colors.onSurface }]}>Dark Mode</Text>
          <Switch
            value={isDark}
            onValueChange={(v) => setPreference(v ? 'dark' : 'light')}
            trackColor={{ false: colors.outlineVariant, true: colors.primary }}
            thumbColor="#FFFFFF"
          />
        </View>
      </SectionCard>

      {/* Preferences section */}
      <Text style={[rowStyles.sectionLabel, { color: colors.onSurfaceVariant }]}>Preferences</Text>
      <SectionCard>
        <SettingsRow
          icon="notifications-outline"
          label="Notifications & Privacy"
          onPress={() => router.push('/settings/notifications')}
        />
        <Divider />
        <SettingsRow
          icon="calendar-outline"
          label="Calendar Connection"
          onPress={() => {}}
          disabled
        />
      </SectionCard>

      {/* Sign out */}
      <Pressable
        onPress={handleSignOut}
        style={({ pressed }) => [styles.signOutButton, pressed && { opacity: 0.85 }]}
      >
        <Ionicons name="log-out-outline" size={22} color="#FFFFFF" />
        <Text style={styles.signOutLabel}>Sign Out</Text>
      </Pressable>

      {/* Delete account */}
      <Pressable
        onPress={handleDeleteAccount}
        disabled={isDeletingAccount}
        style={({ pressed }) => [styles.deleteAccountButton, (pressed || isDeletingAccount) && { opacity: 0.7 }]}
      >
        {isDeletingAccount ? (
          <ActivityIndicator color={colors.error} />
        ) : (
          <Text style={[styles.deleteAccountLabel, { color: colors.error }]}>Delete Account</Text>
        )}
      </Pressable>
      <Text style={[styles.deleteAccountCaption, { color: colors.onSurfaceVariant }]}>
        Permanently deletes your account and all your data.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: '#E92F31',
    borderRadius: 14,
    paddingVertical: spacing.base + 2,
    marginTop: spacing.sm,
    shadowColor: '#E92F31',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.30,
    shadowRadius: 8,
    elevation: 4,
  },
  signOutLabel: {
    ...typeScale.titleSmall,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  deleteAccountButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.base,
    marginTop: spacing.xl,
  },
  deleteAccountLabel: {
    ...typeScale.titleSmall,
    fontWeight: '600',
  },
  deleteAccountCaption: {
    ...typeScale.bodySmall,
    textAlign: 'center',
    marginTop: -spacing.sm,
  },
});
