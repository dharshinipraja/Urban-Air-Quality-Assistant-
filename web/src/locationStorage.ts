import type { SavedPlace } from './locationTypes';

const LOCATION_KEY = 'urban-air-confirmed-location-v1';

/** Loads a saved, range-validated location; invalid browser data is ignored. */
export function loadLocation(): SavedPlace | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(LOCATION_KEY) ?? 'null');
    if (typeof value !== 'object' || value === null) return null;
    const place = value as Partial<SavedPlace>;
    if (typeof place.id !== 'string' || typeof place.name !== 'string' || typeof place.lat !== 'number' || !Number.isFinite(place.lat) || place.lat < -90 || place.lat > 90 || typeof place.lon !== 'number' || !Number.isFinite(place.lon) || place.lon < -180 || place.lon > 180 || typeof place.state !== 'string' || !['manual', 'device', 'default'].includes(place.method ?? '')) return null;
    if ([place.address, place.district, place.city, place.locality, place.postcode].some((field) => field !== undefined && typeof field !== 'string')) return null;
    if ([place.stateId, place.districtId].some((code) => code !== undefined && (typeof code !== 'number' || !Number.isInteger(code) || code < 1))) return null;
    if (place.accuracyM !== undefined && (typeof place.accuracyM !== 'number' || !Number.isFinite(place.accuracyM) || place.accuracyM < 0)) return null;
    if (place.capturedAt !== undefined && (typeof place.capturedAt !== 'number' || !Number.isFinite(place.capturedAt))) return null;
    return place as SavedPlace;
  } catch { return null; }
}

/** Saves a user-confirmed location only in this browser. */
export function saveLocation(place: SavedPlace): void { try { localStorage.setItem(LOCATION_KEY, JSON.stringify(place)); } catch { /* Keep the selected location in memory if storage is unavailable. */ } }

/** Removes the user-confirmed location from this browser. */
export function clearLocation(): void { try { localStorage.removeItem(LOCATION_KEY); } catch { /* The current in-memory location can still be reset. */ } }
