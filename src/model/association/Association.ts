// Mirrors Association.kt
import { EventCategory } from '../event/EventAttributes';

export interface Association {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly pictureUrl: string | null;
  readonly logoUrl: string | null;
  readonly eventCategory: EventCategory;
  readonly about: string | null;
  readonly socialLinks: Record<string, string> | null;
}
