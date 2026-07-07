// Drives the Profile tab — own profile header, friend count, and a lightweight stat line.
import { useState, useCallback } from 'react'
import { useFocusEffect } from 'expo-router'
import { User, UserRole } from '../../model/user/User'
import { userRepository, eventRepository } from '../../model/db/repositoryFactory'

interface ProfileState {
  user: User | null
  userRole: UserRole | null
  isLoading: boolean
  friends: User[]
  friendCount: number
  clubCount: number
  eventsAttendedCount: number
}

const EMPTY_STATE: ProfileState = {
  user: null,
  userRole: null,
  isLoading: true,
  friends: [],
  friendCount: 0,
  clubCount: 0,
  eventsAttendedCount: 0,
}

// Survives remounts within the same app session (e.g. the tab losing/regaining
// focus) so the banner shows the last-known photo/name immediately instead of
// flashing the no-photo fallback while getCurrentUser() re-fetches in the background.
let cachedState: ProfileState | null = null

/** Call on sign-out/account-deletion so the next signed-in user never briefly sees this device's previous profile. */
export function clearCachedProfile() {
  cachedState = null
}

async function loadProfile(): Promise<ProfileState> {
  const user = await userRepository.getCurrentUser()
  if (!user) {
    return { ...EMPTY_STATE, isLoading: false }
  }
  const [friends, subscribedIds, enrolledIds, allEvents] = await Promise.all([
    userRepository.getFriends(user.id),
    userRepository.getSubscribedAssociationIds(user.id),
    userRepository.getEnrolledEventIds(user.id),
    eventRepository.getAllEvents(),
  ])
  const now = Date.now()
  const enrolledSet = new Set(enrolledIds)
  const eventsAttendedCount = allEvents.filter(
    (event) => enrolledSet.has(event.id) && new Date(event.start_date).getTime() < now
  ).length
  return {
    user,
    userRole: user.role,
    isLoading: false,
    friends,
    friendCount: friends.length,
    clubCount: subscribedIds.length,
    eventsAttendedCount,
  }
}

/**
 * Warms the module-level cache before the user ever taps the Profile tab — call this
 * as soon as the app confirms a signed-in session (e.g. in the root layout) so the
 * first real visit reads from cache instead of showing the loading fallback while
 * getCurrentUser() and friend/club/event data fetch for the first time.
 */
export async function prefetchProfile() {
  cachedState = await loadProfile()
}

export function useProfileViewModel() {
  const [state, setState] = useState<ProfileState>(() => cachedState ?? EMPTY_STATE)

  useFocusEffect(
    useCallback(() => {
      loadProfile().then((next) => {
        cachedState = next
        setState(next)
      })
    }, [])
  )

  return {
    ...state,
    isAdmin: state.userRole === 'association_admin' || state.userRole === 'app_admin',
  }
}
