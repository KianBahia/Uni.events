// Image upload for React Native / Hermes.
// Blob.arrayBuffer() is not supported in Hermes, so we read the file as
// Base64 via expo-file-system and decode it to a Uint8Array before uploading.
import * as FileSystem from 'expo-file-system/legacy'
import { supabase } from '../db/supabaseClient'

export async function uploadImage(
  localUri: string,
  bucket: 'event-images' | 'association-images',
  pathPrefix: string
): Promise<{ url: string } | { success: false; error: Error }> {
  try {
    const base64 = await FileSystem.readAsStringAsync(localUri, {
      encoding: FileSystem.EncodingType.Base64,
    })

    const binaryStr = atob(base64)
    const bytes = new Uint8Array(binaryStr.length)
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i)
    }

    const ext = localUri.split('.').pop()?.split('?')[0]?.toLowerCase() ?? 'jpg'
    const fileName = `${pathPrefix}/${Date.now()}.${ext}`
    const contentType = `image/${ext === 'jpg' ? 'jpeg' : ext}`

    const { error } = await supabase.storage
      .from(bucket)
      .upload(fileName, bytes, { contentType, upsert: true })

    if (error) return { success: false, error: new Error(error.message) }

    const { data } = supabase.storage.from(bucket).getPublicUrl(fileName)
    return { url: data.publicUrl }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e : new Error('Upload failed') }
  }
}
