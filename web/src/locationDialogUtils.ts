import type { Language } from './i18n';
import type { DeviceCoordinates, ReverseResult } from './locationDialogTypes';
import { TEXT } from './locationDialogText';

/** Requests high-accuracy browser coordinates only after the explicit consent action. */
export function requestCoordinates(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('unsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 20000,
      maximumAge: 0,
    });
  });
}

/** Converts an accuracy radius to the requested transparent display bands. */
export function accuracyBand(meters: number, language: Language): string {
  const labels = TEXT[language];
  return meters <= 50 ? labels.high : meters <= 200 ? labels.moderate : labels.low;
}

/** Creates a concise header label while retaining the complete address separately. */
export function locationLabel(
  city: string,
  locality: string,
  district: string,
  state: string,
  fallback: string
): string {
  return [locality || city, district, state].filter(Boolean).join(', ') || fallback;
}

/** Resolves explicit device coordinates to a verified reverse-geocoded preview. */
export async function resolveDeviceLocation(): Promise<{
  coordinates: DeviceCoordinates;
  location: ReverseResult;
}> {
  const position = await requestCoordinates();
  const coordinates = {
    lat: position.coords.latitude,
    lon: position.coords.longitude,
    accuracy: position.coords.accuracy,
    timestamp: position.timestamp,
  };
  if (!hasValidCoordinates(coordinates)) throw new Error('invalid-coordinates');
  const response = await fetch('/api/location/reverse-geocode', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lat: coordinates.lat, lon: coordinates.lon }),
  });
  const result = (await response.json()) as { location?: ReverseResult };
  if (response.status === 503) throw new Error('validation');
  if (!response.ok || !result.location) throw new Error('not-found');
  return { coordinates, location: result.location };
}

function hasValidCoordinates(coordinates: DeviceCoordinates): boolean {
  return (
    [coordinates.lat, coordinates.lon, coordinates.accuracy, coordinates.timestamp].every(
      Number.isFinite
    ) &&
    coordinates.lat >= -90 &&
    coordinates.lat <= 90 &&
    coordinates.lon >= -180 &&
    coordinates.lon <= 180 &&
    coordinates.accuracy >= 0
  );
}

/** Converts browser and provider failures to the current language's dialog copy. */
export function locationErrorMessage(cause: unknown, language: Language): string {
  const text = TEXT[language];
  if (cause instanceof Error && cause.message === 'validation') return text.validation;
  if (cause instanceof Error && cause.message === 'not-found') return text.notFound;
  if (cause instanceof Error && cause.message === 'invalid-coordinates') return text.unavailable;
  if (cause instanceof Error && cause.message === 'unsupported') return text.unavailable;
  if (isGeolocationError(cause)) return geolocationErrorMessage(cause.code, language);
  return text.notFound;
}

function isGeolocationError(cause: unknown): cause is GeolocationPositionError {
  return (
    typeof cause === 'object' && cause !== null && 'code' in cause && typeof cause.code === 'number'
  );
}

function geolocationErrorMessage(code: number, language: Language): string {
  const text = TEXT[language];
  if (code === 1) return text.denied;
  if (code === 3) return text.timeout;
  return text.unavailable;
}
