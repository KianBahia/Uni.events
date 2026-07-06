// Settings screen — pure app preferences, reached via the gear icon on the Profile tab.
// Profile/friends/admin content lives on the Profile tab instead.
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { typeScale, spacing, useDynamicColors } from '../../src/ui/theme';
import { useThemeStore } from '../../src/model/store/themeStore';
import { supabase } from '../../src/model/db/supabaseClient';
import { SettingsRow, SectionCard, Divider, styles as rowStyles } from '../../src/ui/components/SettingsRow';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isDark, colors, pageBg, cardBg } = useDynamicColors();
  const { setPreference } = useThemeStore();

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await supabase.auth.signOut();
        },
      },
    ]);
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
});
