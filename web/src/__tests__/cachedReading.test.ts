// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { buildAdvice } from '../../../shared/src/index';
import {
  clearCachedReading,
  parseLiveReading,
  readCachedReading,
  saveCachedReading,
  type CachedReading,
} from '../cachedReading';

const validReading: CachedReading = {
  advice: buildAdvice('Delhi', 100, 35),
  forecast: [{ time: '2026-11-29T10:00', pm25: 35, aqi: 100 }],
  measurement: {
    aqi: 100,
    pm25: 35,
    pm10: 50,
    no2: null,
    so2: 1,
    o3: 20,
    co: 100,
    observedAt: '2026-11-29T10:00',
    source: 'Open-Meteo / CAMS model',
  },
  observedAt: '2026-11-29T10:00',
  source: 'Open-Meteo / CAMS model',
  savedAt: Date.now(),
  lat: 28.6,
  lon: 77.2,
};

afterEach(() => localStorage.clear());

describe('cached air-quality reading storage', () => {
  it('validates all required fields in a Worker response before use', () => {
    const { advice, measurement, forecast } = validReading;
    expect(parseLiveReading({ advice, measurement, forecast })).toEqual({
      advice,
      measurement,
      forecast,
    });
    expect(
      parseLiveReading({ advice: { ...advice, dailyRoutine: null }, measurement, forecast })
    ).toBeNull();
    expect(
      parseLiveReading({ advice, measurement: { ...measurement, aqi: 501 }, forecast })
    ).toBeNull();
  });

  it('round-trips a valid same-device reading', () => {
    saveCachedReading(validReading);
    expect(readCachedReading()).toEqual(validReading);
  });

  it('accepts a forecast-only cache without pollutant measurements', () => {
    const forecastOnly = { ...validReading, measurement: undefined };
    saveCachedReading(forecastOnly);
    expect(readCachedReading()?.measurement).toBeUndefined();
  });

  it.each([
    { ...validReading, forecast: [{ time: 'bad', pm25: 'high', aqi: 1 }] },
    { ...validReading, measurement: { ...validReading.measurement, pm25: Number.NaN } },
    { ...validReading, lat: 91 },
    { ...validReading, advice: { aqi: 'high', pm25: 10 } },
  ])('ignores corrupted cached values', value => {
    localStorage.setItem('urban-air-last-live-v1', JSON.stringify(value));
    expect(readCachedReading()).toBeNull();
  });

  it('returns null for malformed JSON and removes the saved reading when cleared', () => {
    localStorage.setItem('urban-air-last-live-v1', '{broken');
    expect(readCachedReading()).toBeNull();
    saveCachedReading(validReading);
    clearCachedReading();
    expect(readCachedReading()).toBeNull();
  });
});
