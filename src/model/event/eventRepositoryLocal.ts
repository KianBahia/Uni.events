// Mirrors EventRepositoryLocal.kt — in-memory mock for dev/testing.
// Updated to use flat Event shape matching the events table schema.
import { EventRepository } from './eventRepository'
import { Event } from './Event'

let counter = 0
const listeners: Array<(events: Event[]) => void> = []

const MOCK_UNIVERSITY_ID = 'uni-epfl'

const initialEvents: Event[] = [
  {
    id: '1',
    university_id: MOCK_UNIVERSITY_ID,
    association_id: 'asso-sat',
    title: 'Satellite Symposium',
    description: 'Join us for an exciting symposium on satellite technology.',
    image_url: 'https://actu.epfl.ch/image/76257/original/5616x3744.jpg',
    category: 'ACADEMIC',
    tags: ['tech', 'symposium', 'space'],
    start_date: '2025-11-20T09:00:00Z',
    end_date: null,
    location_name: 'BC Building',
    location_lat: 46.5222,
    location_lng: 6.5658,
    price_type: 'paid',
    price_amount: 25,
    price_currency: 'CHF',
    created_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '2',
    university_id: MOCK_UNIVERSITY_ID,
    association_id: 'asso-belec',
    title: 'Balélec Festival',
    description: "Annual music festival at EPFL. Don't miss out!",
    image_url:
      'https://www.jambase.com/wp-content/uploads/2023/04/332066973_940895027072259_250410373047721675_n-e1680722695547-1480x832.jpg',
    category: 'SOCIAL',
    tags: ['music', 'festival', 'party'],
    start_date: '2026-05-08T18:00:00Z',
    end_date: null,
    location_name: 'EPFL Campus',
    location_lat: 46.5186,
    location_lng: 6.5683,
    price_type: 'paid',
    price_amount: 45,
    price_currency: 'CHF',
    created_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '3',
    university_id: MOCK_UNIVERSITY_ID,
    association_id: 'asso-cs',
    title: 'Free Pizza & Networking',
    description: 'Come for the pizza, stay for the networking. Hosted by the CS student association.',
    image_url: null,
    category: 'TECH',
    tags: ['food', 'networking', 'free'],
    start_date: '2025-12-05T12:30:00Z',
    end_date: null,
    location_name: 'Rolex Learning Center',
    location_lat: 46.5193,
    location_lng: 6.5656,
    price_type: 'free',
    price_amount: null,
    price_currency: null,
    created_at: '2024-01-01T00:00:00Z',
  },
]

const events: Event[] = [...initialEvents]

function notifyListeners() {
  listeners.forEach((fn) => fn([...events]))
}

export const eventRepositoryLocal: EventRepository = {
  getNewUid(): string {
    return `local-event-${counter++}`
  },

  async getAllEvents(): Promise<Event[]> {
    return [...events]
  },

  async getEvent(eventId: string): Promise<Event | null> {
    return events.find((e) => e.id === eventId) ?? null
  },

  async createEvent(event: Event) {
    if (events.some((e) => e.id === event.id)) {
      return { success: false, error: new Error(`Event ${event.id} already exists`) }
    }
    events.push(event)
    notifyListeners()
    return { success: true }
  },

  async updateEvent(eventId: string, newEvent: Event) {
    const index = events.findIndex((e) => e.id === eventId)
    if (index === -1) {
      return { success: false, error: new Error(`Event not found: ${eventId}`) }
    }
    events[index] = newEvent
    notifyListeners()
    return { success: true }
  },

  async deleteEvent(eventId: string) {
    const index = events.findIndex((e) => e.id === eventId)
    if (index === -1) {
      return { success: false, error: new Error(`Event not found: ${eventId}`) }
    }
    events.splice(index, 1)
    notifyListeners()
    return { success: true }
  },

  listenAll(onChange: (events: Event[]) => void): () => void {
    listeners.push(onChange)
    onChange([...events])
    return () => {
      const i = listeners.indexOf(onChange)
      if (i !== -1) listeners.splice(i, 1)
    }
  },

  async uploadEventImage(_eventId: string, imageUri: string) {
    return { success: true, url: imageUri }
  },
}
