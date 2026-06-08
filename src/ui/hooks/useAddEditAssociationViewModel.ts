import { Alert } from 'react-native'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { Association } from '../../model/association/Association'
import { AssociationImageType } from '../../model/association/AssociationImageType'
import { associationRepository, userRepository } from '../../model/db/repositoryFactory'

interface AssociationForm {
  name: string
  description: string
  about: string
  category: string
  logoUrl: string | null
  logoLocalUri: string | null
  isUploadingLogo: boolean
  bannerUrl: string | null
  bannerLocalUri: string | null
  isUploadingBanner: boolean
  instagram_url: string
  facebook_url: string
  whatsapp_url: string
  telegram_url: string
  linkedin_url: string
  discord_url: string
  tiktok_url: string
  youtube_url: string
  website_url: string
  email_contact: string
}

const INITIAL_FORM: AssociationForm = {
  name: '',
  description: '',
  about: '',
  category: '',
  logoUrl: null,
  logoLocalUri: null,
  isUploadingLogo: false,
  bannerUrl: null,
  bannerLocalUri: null,
  isUploadingBanner: false,
  instagram_url: '',
  facebook_url: '',
  whatsapp_url: '',
  telegram_url: '',
  linkedin_url: '',
  discord_url: '',
  tiktok_url: '',
  youtube_url: '',
  website_url: '',
  email_contact: '',
}


export function useAddEditAssociationViewModel(associationId: string | null) {
  const router = useRouter()
  const [form, setForm] = useState<AssociationForm>(INITIAL_FORM)
  const [isLoadingAssociation, setIsLoadingAssociation] = useState(associationId !== null)
  const [isSaving, setIsSaving] = useState(false)
  const [nameError, setNameError] = useState<string | null>(null)
  const createdAtRef = useRef<string>('')

  useEffect(() => {
    if (!associationId) return
    let cancelled = false
    ;(async () => {
      const association = await associationRepository.getAssociation(associationId)
      if (cancelled || !association) return
      createdAtRef.current = association.created_at
      setForm({
        name: association.name,
        description: association.description,
        about: association.about,
        category: association.category,
        logoUrl: association.logo_url,
        logoLocalUri: null,
        isUploadingLogo: false,
        bannerUrl: association.banner_url,
        bannerLocalUri: null,
        isUploadingBanner: false,
        instagram_url: association.instagram_url ?? '',
        facebook_url: association.facebook_url ?? '',
        whatsapp_url: association.whatsapp_url ?? '',
        telegram_url: association.telegram_url ?? '',
        linkedin_url: association.linkedin_url ?? '',
        discord_url: association.discord_url ?? '',
        tiktok_url: association.tiktok_url ?? '',
        youtube_url: association.youtube_url ?? '',
        website_url: association.website_url ?? '',
        email_contact: association.email_contact ?? '',
      })
      setIsLoadingAssociation(false)
    })()
    return () => { cancelled = true }
  }, [associationId])

  function update<K extends keyof AssociationForm>(key: K, value: AssociationForm[K]) {
    setForm(prev => ({ ...prev, [key]: value }))
  }

  async function pickLogo() {
    const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!granted) { Alert.alert('Permission needed', 'Please allow access to your photo library.'); return }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      quality: 0.85, allowsEditing: true, aspect: [1, 1],
    })
    if (result.canceled) return
    const uri = result.assets[0].uri
    if (!associationId) {
      // Create mode: keep localUri for preview; upload happens at submit
      setForm(prev => ({ ...prev, logoLocalUri: uri }))
      return
    }
    setForm(prev => ({ ...prev, logoLocalUri: uri, isUploadingLogo: true }))
    const res = await associationRepository.uploadAssociationImage(associationId, uri, AssociationImageType.LOGO)
    if ('url' in res) {
      setForm(prev => ({ ...prev, logoUrl: res.url, isUploadingLogo: false }))
    } else {
      Alert.alert('Upload failed', res.error.message)
      setForm(prev => ({ ...prev, isUploadingLogo: false }))
    }
  }

  async function pickBanner() {
    const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!granted) { Alert.alert('Permission needed', 'Please allow access to your photo library.'); return }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      quality: 0.85, allowsEditing: true, aspect: [3, 1],
    })
    if (result.canceled) return
    const uri = result.assets[0].uri
    if (!associationId) {
      setForm(prev => ({ ...prev, bannerLocalUri: uri }))
      return
    }
    setForm(prev => ({ ...prev, bannerLocalUri: uri, isUploadingBanner: true }))
    const res = await associationRepository.uploadAssociationImage(associationId, uri, AssociationImageType.BANNER)
    if ('url' in res) {
      setForm(prev => ({ ...prev, bannerUrl: res.url, isUploadingBanner: false }))
    } else {
      Alert.alert('Upload failed', res.error.message)
      setForm(prev => ({ ...prev, isUploadingBanner: false }))
    }
  }

  async function submit() {
    setNameError(null)
    if (!form.name.trim()) { setNameError('Name is required'); return }

    const user = await userRepository.getCurrentUser()
    if (!user) { Alert.alert('Error', 'Not signed in'); return }

    setIsSaving(true)
    try {
      const nullify = (s: string): string | null => s.trim() || null
      const id = associationId ?? associationRepository.getNewUid()
      const payload: Association = {
        id,
        university_id: user.university_id,
        name: form.name.trim(),
        description: form.description.trim(),
        about: form.about.trim(),
        category: form.category.trim() || 'Other',
        logo_url: form.logoUrl,
        banner_url: form.bannerUrl,
        instagram_url: nullify(form.instagram_url),
        facebook_url: nullify(form.facebook_url),
        whatsapp_url: nullify(form.whatsapp_url),
        telegram_url: nullify(form.telegram_url),
        linkedin_url: nullify(form.linkedin_url),
        discord_url: nullify(form.discord_url),
        tiktok_url: nullify(form.tiktok_url),
        youtube_url: nullify(form.youtube_url),
        website_url: nullify(form.website_url),
        email_contact: nullify(form.email_contact),
        created_at: createdAtRef.current || new Date().toISOString(),
      }

      let result: { success: true } | { success: false; error: Error }
      if (associationId) {
        result = await associationRepository.updateAssociation(associationId, payload)
      } else {
        result = await associationRepository.createAssociation(payload)
        // Upload images for brand-new associations after row is created
        if (result.success) {
          if (form.logoLocalUri)
            await associationRepository.uploadAssociationImage(id, form.logoLocalUri, AssociationImageType.LOGO)
          if (form.bannerLocalUri)
            await associationRepository.uploadAssociationImage(id, form.bannerLocalUri, AssociationImageType.BANNER)
        }
      }

      if (result.success) {
        router.back()
      } else {
        Alert.alert('Error', result.error.message)
      }
    } finally {
      setIsSaving(false)
    }
  }

  return {
    form,
    update,
    isLoadingAssociation,
    isSaving,
    nameError,
    pickLogo,
    pickBanner,
    submit,
    isEditMode: associationId !== null,
  }
}
