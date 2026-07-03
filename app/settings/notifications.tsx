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
import { typeScale, spacing, useDynamicColors } from '../../src/ui/theme';

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const { colors, pageBg, cardBg } = useDynamicColors();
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
      style={[styles.root, { backgroundColor: pageBg }]}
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
      <Text style={[styles.sectionLabel, { color: colors.onSurfaceVariant }]}>Push Notifications</Text>
      <View style={[styles.card, { backgroundColor: cardBg }]}>

        <NotifRow
          icon="calendar"
          iconTint={colors.primary}
          title="New Events"
          description="When a club you follow posts a new event"
          value={prefs.newEventsFromSubscriptions}
          disabled={!permissionGranted}
          switchTrackFalse={colors.outlineVariant}
          switchTrackTrue={colors.primary}
          onToggle={(v) => updatePref('newEventsFromSubscriptions', v)}
        />

        <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />

        <NotifRow
          icon="people"
          iconTint="#7C3AED"
          title="Friends Enrolling"
          description="When friends enrol in an event you might like"
          value={prefs.friendsEnrolling}
          disabled={!permissionGranted}
          switchTrackFalse={colors.outlineVariant}
          switchTrackTrue={colors.primary}
          onToggle={(v) => updatePref('friendsEnrolling', v)}
        />

      </View>

      <Text style={[styles.hint, { color: colors.onSurfaceVariant }]}>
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
  switchTrackFalse,
  switchTrackTrue,
  onToggle,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  iconTint: string;
  title: string;
  description: string;
  value: boolean;
  disabled: boolean;
  switchTrackFalse: string;
  switchTrackTrue: string;
  onToggle: (v: boolean) => void;
}) {
  const { colors } = useDynamicColors();
  return (
    <View style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: iconTint + '18' }]}>
        <Ionicons name={icon} size={20} color={iconTint} />
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: colors.onSurface }, disabled && styles.dimmed]}>{title}</Text>
        <Text style={[styles.rowDesc, { color: colors.onSurfaceVariant }, disabled && styles.dimmed]}>{description}</Text>
      </View>
      <Switch
        value={value && !disabled}
        onValueChange={onToggle}
        disabled={disabled}
        trackColor={{ false: switchTrackFalse, true: switchTrackTrue }}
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
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.xs,
    marginLeft: spacing.xs,
  },

  card: {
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
  rowTitle: { ...typeScale.bodyLarge, fontWeight: '500' },
  rowDesc: { ...typeScale.bodySmall, marginTop: 2 },
  dimmed: { opacity: 0.45 },

  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: spacing.base + 36 + spacing.md,
  },

  hint: {
    ...typeScale.bodySmall,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 18,
  },
});
