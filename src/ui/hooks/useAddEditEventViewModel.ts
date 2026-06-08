import { Alert } from 'react-native'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { Location } from '../../model/map/Location'
import { nominatimLocationRepository } from '../../model/map/nominatimLocationRepository'
import { uploadImage } from '../../model/storage/imageUpload'
import { eventRepository, userRepository } from '../../model/db/repositoryFactory'

interface EventForm {
  title: string
  description: string
  category: string
  tagsRaw: string
  startDateRaw: string
  startTimeRaw: string
  endDateRaw: string
  endTimeRaw: string
  locationQuery: string
  locationName: string | null
  locationLat: number | null
  locationLng: number | null
  priceType: 'free' | 'paid' | 'donation'
  priceAmount: string
  priceCurrency: string
  imageUrl: string | null
  imageLocalUri: string | null
  isUploadingImage: boolean
}

const INITIAL_FORM: EventForm = {
  title: '',
  description: '',
  category: '',
  tagsRaw: '',
  startDateRaw: '',
  startTimeRaw: '',
  endDateRaw: '',
  endTimeRaw: '',
  locationQuery: '',
  locationName: null,
  locationLat: null,
  locationLng: null,
  priceType: 'free',
  priceAmount: '',
  priceCurrency: 'CHF',
  imageUrl: null,
  imageLocalUri: null,
  isUploadingImage: false,
}

function isoDate(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toISOString().slice(0, 10)
}

function isoTime(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toTimeString().slice(0, 5)
}

function buildISO(dateRaw: string, timeRaw: string): string | null {
  if (!dateRaw || !timeRaw) return null
  const d = new Date(`${dateRaw}T${timeRaw}:00`)
  return isNaN(d.getTime()) ? null : d.toISOString()
}

export function useAddEditEventViewModel(associationId: string, eventId: string | null) {
  const router = useRouter()
  const [form, setForm] = useState<EventForm>(INITIAL_FORM)
  const [isLoadingEvent, setIsLoadingEvent] = useState(eventId !== null)
  const [isSaving, setIsSaving] = useState(false)
  const [locationSuggestions, setLocationSuggestions] = useState<Location[]>([])
  const [isLocationSearching, setIsLocationSearching] = useState(false)
  const [titleError, setTitleError] = useState<string | null>(null)
  const [descError, setDescError] = useState<string | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const createdAtRef = useRef<string>('')

  useEffect(() => {
    if (!eventId) return
    let cancelled = false
    ;(async () => {
      const event = await eventRepository.getEvent(eventId)
      if (cancelled || !event) return
      createdAtRef.current = event.created_at
      setForm({
        title: event.title,
        description: event.description,
        category: event.category,
        tagsRaw: event.tags.join(', '),
        startDateRaw: isoDate(event.start_date),
        startTimeRaw: isoTime(event.start_date),
        endDateRaw: isoDate(event.end_date),
        endTimeRaw: isoTime(event.end_date),
        locationQuery: event.location_name ?? '',
        locationName: event.location_name,
        locationLat: event.location_lat,
        locationLng: event.location_lng,
        priceType: event.price_type,
        priceAmount: event.price_amount !== null ? String(event.price_amount) : '',
        priceCurrency: event.price_currency ?? 'CHF',
        imageUrl: event.image_url,
        imageLocalUri: null,
        isUploadingImage: false,
      })
      setIsLoadingEvent(false)
    })()
    return () => { cancelled = true }
  }, [eventId])

  const update = useCallback(<K extends keyof EventForm>(key: K, value: EventForm[K]) => {
    setForm(prev => ({ ...prev, [key]: value }))
  }, [])

  function onLocationQueryChange(query: string) {
    update('locationQuery', query)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (query.length < 3) { setLocationSuggestions([]); return }
    debounceRef.current = setTimeout(async () => {
      setIsLocationSearching(true)
      try {
        const results = await nominatimLocationRepository.search(query)
        setLocationSuggestions(results)
      } catch {
        setLocationSuggestions([])
      } finally {
        setIsLocationSearching(false)
      }
    }, 600)
  }

  function onSelectLocation(loc: Location) {
    setForm(prev => ({
      ...prev,
      locationQuery: loc.name,
      locationName: loc.name,
      locationLat: loc.latitude,
      locationLng: loc.longitude,
    }))
    setLocationSuggestions([])
  }

  function clearLocation() {
    setForm(prev => ({
      ...prev,
      locationQuery: '',
      locationName: null,
      locationLat: null,
      locationLng: null,
    }))
    setLocationSuggestions([])
  }

  async function onPickImage() {
    const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!granted) {
      Alert.alert('Permission needed', 'Please allow access to your photo library.')
      return
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      quality: 0.85,
      allowsEditing: true,
      aspect: [16, 9],
    })
    if (result.canceled) return
    const uri = result.assets[0].uri
    setForm(prev => ({ ...prev, imageLocalUri: uri, isUploadingImage: true }))
    const uploadResult = await uploadImage(uri, 'event-images', `${associationId}/events`)
    if ('url' in uploadResult) {
      setForm(prev => ({ ...prev, imageUrl: uploadResult.url, isUploadingImage: false }))
    } else {
      Alert.alert('Upload failed', uploadResult.error.message)
      setForm(prev => ({ ...prev, isUploadingImage: false }))
    }
  }

  async function submit() {
    let hasError = false
    setTitleError(null)
    setDescError(null)
    setDateError(null)

    if (!form.title.trim()) { setTitleError('Title is required'); hasError = true }
    if (!form.description.trim()) { setDescError('Description is required'); hasError = true }
    const startISO = buildISO(form.startDateRaw, form.startTimeRaw)
    if (!startISO) { setDateError('Start date and time are required (YYYY-MM-DD, HH:MM)'); hasError = true }
    if (hasError || !startISO) return

    const endISO = buildISO(form.endDateRaw, form.endTimeRaw)
    const tags = form.tagsRaw.split(',').map(t => t.trim()).filter(Boolean)

    const user = await userRepository.getCurrentUser()
    if (!user) { Alert.alert('Error', 'Not signed in'); return }

    setIsSaving(true)
    try {
      const base = {
        university_id: user.university_id,
        association_id: associationId,
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category.trim() || 'Other',
        tags,
        start_date: startISO,
        end_date: endISO,
        location_name: form.locationName,
        location_lat: form.locationLat,
        location_lng: form.locationLng,
        price_type: form.priceType,
        price_amount: form.priceType !== 'free' && form.priceAmount
          ? parseFloat(form.priceAmount) : null,
        price_currency: form.priceType !== 'free' ? form.priceCurrency : null,
        image_url: form.imageUrl,
      }

      let result: { success: true } | { success: false; error: Error }
      if (eventId) {
        result = await eventRepository.updateEvent(eventId, {
          ...base, id: eventId, created_at: createdAtRef.current,
        })
      } else {
        const id = eventRepository.getNewUid()
        result = await eventRepository.createEvent({
          ...base, id, created_at: new Date().toISOString(),
        })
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
    isLoadingEvent,
    isSaving,
    locationSuggestions,
    isLocationSearching,
    titleError,
    descError,
    dateError,
    onLocationQueryChange,
    onSelectLocation,
    clearLocation,
    onPickImage,
    submit,
    isEditMode: eventId !== null,
  }
}
