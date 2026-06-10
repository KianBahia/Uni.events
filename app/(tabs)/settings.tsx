// Settings tab — mirrors SettingsScreen.kt
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { light, brand, typeScale, spacing } from '../../src/ui/theme';
import { useSettingsViewModel } from '../../src/ui/hooks/useSettingsViewModel';
import { supabase } from '../../src/model/db/supabaseClient';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

interface SettingsRowProps {
  icon: IoniconsName;
  label: string;
  onPress: () => void;
  tint?: string;
  disabled?: boolean;
}

function SettingsRow({ icon, label, onPress, tint, disabled = false }: SettingsRowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={[styles.rowIcon, { backgroundColor: (tint ?? light.primary) + '18' }]}>
        <Ionicons name={icon} size={20} color={tint ?? light.primary} />
      </View>
      <Text style={[styles.rowLabel, disabled && styles.rowLabelDisabled]}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={light.onSurfaceVariant} />
    </Pressable>
  );
}

function SectionCard({ children }: { children: React.ReactNode }) {
  return <View style={styles.sectionCard}>{children}</View>;
}

function Divider() {
  return <View style={styles.divider} />;
}

export default function SettingsTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isAdmin } = useSettingsViewModel();

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await supabase.auth.signOut();
          // _layout.tsx auth listener will redirect to /sign-in automatically
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingTop: insets.top + spacing.sm,
        paddingBottom: insets.bottom + 80,
        paddingHorizontal: spacing.base,
      }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.brandTitle}>OnCampus</Text>
      <Text style={styles.pageTitle}>Settings</Text>
      <View style={styles.titleDivider} />

      {/* Account section */}
      <Text style={styles.sectionLabel}>Account</Text>
      <SectionCard>
        <SettingsRow
          icon="person-outline"
          label="Manage Profile"
          onPress={() => router.push('/settings/manage-profile')}
        />
        <Divider />
        <SettingsRow
          icon="people-outline"
          label="Manage Friends"
          onPress={() => router.push('/settings/manage-friends')}
        />
        {isAdmin && (
          <>
            <Divider />
            <SettingsRow
              icon="terminal-outline"
              label="Admin Console"
              onPress={() => router.push('/admin')}
              tint="#7C3AED"
            />
          </>
        )}
      </SectionCard>

      {/* Features section — stubs for future implementation */}
      <Text style={styles.sectionLabel}>Features</Text>
      <SectionCard>
        <SettingsRow
          icon="book-outline"
          label="Create Study Group"
          onPress={() => {}}
          disabled
        />
        <Divider />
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
  root: { flex: 1, backgroundColor: brand.pageBackground },

  brandTitle: {
    ...typeScale.headlineSmall,
    fontWeight: '700',
    color: brand.lifeRed,
    marginBottom: spacing.xs,
  },
  pageTitle: {
    ...typeScale.headlineMedium,
    fontWeight: '700',
    color: light.onSurface,
  },
  titleDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: light.outlineVariant,
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },

  sectionLabel: {
    ...typeScale.labelLarge,
    fontWeight: '600',
    color: light.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },

  sectionCard: {
    backgroundColor: brand.cardBackground,
    borderRadius: 14,
    marginBottom: spacing.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    overflow: 'hidden',
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    gap: spacing.md,
    backgroundColor: brand.cardBackground,
  },
  rowPressed: { backgroundColor: light.surfaceVariant },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    ...typeScale.bodyLarge,
    color: light.onSurface,
    flex: 1,
  },
  rowLabelDisabled: { color: light.onSurfaceVariant },

  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: light.outlineVariant,
    marginLeft: spacing.base + 36 + spacing.md,
  },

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
