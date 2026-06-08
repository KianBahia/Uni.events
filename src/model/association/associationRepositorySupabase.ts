// Supabase implementation of AssociationRepository.
// RLS on the associations table enforces university scoping automatically.
import { supabase } from '../db/supabaseClient'
import { AssociationRepository } from './associationRepository'
import { Association } from './Association'
import { AssociationImageType } from './AssociationImageType'
import { Event } from '../event/Event'
import { uploadImage } from '../storage/imageUpload'
import * as Crypto from 'expo-crypto'

async function fetchAllAssociations(): Promise<Association[]> {
  const { data, error } = await supabase
    .from('associations')
    .select('*')
    .order('name', { ascending: true })
  if (error) {
    console.error('[associationRepositorySupabase] getAllAssociations:', error.message)
    return []
  }
  return data as Association[]
}

export const associationRepositorySupabase: AssociationRepository = {
  getNewUid(): string {
    return Crypto.randomUUID()
  },

  async getAssociation(associationId: string): Promise<Association | null> {
    const { data, error } = await supabase
      .from('associations')
      .select('*')
      .eq('id', associationId)
      .single()
    if (error) return null
    return data as Association
  },

  async getAllAssociations(): Promise<Association[]> {
    return fetchAllAssociations()
  },

  async createAssociation(association: Association) {
    const { error } = await supabase.from('associations').insert(association)
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async updateAssociation(associationId: string, newAssociation: Association) {
    const { error } = await supabase
      .from('associations')
      .update(newAssociation)
      .eq('id', associationId)
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async deleteAssociation(associationId: string) {
    const { error } = await supabase.from('associations').delete().eq('id', associationId)
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true }
  },

  async getEventsForAssociation(associationId: string) {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .eq('association_id', associationId)
      .order('start_date', { ascending: true })
    if (error) return { success: false, error: new Error(error.message) }
    return { success: true, data: data as Event[] }
  },

  async getManagedAssociations(userId: string): Promise<Association[]> {
    const { data, error } = await supabase
      .from('association_admins')
      .select('associations(*)')
      .eq('user_id', userId)
    if (error) return []
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (data as any[]).map((row) => row.associations as Association).filter(Boolean)
  },

  listenAll(onChange: (associations: Association[]) => void): () => void {
    fetchAllAssociations().then(onChange)

    const channel = supabase
      .channel('associations-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'associations' }, () => {
        fetchAllAssociations().then(onChange)
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  },

  async uploadAssociationImage(
    associationId: string,
    imageUri: string,
    imageType: AssociationImageType
  ) {
    const prefix = `${associationId}/${imageType === AssociationImageType.LOGO ? 'logo' : 'banner'}`
    const result = await uploadImage(imageUri, 'association-images', prefix)
    if ('url' in result) return { success: true, url: result.url }
    return result
  },
}
