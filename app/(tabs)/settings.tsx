import { Alert, Image, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { brand, typeScale, spacing, useDynamicColors } from '../../src/ui/theme';
import { useSettingsViewModel } from '../../src/ui/hooks/useSettingsViewModel';
import { useThemeStore } from '../../src/model/store/themeStore';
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
  const { colors, cardBg } = useDynamicColors();
  const rowTint = tint ?? colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? colors.surfaceVariant : cardBg },
      ]}
    >
      <View style={[styles.rowIcon, { backgroundColor: rowTint + '18' }]}>
        <Ionicons name={icon} size={20} color={rowTint} />
      </View>
      <Text style={[styles.rowLabel, { color: disabled ? colors.onSurfaceVariant : colors.onSurface }]}>
        {label}
      </Text>
      <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceVariant} />
    </Pressable>
  );
}

function SectionCard({ children }: { children: React.ReactNode }) {
  const { cardBg } = useDynamicColors();
  return <View style={[styles.sectionCard, { backgroundColor: cardBg }]}>{children}</View>;
}

function Divider() {
  const { colors } = useDynamicColors();
  return <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />;
}

function ProfileCard({ displayName, email, photoUrl }: { displayName: string; email: string; photoUrl: string | null }) {
  const { colors, cardBg } = useDynamicColors();
  const initials = displayName
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?';

  return (
    <View style={[styles.profileCard, { backgroundColor: cardBg }]}>
      <View style={styles.avatarCircle}>
        {photoUrl ? (
          <Image source={{ uri: photoUrl }} style={styles.avatarImage} />
        ) : (
          <Text style={styles.avatarInitials}>{initials}</Text>
        )}
      </View>
      <View style={styles.profileText}>
        <Text style={[styles.profileName, { color: colors.onSurface }]} numberOfLines={1}>
          {displayName}
        </Text>
        <Text style={[styles.profileEmail, { color: colors.onSurfaceVariant }]} numberOfLines={1}>
          {email}
        </Text>
      </View>
    </View>
  );
}

export default function SettingsTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, isAdmin } = useSettingsViewModel();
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
        paddingTop: insets.top + spacing.md,
        paddingBottom: insets.bottom + 80,
        paddingHorizontal: spacing.base,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Profile card */}
      {user && (
        <ProfileCard
          displayName={user.display_name}
          email={user.email}
          photoUrl={user.photo_url}
        />
      )}

      {/* Account section */}
      <Text style={[styles.sectionLabel, { color: colors.onSurfaceVariant }]}>Account</Text>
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

      {/* Appearance section */}
      <Text style={[styles.sectionLabel, { color: colors.onSurfaceVariant }]}>Appearance</Text>
      <SectionCard>
        <View style={[styles.row, { backgroundColor: cardBg }]}>
          <View style={[styles.rowIcon, { backgroundColor: '#7C3AED18' }]}>
            <Ionicons name="moon-outline" size={20} color="#7C3AED" />
          </View>
          <Text style={[styles.rowLabel, { color: colors.onSurface }]}>Dark Mode</Text>
          <Switch
            value={isDark}
            onValueChange={(v) => setPreference(v ? 'dark' : 'light')}
            trackColor={{ false: colors.outlineVariant, true: colors.primary }}
            thumbColor="#FFFFFF"
          />
        </View>
      </SectionCard>

      {/* Preferences section */}
      <Text style={[styles.sectionLabel, { color: colors.onSurfaceVariant }]}>Preferences</Text>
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

  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.base,
    borderRadius: 16,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md + 2,
    marginBottom: spacing.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: brand.lifeRed,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  avatarImage: { width: 52, height: 52, borderRadius: 26 },
  avatarInitials: {
    ...typeScale.titleMedium,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  profileText: { flex: 1, gap: 2 },
  profileName: {
    ...typeScale.titleMedium,
    fontWeight: '600',
  },
  profileEmail: {
    ...typeScale.bodySmall,
  },

  sectionLabel: {
    ...typeScale.labelLarge,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },

  sectionCard: {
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
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    ...typeScale.bodyLarge,
    flex: 1,
  },

  divider: {
    height: StyleSheet.hairlineWidth,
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
