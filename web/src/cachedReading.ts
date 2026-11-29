import type { Advice, Recommendation } from '../../shared/src/index';
import type { AirMeasurement } from './locationTypes';
import type { ForecastPoint } from './ForecastChart';

const CACHE_KEY = 'urban-air-last-live-v1';

/** A validated same-device copy of the most recent live air-quality response. */
export interface CachedReading {
  advice: Advice;
  forecast: ForecastPoint[];
  measurement?: AirMeasurement;
  observedAt: string;
  source: string;
  savedAt: number;
  lat: number;
  lon: number;
}

/** A structurally validated live response from the Worker API. */
export interface LiveReadingResponse {
  advice: Advice;
  measurement: AirMeasurement;
  forecast: ForecastPoint[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isForecastPoint(value: unknown): value is ForecastPoint {
  if (!isRecord(value)) return false;
  return (
    typeof value.time === 'string' &&
    value.time.length > 0 &&
    isFiniteNumber(value.pm25) &&
    value.pm25 >= 0 &&
    isFiniteNumber(value.aqi) &&
    value.aqi >= 0 &&
    value.aqi <= 500
  );
}

function isMeasurement(value: unknown): value is AirMeasurement {
  if (!isRecord(value)) return false;
  const pollutantFields = ['pm10', 'no2', 'so2', 'o3', 'co'] as const;
  return (
    isFiniteNumber(value.pm25) &&
    value.pm25 >= 0 &&
    isFiniteNumber(value.aqi) &&
    value.aqi >= 0 &&
    value.aqi <= 500 &&
    pollutantFields.every(field => value[field] === null || isFiniteNumber(value[field])) &&
    typeof value.observedAt === 'string' &&
    typeof value.source === 'string'
  );
}

function isRecommendation(value: unknown): value is Recommendation {
  if (!isRecord(value) || !isRecord(value.impact)) return false;
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.title === 'string' &&
    typeof value.why === 'string' &&
    ['high', 'medium', 'low'].includes(String(value.priority)) &&
    typeof value.impact.exposureImpact === 'string' &&
    typeof value.impact.basis === 'string'
  );
}

function isAdvice(value: unknown): value is Advice {
  if (!isRecord(value)) return false;
  return (
    typeof value.location === 'string' &&
    isFiniteNumber(value.aqi) &&
    value.aqi >= 0 &&
    value.aqi <= 500 &&
    isFiniteNumber(value.pm25) &&
    value.pm25 >= 0 &&
    typeof value.category === 'string' &&
    typeof value.risk === 'string' &&
    typeof value.summary === 'string' &&
    ['dailyRoutine', 'indoorAir', 'sustainableAlternatives'].every(
      field => Array.isArray(value[field]) && value[field].every(isRecommendation)
    ) &&
    (value.medicalNote === undefined || typeof value.medicalNote === 'string')
  );
}

/** Validates untrusted API JSON before the dashboard renders or caches it. */
export function parseLiveReading(value: unknown): LiveReadingResponse | null {
  if (!isRecord(value) || !isAdvice(value.advice) || !isMeasurement(value.measurement)) return null;
  if (!Array.isArray(value.forecast) || !value.forecast.every(isForecastPoint)) return null;
  return {
    advice: value.advice,
    measurement: value.measurement,
    forecast: value.forecast,
  };
}

/** Reads structurally valid same-device measurements and ignores corrupted cache entries. */
export function readCachedReading(): CachedReading | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    if (!isRecord(value) || !isAdvice(value.advice)) return null;
    if (!Array.isArray(value.forecast) || !value.forecast.every(isForecastPoint)) return null;
    if (value.measurement !== undefined && !isMeasurement(value.measurement)) return null;
    if (
      typeof value.observedAt !== 'string' ||
      typeof value.source !== 'string' ||
      !isFiniteNumber(value.savedAt)
    )
      return null;
    if (!isFiniteNumber(value.lat) || value.lat < -90 || value.lat > 90) return null;
    if (!isFiniteNumber(value.lon) || value.lon < -180 || value.lon > 180) return null;
    return value as unknown as CachedReading;
  } catch {
    return null;
  }
}

/** Stores the validated live response locally without making storage a requirement. */
export function saveCachedReading(reading: CachedReading): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(reading));
  } catch {
    /* Live data remains available in memory. */
  }
}

/** Removes cached measurements, which include the selected coordinates. */
export function clearCachedReading(): void {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    /* The current view can still be cleared. */
  }
}
