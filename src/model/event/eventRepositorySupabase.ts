// Supabase implementation of EventRepository.
// RLS on the events table enforces university scoping automatically.
// Realtime requires the events table to be added to a Supabase Realtime publication
// in the dashboard (Database → Replication → Supabase Realtime → events).
import { supabase } from '../db/supabaseClient'
import { EventRepository } from './eventRepository'
import { Event } from './Event'
import { uploadImage } from '../storage/imageUpload'
import * as Crypto from 'expo-crypto'

async function fetchAllEvents(): Promise<Event[]> {
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .order('start_date', { ascending: true })
  if (error) {
    console.error('[eventRepositorySupabase] getAllEvents:', error.message)
    return []
  }
  return data as Event[]
}

export const eventRepositorySupabase: EventRepository = {
  getNewUid(): string {
    return Crypto.randomUUID()
  },

  async getAllEvents(): Promise<Event[]> {
    return fetchAllEvents()
  },

  async getEvent(eventId: string): Promise<Event | null> {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .eq('id', eventId)
      .single()
    if (error) return null
    return data as Event
  },

  async createEvent(event: Event) {
    const { error } = await supabase.from('events').insert(event)
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async updateEvent(eventId: string, newEvent: Event) {
    const { error } = await supabase.from('events').update(newEvent).eq('id', eventId)
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async deleteEvent(eventId: string) {
    const { error } = await supabase.from('events').delete().eq('id', eventId)
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  listenAll(onChange: (events: Event[]) => void): () => void {
    fetchAllEvents().then(onChange)

    const channel = supabase
      .channel('events-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => {
        fetchAllEvents().then(onChange)
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  },

  async uploadEventImage(eventId: string, imageUri: string) {
    const result = await uploadImage(imageUri, 'event-images', eventId)
    if ('url' in result) return { success: true, url: result.url }
    return result
  },
}
