// Mirrors Event.kt
import { Association } from '../association/Association';
import { Location } from '../map/Location';
import { Price } from '../user/Price';

export interface Event {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly location: Location;
  readonly time: string;
  readonly association: Association;
  readonly tags: string[];
  readonly price: Price;
  readonly pictureUrl: string | null;
}
