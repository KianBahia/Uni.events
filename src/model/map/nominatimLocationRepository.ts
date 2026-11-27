// Mirrors NominatimLocationRepository.kt — calls the Nominatim geocoding API.
import { LocationRepository } from './locationRepository';
import { Location } from './Location';

// R13 (finding 45): a request that doesn't answer within 10 s is aborted, so the caller's error path
// clears the "searching" state instead of spinning forever.
export const NOMINATIM_TIMEOUT_MS = 10_000;

export const nominatimLocationRepository: LocationRepository = {
  async search(query: string): Promise<Location[]> {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), NOMINATIM_TIMEOUT_MS);
    // Also reject on abort ourselves, in case a fetch implementation ignores the signal.
    let onAbort: () => void = () => undefined;
    const aborted = new Promise<never>((_, reject) => {
      onAbort = () => reject(new Error(`Nominatim timeout after ${NOMINATIM_TIMEOUT_MS} ms`));
      controller.signal.addEventListener('abort', onAbort);
    });
    let response: Response;
    try {
      response = await Promise.race([
        fetch(url, { headers: { 'User-Agent': 'Uni.Events/1.0' }, signal: controller.signal }),
        aborted,
      ]);
    } finally {
      clearTimeout(timer);
      controller.signal.removeEventListener('abort', onAbort);
    }
    if (!response.ok) throw new Error(`Nominatim error: ${response.status}`);

    const data: Array<{ lat: string; lon: string; display_name: string }> = await response.json();
    return data.map((item) => ({
      latitude: parseFloat(item.lat),
      longitude: parseFloat(item.lon),
      name: item.display_name,
    }));
  },
};
