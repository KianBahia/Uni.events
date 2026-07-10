// Mirrors NominatimLocationRepository.kt — calls the Nominatim geocoding API.
import { LocationRepository } from './locationRepository';
import { Location } from './Location';

export const nominatimLocationRepository: LocationRepository = {
  async search(query: string): Promise<Location[]> {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Uni.Events/1.0' },
    });
    if (!response.ok) throw new Error(`Nominatim error: ${response.status}`);

    const data: Array<{ lat: string; lon: string; display_name: string }> = await response.json();
    return data.map((item) => ({
      latitude: parseFloat(item.lat),
      longitude: parseFloat(item.lon),
      name: item.display_name,
    }));
  },
};
