import type { Advice } from '../../shared/src/index';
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isForecastPoint(value: unknown): value is ForecastPoint {
  if (!isRecord(value)) return false;
  return typeof value.time === 'string' && isFiniteNumber(value.pm25) && isFiniteNumber(value.aqi);
}

function isMeasurement(value: unknown): value is AirMeasurement {
  if (!isRecord(value)) return false;
  const pollutantFields = ['pm10', 'no2', 'so2', 'o3', 'co'] as const;
  return (
    isFiniteNumber(value.pm25) &&
    isFiniteNumber(value.aqi) &&
    pollutantFields.every(field => value[field] === null || isFiniteNumber(value[field])) &&
    typeof value.observedAt === 'string' &&
    typeof value.source === 'string'
  );
}

/** Reads structurally valid same-device measurements and ignores corrupted cache entries. */
export function readCachedReading(): CachedReading | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    if (!isRecord(value) || !isRecord(value.advice)) return null;
    if (!isFiniteNumber(value.advice.aqi) || !isFiniteNumber(value.advice.pm25)) return null;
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
