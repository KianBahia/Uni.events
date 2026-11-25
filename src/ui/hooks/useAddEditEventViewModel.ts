import { Alert } from 'react-native'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { Location } from '../../model/map/Location'
import { nominatimLocationRepository } from '../../model/map/nominatimLocationRepository'
import { uploadImage } from '../../model/storage/imageUpload'
import { eventRepository, userRepository } from '../../model/db/repositoryFactory'
import { buildISO, formatLocalDate, formatLocalTime, parseAmount } from './eventFormDates'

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

// Location search (R15): wait 600 ms after the last keystroke, and never start two requests to
// Nominatim less than 1000 ms apart (its usage policy is 1 request/s; finding 27).
const SEARCH_DEBOUNCE_MS = 600
const MIN_REQUEST_GAP_MS = 1000
const MIN_QUERY_LENGTH = 3

const START_ERROR = 'Start date and time are required (YYYY-MM-DD, HH:MM)'
const END_INVALID_ERROR = 'End date and end time must both be set and valid (YYYY-MM-DD, HH:MM)'
const END_BEFORE_START_ERROR = 'The end must not be before the start'
const PRICE_ERROR = 'Enter a price of 0 or more, e.g. 12.50'

/** The date/time fields as loaded in edit mode, with the instants they came from. */
interface LoadedDates {
  startDateRaw: string
  startTimeRaw: string
  start_date: string
  endDateRaw: string
  endTimeRaw: string
  end_date: string | null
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
  const [priceError, setPriceError] = useState<string | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const queryRef = useRef('')
  const lastRequestAtRef = useRef<number | null>(null)
  const requestIdRef = useRef(0)
  const mountedRef = useRef(true)
  const createdAtRef = useRef<string>('')
  const loadedRef = useRef<LoadedDates | null>(null)

  // Leaving the form cancels a pending search and drops any late response (finding 29).
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  useEffect(() => {
    if (!eventId) return
    let cancelled = false
    ;(async () => {
      const event = await eventRepository.getEvent(eventId)
      if (cancelled || !event) return
      createdAtRef.current = event.created_at
      // Local time both ways (finding 25). Kept so an unchanged field saves the exact instant loaded.
      const loaded: LoadedDates = {
        startDateRaw: formatLocalDate(event.start_date),
        startTimeRaw: formatLocalTime(event.start_date),
        start_date: event.start_date,
        endDateRaw: formatLocalDate(event.end_date),
        endTimeRaw: formatLocalTime(event.end_date),
        end_date: event.end_date,
      }
      loadedRef.current = loaded
      setForm({
        title: event.title,
        description: event.description,
        category: event.category,
        tagsRaw: event.tags.join(', '),
        startDateRaw: loaded.startDateRaw,
        startTimeRaw: loaded.startTimeRaw,
        endDateRaw: loaded.endDateRaw,
        endTimeRaw: loaded.endTimeRaw,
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

  async function runLocationSearch() {
    debounceRef.current = null
    const now = Date.now()
    const last = lastRequestAtRef.current
    if (last !== null && now - last < MIN_REQUEST_GAP_MS) {
      // Too soon after the previous request: wait out the gap, then search for the latest query.
      debounceRef.current = setTimeout(runLocationSearch, MIN_REQUEST_GAP_MS - (now - last))
      return
    }
    lastRequestAtRef.current = now
    const requestId = ++requestIdRef.current
    setIsLocationSearching(true)
    let results: Location[]
    try {
      results = await nominatimLocationRepository.search(queryRef.current.trim())
    } catch {
      results = []
    }
    // Only the latest request may update the form, and only while it is open (findings 28, 29).
    if (!mountedRef.current || requestId !== requestIdRef.current) return
    setLocationSuggestions(results)
    setIsLocationSearching(false)
  }

  function onLocationQueryChange(query: string) {
    update('locationQuery', query)
    queryRef.current = query
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = null
    // Whitespace doesn't count towards the minimum length (finding 26).
    if (query.trim().length < MIN_QUERY_LENGTH) {
      requestIdRef.current++ // a response still in flight must not bring suggestions back
      setLocationSuggestions([])
      setIsLocationSearching(false)
      return
    }
    debounceRef.current = setTimeout(runLocationSearch, SEARCH_DEBOUNCE_MS)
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
    setPriceError(null)

    if (!form.title.trim()) { setTitleError('Title is required'); hasError = true }
    if (!form.description.trim()) { setDescError('Description is required'); hasError = true }

    // In edit mode an untouched date/time pair keeps the exact instant it was loaded from.
    const loaded = loadedRef.current
    const startUnchanged = loaded !== null &&
      form.startDateRaw === loaded.startDateRaw && form.startTimeRaw === loaded.startTimeRaw
    const endUnchanged = loaded !== null &&
      form.endDateRaw === loaded.endDateRaw && form.endTimeRaw === loaded.endTimeRaw

    const startISO = startUnchanged ? loaded.start_date : buildISO(form.startDateRaw, form.startTimeRaw)
    let endISO: string | null = null
    if (endUnchanged) {
      endISO = loaded.end_date
    } else if (form.endDateRaw || form.endTimeRaw) {
      endISO = buildISO(form.endDateRaw, form.endTimeRaw)
    }

    if (!startISO) {
      setDateError(START_ERROR); hasError = true
    } else if ((form.endDateRaw || form.endTimeRaw) && !endISO) {
      setDateError(END_INVALID_ERROR); hasError = true // finding 31: never drop an end silently
    } else if (endISO && new Date(endISO) < new Date(startISO)) {
      setDateError(END_BEFORE_START_ERROR); hasError = true // finding 30
    }

    let priceAmount: number | null = null
    if (form.priceType !== 'free') {
      const amount = parseAmount(form.priceAmount)
      if (amount === undefined) { setPriceError(PRICE_ERROR); hasError = true } // findings 32-34
      else priceAmount = amount
    }

    if (hasError || !startISO) return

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
        price_amount: priceAmount,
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
    priceError,
    onLocationQueryChange,
    onSelectLocation,
    clearLocation,
    onPickImage,
    submit,
    isEditMode: eventId !== null,
  }
}
