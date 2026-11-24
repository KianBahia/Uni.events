import * as Notifications from 'expo-notifications'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Platform } from 'react-native'

// Show incoming notifications as alerts even when the app is foregrounded
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
})

// ── Types ──────────────────────────────────────────────────────────

export interface NotificationPreferences {
  /** New event posted by a subscribed association */
  newEventsFromSubscriptions: boolean
  /** Friends have enrolled in an event */
  friendsEnrolling: boolean
}

export type NotificationType = keyof NotificationPreferences

/** Data payload attached to every Uni.Events push notification */
export interface UniEventsNotificationData {
  type: NotificationType
  eventId?: string
  associationId?: string
}

const NOTIFICATION_TYPES: readonly NotificationType[] = ['newEventsFromSubscriptions', 'friendsEnrolling']

/** Runtime check for an incoming push payload before treating it as UniEventsNotificationData */
export function isUniEventsNotificationData(data: unknown): data is UniEventsNotificationData {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  return (
    typeof d.type === 'string' &&
    (NOTIFICATION_TYPES as readonly string[]).includes(d.type) &&
    (d.eventId === undefined || typeof d.eventId === 'string') &&
    (d.associationId === undefined || typeof d.associationId === 'string')
  )
}

// ── Defaults ──────────────────────────────────────────────────────

const PREFS_KEY = '@uni-events/notification_prefs'

export const defaultNotificationPrefs: NotificationPreferences = {
  newEventsFromSubscriptions: true,
  friendsEnrolling: true,
}

// ── Permissions ───────────────────────────────────────────────────

export async function requestNotificationPermission(): Promise<boolean> {
  // Android 13+ requires a notification channel before requesting permission
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('uni-events-default', {
      name: 'Uni.Events',
      description: 'General Uni.Events notifications',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#E92F31',
    })
    await Notifications.setNotificationChannelAsync('uni-events-new-events', {
      name: 'New Events',
      description: 'Notifications for new events from clubs you follow',
      importance: Notifications.AndroidImportance.HIGH,
    })
    await Notifications.setNotificationChannelAsync('uni-events-social', {
      name: 'Social',
      description: 'Notifications about your friends\' activity',
      importance: Notifications.AndroidImportance.DEFAULT,
    })
  }

  const { status: existing } = await Notifications.getPermissionsAsync()
  if (existing === 'granted') return true

  const { status } = await Notifications.requestPermissionsAsync()
  return status === 'granted'
}

// ── Push token ────────────────────────────────────────────────────

/**
 * Requests permission then returns the Expo push token string, or null if
 * permission was denied or the token could not be fetched (e.g. simulator).
 */
export async function getExpoPushToken(): Promise<string | null> {
  try {
    const granted = await requestNotificationPermission()
    if (!granted) return null
    const result = await Notifications.getExpoPushTokenAsync()
    return result.data
  } catch {
    // Simulators and some emulators cannot generate real push tokens
    return null
  }
}

// ── Preferences ───────────────────────────────────────────────────

export async function loadNotificationPrefs(): Promise<NotificationPreferences> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY)
    if (!raw) return defaultNotificationPrefs
    return { ...defaultNotificationPrefs, ...JSON.parse(raw) }
  } catch {
    return defaultNotificationPrefs
  }
}

export async function saveNotificationPrefs(
  prefs: NotificationPreferences
): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
  } catch { /* non-critical — silently ignore */ }
}
