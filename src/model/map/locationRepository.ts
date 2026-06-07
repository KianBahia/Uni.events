// Mirrors LocationRepository.kt
import { Location } from './Location';

export interface LocationRepository {
  search(query: string): Promise<Location[]>;
}
