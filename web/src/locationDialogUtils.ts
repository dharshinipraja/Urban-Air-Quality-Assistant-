import type { Language } from './i18n';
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
