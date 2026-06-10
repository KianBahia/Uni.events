import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  NotificationPreferences,
  loadNotificationPrefs,
  saveNotificationPrefs,
  requestNotificationPermission,
} from '../../src/model/notifications/notificationService';
import { brand, light, typeScale, spacing } from '../../src/ui/theme';

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const [prefs, setPrefs] = useState<NotificationPreferences>({
    newEventsFromSubscriptions: true,
    friendsEnrolling: true,
  });
  const [permissionGranted, setPermissionGranted] = useState(true);

  useFocusEffect(
    useCallback(() => {
      loadNotificationPrefs().then(setPrefs);
      requestNotificationPermission().then(setPermissionGranted);
    }, [])
  );

  const updatePref = async (key: keyof NotificationPreferences, value: boolean) => {
    const updated = { ...prefs, [key]: value };
    setPrefs(updated);
    await saveNotificationPrefs(updated);
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: brand.pageBackground }]}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Permission banner */}
      {!permissionGranted && (
        <Pressable style={styles.banner} onPress={() => Linking.openSettings()}>
          <Ionicons name="warning-outline" size={18} color="#92400E" />
          <Text style={styles.bannerText}>
            Notifications are turned off in device settings. Tap to open Settings and enable them.
          </Text>
        </Pressable>
      )}

      {/* Push notifications section */}
      <Text style={styles.sectionLabel}>Push Notifications</Text>
      <View style={styles.card}>

        <NotifRow
          icon="calendar"
          iconTint={light.primary}
          title="New Events"
          description="When a club you follow posts a new event"
          value={prefs.newEventsFromSubscriptions}
          disabled={!permissionGranted}
          onToggle={(v) => updatePref('newEventsFromSubscriptions', v)}
        />

        <View style={styles.divider} />

        <NotifRow
          icon="people"
          iconTint="#7C3AED"
          title="Friends Enrolling"
          description="When friends enrol in an event you might like"
          value={prefs.friendsEnrolling}
          disabled={!permissionGranted}
          onToggle={(v) => updatePref('friendsEnrolling', v)}
        />

      </View>

      <Text style={styles.hint}>
        You can change these at any time. Notification delivery requires an internet connection.
      </Text>
    </ScrollView>
  );
}

// ── Row component ────────────────────────────────────────────────

function NotifRow({
  icon,
  iconTint,
  title,
  description,
  value,
  disabled,
  onToggle,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  iconTint: string;
  title: string;
  description: string;
  value: boolean;
  disabled: boolean;
  onToggle: (v: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: iconTint + '18' }]}>
        <Ionicons name={icon} size={20} color={iconTint} />
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, disabled && styles.dimmed]}>{title}</Text>
        <Text style={[styles.rowDesc, disabled && styles.dimmed]}>{description}</Text>
      </View>
      <Switch
        value={value && !disabled}
        onValueChange={onToggle}
        disabled={disabled}
        trackColor={{ false: light.outlineVariant, true: light.primary }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.base, gap: spacing.base },

  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: spacing.base,
    marginBottom: spacing.sm,
  },
  bannerText: {
    ...typeScale.bodySmall,
    color: '#92400E',
    flex: 1,
    lineHeight: 18,
  },

  sectionLabel: {
    ...typeScale.labelLarge,
    fontWeight: '600',
    color: light.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.xs,
    marginLeft: spacing.xs,
  },

  card: {
    backgroundColor: brand.cardBackground,
    borderRadius: 14,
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
    flexShrink: 0,
  },
  rowText: { flex: 1 },
  rowTitle: { ...typeScale.bodyLarge, color: light.onSurface, fontWeight: '500' },
  rowDesc: { ...typeScale.bodySmall, color: light.onSurfaceVariant, marginTop: 2 },
  dimmed: { opacity: 0.45 },

  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: light.outlineVariant,
    marginLeft: spacing.base + 36 + spacing.md,
  },

  hint: {
    ...typeScale.bodySmall,
    color: light.onSurfaceVariant,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 18,
  },
});
