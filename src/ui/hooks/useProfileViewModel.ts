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

export function useProfileViewModel() {
  const [state, setState] = useState<ProfileState>({
    user: null,
    userRole: null,
    isLoading: true,
    friends: [],
    friendCount: 0,
    clubCount: 0,
    eventsAttendedCount: 0,
  })

  useFocusEffect(
    useCallback(() => {
      userRepository.getCurrentUser().then(async (user) => {
        if (!user) {
          setState({ user: null, userRole: null, isLoading: false, friends: [], friendCount: 0, clubCount: 0, eventsAttendedCount: 0 })
          return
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
        setState({
          user,
          userRole: user.role,
          isLoading: false,
          friends,
          friendCount: friends.length,
          clubCount: subscribedIds.length,
          eventsAttendedCount,
        })
      })
    }, [])
  )

  return {
    ...state,
    isAdmin: state.userRole === 'association_admin' || state.userRole === 'app_admin',
  }
}
