// Supabase implementation of UserRepository.
// RLS enforces university scoping. auth.uid() is used for current-user operations.
import { supabase } from '../db/supabaseClient'
import { FriendshipStatus, UserRepository } from './userRepository'
import { User } from './User'
import { Event } from '../event/Event'
import { uploadImage } from '../storage/imageUpload'

interface FriendRequestRow {
  id: string
  requester_id: string
  addressee_id: string
  status: 'pending' | 'accepted' | 'declined'
}

/** Fetches the single friend_requests row between two users, in either direction. */
async function getRequestBetween(userA: string, userB: string): Promise<FriendRequestRow | null> {
  const { data, error } = await supabase
    .from('friend_requests')
    .select('*')
    .or(
      `and(requester_id.eq.${userA},addressee_id.eq.${userB}),and(requester_id.eq.${userB},addressee_id.eq.${userA})`
    )
    .maybeSingle()
  if (error || !data) return null
  return data as FriendRequestRow
}

async function getAuthUid(): Promise<string | null> {
  const { data } = await supabase.auth.getUser()
  return data.user?.id ?? null
}

export const userRepositorySupabase: UserRepository = {
  async getCurrentUser(): Promise<User | null> {
    const uid = await getAuthUid()
    if (!uid) return null

    // Try to fetch existing user row (with the joined university for display)
    const { data, error } = await supabase
      .from('users')
      .select('*, universities(id, name, email_domain)')
      .eq('id', uid)
      .single()
    if (!error && data) return data as User

    // Row missing — first Microsoft sign-in for this account. Create it from the
    // auth identity: map the email domain to a supported university and insert.
    const { data: authData } = await supabase.auth.getUser()
    const authUser = authData?.user
    if (!authUser?.email) return null

    const domain = authUser.email.split('@')[1]?.toLowerCase() ?? ''
    const { data: uni } = await supabase
      .from('universities')
      .select('id, name, email_domain')
      .eq('email_domain', domain)
      .single()
    if (!uni) return null // Domain not in supported universities

    const newUser: User = {
      id: uid,
      university_id: uni.id,
      email: authUser.email,
      display_name: (authUser.user_metadata?.display_name as string | undefined) ??
        (authUser.user_metadata?.name as string | undefined) ??
        authUser.email.split('@')[0],
      photo_url: null,
      role: 'student',
      created_at: new Date().toISOString(),
    }

    const { error: insertErr } = await supabase.from('users').insert(newUser)
    if (insertErr) {
      // Race condition — another call already inserted the row; try fetching again
      const { data: retry } = await supabase
        .from('users')
        .select('*, universities(id, name, email_domain)')
        .eq('id', uid)
        .single()
      return retry as User | null
    }
    return { ...newUser, universities: uni as User['universities'] }
  },

  async getAllUsers(): Promise<User[]> {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .order('display_name', { ascending: true })
    if (error) return []
    return data as User[]
  },

  async getUser(userId: string): Promise<User | null> {
    const { data, error } = await supabase.from('users').select('*').eq('id', userId).single()
    if (error) return null
    return data as User
  },

  async createUser(newUser: User) {
    const { error } = await supabase.from('users').insert(newUser)
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async updateUser(userId: string, newUser: User) {
    const { error } = await supabase.from('users').update(newUser).eq('id', userId)
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async deleteUser(userId: string) {
    const { error } = await supabase.from('users').delete().eq('id', userId)
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async subscribeToEvent(eventId: string) {
    const uid = await getAuthUid()
    if (!uid) return { success: false, error: new Error('Not authenticated') }
    const { error } = await supabase
      .from('event_attendees')
      .insert({ event_id: eventId, user_id: uid })
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async unsubscribeFromEvent(eventId: string) {
    const uid = await getAuthUid()
    if (!uid) return { success: false, error: new Error('Not authenticated') }
    const { error } = await supabase
      .from('event_attendees')
      .delete()
      .eq('event_id', eventId)
      .eq('user_id', uid)
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async getEnrolledEventIds(userId: string): Promise<string[]> {
    const { data, error } = await supabase
      .from('event_attendees')
      .select('event_id')
      .eq('user_id', userId)
    if (error) return []
    return data.map((row: { event_id: string }) => row.event_id)
  },

  async getUsersEnrolledInEvent(eventId: string): Promise<User[]> {
    const { data, error } = await supabase
      .from('event_attendees')
      .select('users(*)')
      .eq('event_id', eventId)
    if (error) return []
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (data as any[]).map((row) => row.users as User).filter(Boolean)
  },

  async subscribeToAssociation(associationId: string) {
    const uid = await getAuthUid()
    if (!uid) return { success: false, error: new Error('Not authenticated') }
    const { error } = await supabase
      .from('user_association_subscriptions')
      .insert({ user_id: uid, association_id: associationId })
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async unsubscribeFromAssociation(associationId: string) {
    const uid = await getAuthUid()
    if (!uid) return { success: false, error: new Error('Not authenticated') }
    const { error } = await supabase
      .from('user_association_subscriptions')
      .delete()
      .eq('user_id', uid)
      .eq('association_id', associationId)
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async getSubscribedAssociationIds(userId: string): Promise<string[]> {
    const { data, error } = await supabase
      .from('user_association_subscriptions')
      .select('association_id')
      .eq('user_id', userId)
    if (error) return []
    return data.map((row: { association_id: string }) => row.association_id)
  },

  async getManagedAssociationIds(userId: string): Promise<string[]> {
    const { data, error } = await supabase
      .from('association_admins')
      .select('association_id')
      .eq('user_id', userId)
    if (error) return []
    return data.map((row: { association_id: string }) => row.association_id)
  },

  async sendFriendRequest(userId: string) {
    const uid = await getAuthUid()
    if (!uid) return { success: false, error: new Error('Not authenticated') }
    if (uid === userId) return { success: false, error: new Error('Cannot friend yourself') }

    const existing = await getRequestBetween(uid, userId)
    if (!existing) {
      const { error } = await supabase
        .from('friend_requests')
        .insert({ requester_id: uid, addressee_id: userId, status: 'pending' })
      if (error) return { success: false, error: new Error(error.message) }
      return { success: true }
    }

    if (existing.status === 'accepted') return { success: true }

    if (existing.requester_id === userId) {
      // They already requested us — accept it instead of sending a new one.
      const { error } = await supabase
        .from('friend_requests')
        .update({ status: 'accepted', updated_at: new Date().toISOString() })
        .eq('id', existing.id)
      if (error) return { success: false, error: new Error(error.message) }
      return { success: true }
    }

    if (existing.status === 'declined') {
      const { error } = await supabase
        .from('friend_requests')
        .update({ status: 'pending', updated_at: new Date().toISOString() })
        .eq('id', existing.id)
      if (error) return { success: false, error: new Error(error.message) }
      return { success: true }
    }

    return { success: true } // already pending
  },

  async acceptFriendRequest(requesterId: string) {
    const uid = await getAuthUid()
    if (!uid) return { success: false, error: new Error('Not authenticated') }
    const { error } = await supabase
      .from('friend_requests')
      .update({ status: 'accepted', updated_at: new Date().toISOString() })
      .eq('requester_id', requesterId)
      .eq('addressee_id', uid)
      .eq('status', 'pending')
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async declineFriendRequest(requesterId: string) {
    const uid = await getAuthUid()
    if (!uid) return { success: false, error: new Error('Not authenticated') }
    const { error } = await supabase
      .from('friend_requests')
      .delete()
      .eq('requester_id', requesterId)
      .eq('addressee_id', uid)
      .eq('status', 'pending')
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async removeFriend(userId: string) {
    const uid = await getAuthUid()
    if (!uid) return { success: false, error: new Error('Not authenticated') }
    const { error } = await supabase
      .from('friend_requests')
      .delete()
      .or(
        `and(requester_id.eq.${uid},addressee_id.eq.${userId}),and(requester_id.eq.${userId},addressee_id.eq.${uid})`
      )
      .eq('status', 'accepted')
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async getFriendshipStatus(userId: string): Promise<FriendshipStatus> {
    const uid = await getAuthUid()
    if (!uid || uid === userId) return 'none'
    const row = await getRequestBetween(uid, userId)
    if (!row || row.status === 'declined') return 'none'
    if (row.status === 'accepted') return 'friends'
    return row.requester_id === uid ? 'pending_sent' : 'pending_received'
  },

  async getFriends(userId: string): Promise<User[]> {
    const { data, error } = await supabase
      .from('friend_requests')
      .select('requester_id, addressee_id')
      .eq('status', 'accepted')
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
    if (error || !data.length) return []

    const friendIds = data.map((row: { requester_id: string; addressee_id: string }) =>
      row.requester_id === userId ? row.addressee_id : row.requester_id
    )
    const { data: users, error: usersErr } = await supabase
      .from('users')
      .select('*')
      .in('id', friendIds)
      .order('display_name', { ascending: true })
    if (usersErr) return []
    return users as User[]
  },

  async getPendingIncomingRequests(): Promise<User[]> {
    const uid = await getAuthUid()
    if (!uid) return []
    const { data, error } = await supabase
      .from('friend_requests')
      .select('requester_id')
      .eq('addressee_id', uid)
      .eq('status', 'pending')
    if (error || !data.length) return []

    const requesterIds = data.map((row: { requester_id: string }) => row.requester_id)
    const { data: users, error: usersErr } = await supabase
      .from('users')
      .select('*')
      .in('id', requesterIds)
      .order('display_name', { ascending: true })
    if (usersErr) return []
    return users as User[]
  },

  async searchUsers(query: string): Promise<User[]> {
    const uid = await getAuthUid()
    const q = query.trim()
    if (!q) return []
    let builder = supabase
      .from('users')
      .select('*')
      .ilike('display_name', `%${q}%`)
      .order('display_name', { ascending: true })
      .limit(30)
    if (uid) builder = builder.neq('id', uid)
    const { data, error } = await builder
    if (error) return []
    return data as User[]
  },

  async getMutualFriendsCount(userId: string): Promise<number> {
    const uid = await getAuthUid()
    if (!uid || uid === userId) return 0
    const [mine, theirs] = await Promise.all([
      this.getFriends(uid),
      this.getFriends(userId),
    ])
    const theirIds = new Set(theirs.map((u) => u.id))
    return mine.filter((u) => theirIds.has(u.id)).length
  },

  async getUpcomingEnrolledEvents(userId: string): Promise<Event[]> {
    const { data: attendeeRows, error } = await supabase
      .from('event_attendees')
      .select('event_id')
      .eq('user_id', userId)
    if (error || !attendeeRows.length) return []

    const eventIds = attendeeRows.map((row: { event_id: string }) => row.event_id)
    const { data, error: eventsErr } = await supabase
      .from('events')
      .select('*')
      .in('id', eventIds)
      .gte('start_date', new Date().toISOString())
      .order('start_date', { ascending: true })
    if (eventsErr) return []
    return data as Event[]
  },

  async uploadUserImage(userId: string, imageUri: string) {
    const result = await uploadImage(imageUri, 'association-images', `users/${userId}`)
    if ('url' in result) return { success: true, url: result.url }
    return result
  },
}
