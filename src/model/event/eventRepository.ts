// Mirrors EventRepository.kt interface
import { Event } from './Event';

export interface EventRepository {
  getNewUid(): string;
  getAllEvents(): Promise<Event[]>;
  getEvent(eventId: string): Promise<Event | null>;
  createEvent(event: Event): Promise<{ success: true } | { success: false; error: Error }>;
  updateEvent(
    eventId: string,
    newEvent: Event
  ): Promise<{ success: true } | { success: false; error: Error }>;
  deleteEvent(eventId: string): Promise<{ success: true } | { success: false; error: Error }>;
  listenAll(onChange: (events: Event[]) => void): () => void;
  uploadEventImage(
    eventId: string,
    imageUri: string
  ): Promise<{ success: true; url: string } | { success: false; error: Error }>;
}
