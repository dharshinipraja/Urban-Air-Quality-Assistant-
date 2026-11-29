// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearLocation,
  loadDeviceLocationEnabled,
  loadLocation,
  saveDeviceLocationEnabled,
  saveLocation,
} from '../locationStorage';
import type { SavedPlace } from '../locationTypes';

const place: SavedPlace = {
  id: 'koch-1',
  name: 'Kochi',
  lat: 9.93,
  lon: 76.27,
  state: 'Kerala',
  district: 'Ernakulam',
  city: 'Kochi',
  locality: '',
  postcode: '682001',
  method: 'manual',
};

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('location browser storage', () => {
  it('defaults device location to enabled and validates stored consent', () => {
    expect(loadDeviceLocationEnabled()).toBe(true);
    saveDeviceLocationEnabled(false);
    expect(loadDeviceLocationEnabled()).toBe(false);
    localStorage.setItem('urban-air-device-location-enabled-v1', 'unexpected');
    expect(loadDeviceLocationEnabled()).toBe(true);
  });

  it('round-trips a valid selected location', () => {
    saveLocation(place);
    expect(loadLocation()).toEqual(place);
  });

  it.each([
    '{broken',
    'null',
    '[]',
    JSON.stringify({ ...place, lat: 91 }),
    JSON.stringify({ ...place, lon: Number.NaN }),
    JSON.stringify({ ...place, method: 'ip' }),
    JSON.stringify({ ...place, districtId: 0 }),
    JSON.stringify({ ...place, accuracyM: -1 }),
    JSON.stringify({ ...place, capturedAt: 'yesterday' }),
    JSON.stringify({ ...place, address: 42 }),
  ])('ignores invalid saved locations', value => {
    localStorage.setItem('urban-air-confirmed-location-v1', value);
    expect(loadLocation()).toBeNull();
  });

  it('clears both the saved location and device location preference', () => {
    saveLocation(place);
    saveDeviceLocationEnabled(false);
    clearLocation();

    expect(loadLocation()).toBeNull();
    expect(loadDeviceLocationEnabled()).toBe(true);
  });

  it('falls back safely when browser storage reads and writes fail', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });

    expect(loadLocation()).toBeNull();
    expect(loadDeviceLocationEnabled()).toBe(true);
    expect(() => saveLocation(place)).not.toThrow();
    expect(() => saveDeviceLocationEnabled(false)).not.toThrow();
  });
});
