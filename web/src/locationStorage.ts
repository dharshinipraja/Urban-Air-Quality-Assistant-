import type { SavedPlace } from './locationTypes';

const LOCATION_KEY = 'urban-air-confirmed-location-v1';
const DEVICE_LOCATION_KEY = 'urban-air-device-location-enabled-v1';
const LOCATION_METHODS: SavedPlace['method'][] = ['manual', 'device', 'default'];

/** Loads the saved preference for using the browser's device location. */
export function loadDeviceLocationEnabled(): boolean {
  try {
    return localStorage.getItem(DEVICE_LOCATION_KEY) !== 'false';
  } catch {
    return true;
  }
}

/** Saves whether this app may request the browser's device location. */
export function saveDeviceLocationEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(DEVICE_LOCATION_KEY, String(enabled));
  } catch {
    /* Keep the preference in memory if storage is unavailable. */
  }
}

/** Loads a saved, range-validated location; invalid browser data is ignored. */
export function loadLocation(): SavedPlace | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(LOCATION_KEY) ?? 'null');
    if (!isRecord(value)) return null;
    const place = value as Partial<SavedPlace>;
    if (!isValidLocation(place)) return null;
    return place as SavedPlace;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidLocation(place: Partial<SavedPlace>): boolean {
  return (
    typeof place.id === 'string' &&
    typeof place.name === 'string' &&
    typeof place.state === 'string' &&
    LOCATION_METHODS.includes(place.method as SavedPlace['method']) &&
    isValidCoordinates(place.lat, place.lon) &&
    hasValidLocationText(place) &&
    hasValidAdministrativeIds(place) &&
    hasValidAccuracy(place)
  );
}

function isValidCoordinates(latitude: unknown, longitude: unknown): boolean {
  return isValidLatitude(latitude) && isValidLongitude(longitude);
}

function isValidLatitude(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= -90 && value <= 90;
}

function isValidLongitude(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= -180 && value <= 180;
}

function hasValidLocationText(place: Partial<SavedPlace>): boolean {
  return [place.address, place.district, place.city, place.locality, place.postcode].every(
    value => value === undefined || typeof value === 'string'
  );
}

function hasValidAdministrativeIds(place: Partial<SavedPlace>): boolean {
  return [place.stateId, place.districtId].every(
    value =>
      value === undefined || (typeof value === 'number' && Number.isInteger(value) && value > 0)
  );
}

function hasValidAccuracy(place: Partial<SavedPlace>): boolean {
  return isOptionalFiniteNumber(place.accuracyM, true) && isOptionalFiniteNumber(place.capturedAt);
}

function isOptionalFiniteNumber(value: unknown, requireNonnegative = false): boolean {
  return (
    value === undefined ||
    (typeof value === 'number' && Number.isFinite(value) && (!requireNonnegative || value >= 0))
  );
}

/** Saves a user-confirmed location only in this browser. */
export function saveLocation(place: SavedPlace): void {
  try {
    localStorage.setItem(LOCATION_KEY, JSON.stringify(place));
  } catch {
    /* Keep the selected location in memory if storage is unavailable. */
  }
}

/** Removes the user-confirmed location from this browser. */
export function clearLocation(): void {
  try {
    localStorage.removeItem(LOCATION_KEY);
    localStorage.removeItem(DEVICE_LOCATION_KEY);
  } catch {
    /* The current in-memory location can still be reset. */
  }
}
