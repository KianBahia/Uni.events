// Mirrors EventRepositoryLocal.kt — in-memory mock for dev/testing.
// Pre-seeded with example data from ExampleEvents.kt.
import { EventRepository } from './eventRepository';
import { Event } from './Event';
import { EventCategory } from './EventAttributes';
import { makePrice } from '../user/Price';

let counter = 0;
const listeners: Array<(events: Event[]) => void> = [];

const initialEvents: Event[] = [
  {
    id: '1',
    title: 'Satellite Symposium',
    description: 'Join us for an exciting symposium on satellite technology.',
    location: { latitude: 46.5222, longitude: 6.5658, name: 'BC Building' },
    time: '2025-11-20 09:00',
    association: {
      id: 'asso-sat',
      name: 'Satellite',
      description: 'A student association focused on space and satellite technology at EPFL.',
      pictureUrl: 'https://www.example.com/images/satellite.jpg',
      logoUrl: 'https://pbs.twimg.com/profile_images/966365519770275840/MbRv228G_400x400.jpg',
      eventCategory: EventCategory.ACADEMIC,
      about: 'Satellite is a student association dedicated to space exploration and satellite technology.',
      socialLinks: {
        instagram: 'https://www.instagram.com/satellite',
        telegram: 'https://t.me/satellite',
        website: 'https://satellite.epfl.ch',
      },
    },
    tags: ['tech', 'symposium', 'space'],
    price: makePrice(25),
    pictureUrl: 'https://actu.epfl.ch/image/76257/original/5616x3744.jpg',
  },
  {
    id: '2',
    title: 'Balélec Festival',
    description: 'Annual music festival at EPFL. Don\'t miss out!',
    location: { latitude: 46.5186, longitude: 6.5683, name: 'EPFL Campus' },
    time: '2026-05-08 18:00',
    association: {
      id: 'asso-belec',
      name: 'Balélec',
      description: 'The organizing committee for the largest student-run music festival in Europe.',
      pictureUrl: 'https://www.example.com/images/balelec_logo.png',
      logoUrl: 'https://www.balelec.ch/uploads/CROCHE_6280b58b96.png',
      eventCategory: EventCategory.SOCIAL,
      about: 'Balélec is the largest student-run music festival in Europe, held annually at EPFL.',
      socialLinks: {
        instagram: 'https://www.instagram.com/balelec',
        facebook: 'https://www.facebook.com/balelec',
        website: 'https://balelec.ch',
        telegram: 'https://t.me/balelec',
      },
    },
    tags: ['music', 'festival', 'party'],
    price: makePrice(45),
    pictureUrl:
      'https://www.jambase.com/wp-content/uploads/2023/04/332066973_940895027072259_250410373047721675_n-e1680722695547-1480x832.jpg',
  },
  {
    id: '3',
    title: 'Free Pizza & Networking',
    description: 'Come for the pizza, stay for the networking. Hosted by the CS student association.',
    location: { latitude: 46.5193, longitude: 6.5656, name: 'Rolex Learning Center' },
    time: '2025-12-05 12:30',
    association: {
      id: 'asso-cs',
      name: 'AGEPoly',
      description: 'The General Students\' Association of EPFL.',
      pictureUrl: null,
      logoUrl: 'https://old.agepoly.ch/wp-content/uploads/2019/05/ico-agepoly-vertical.png',
      eventCategory: EventCategory.TECH,
      about: null,
      socialLinks: null,
    },
    tags: ['food', 'networking', 'free'],
    price: makePrice(0),
    pictureUrl: null,
  },
];

const events: Event[] = [...initialEvents];

function notifyListeners() {
  listeners.forEach((fn) => fn([...events]));
}

export const eventRepositoryLocal: EventRepository = {
  getNewUid(): string {
    return String(counter++);
  },

  async getAllEvents(): Promise<Event[]> {
    return [...events];
  },

  async getEvent(eventId: string): Promise<Event | null> {
    return events.find((e) => e.id === eventId) ?? null;
  },

  async createEvent(event: Event) {
    if (events.some((e) => e.id === event.id)) {
      return { success: false, error: new Error(`Event with id ${event.id} already exists`) };
    }
    events.push(event);
    notifyListeners();
    return { success: true };
  },

  async updateEvent(eventId: string, newEvent: Event) {
    const index = events.findIndex((e) => e.id === eventId);
    if (index === -1) {
      return { success: false, error: new Error(`Event with id ${eventId} not found`) };
    }
    events[index] = newEvent;
    notifyListeners();
    return { success: true };
  },

  async deleteEvent(eventId: string) {
    const index = events.findIndex((e) => e.id === eventId);
    if (index === -1) {
      return { success: false, error: new Error(`Event with id ${eventId} not found`) };
    }
    events.splice(index, 1);
    notifyListeners();
    return { success: true };
  },

  listenAll(onChange: (events: Event[]) => void): () => void {
    listeners.push(onChange);
    onChange([...events]);
    return () => {
      const i = listeners.indexOf(onChange);
      if (i !== -1) listeners.splice(i, 1);
    };
  },

  async uploadEventImage(_eventId: string, imageUri: string) {
    return { success: true, url: 'https://example.com/mock_event_image.jpg' };
  },
};
