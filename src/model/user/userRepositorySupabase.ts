// Supabase implementation of UserRepository.
// RLS enforces university scoping. auth.uid() is used for current-user operations.
import { supabase } from '../db/supabaseClient'
import { UserRepository } from './userRepository'
import { User } from './User'
import { uploadImage } from '../storage/imageUpload'

async function getAuthUid(): Promise<string | null> {
  const { data } = await supabase.auth.getUser()
  return data.user?.id ?? null
}

export const userRepositorySupabase: UserRepository = {
  async getCurrentUser(): Promise<User | null> {
    const uid = await getAuthUid()
    if (!uid) return null

    // Try to fetch existing user row
    const { data, error } = await supabase.from('users').select('*').eq('id', uid).single()
    if (!error && data) return data as User

    // Row missing — Edge Function may not have run yet. Create it from auth metadata.
    const { data: authData } = await supabase.auth.getUser()
    const authUser = authData?.user
    if (!authUser?.email) return null

    const domain = authUser.email.split('@')[1] ?? ''
    const { data: uni } = await supabase
      .from('universities')
      .select('id')
      .eq('email_domain', domain)
      .single()
    if (!uni) return null // Domain not in supported universities

    const newUser: User = {
      id: uid,
      university_id: uni.id,
      email: authUser.email,
      display_name: (authUser.user_metadata?.display_name as string | undefined) ??
        authUser.email.split('@')[0],
      photo_url: null,
      role: 'student',
      created_at: new Date().toISOString(),
    }

    const { error: insertErr } = await supabase.from('users').insert(newUser)
    if (insertErr) {
      // Race condition — another call already inserted the row; try fetching again
      const { data: retry } = await supabase.from('users').select('*').eq('id', uid).single()
      return retry as User | null
    }
    return newUser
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

  async followUser(userId: string) {
    const uid = await getAuthUid()
    if (!uid) return { success: false, error: new Error('Not authenticated') }
    const { error } = await supabase
      .from('user_follows')
      .insert({ follower_id: uid, following_id: userId })
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async unfollowUser(userId: string) {
    const uid = await getAuthUid()
    if (!uid) return { success: false, error: new Error('Not authenticated') }
    const { error } = await supabase
      .from('user_follows')
      .delete()
      .eq('follower_id', uid)
      .eq('following_id', userId)
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async getFollowingUserIds(userId: string): Promise<string[]> {
    const { data, error } = await supabase
      .from('user_follows')
      .select('following_id')
      .eq('follower_id', userId)
    if (error) return []
    return data.map((row: { following_id: string }) => row.following_id)
  },

  async uploadUserImage(userId: string, imageUri: string) {
    const result = await uploadImage(imageUri, 'association-images', `users/${userId}`)
    if ('url' in result) return { success: true, url: result.url }
    return result
  },
}
