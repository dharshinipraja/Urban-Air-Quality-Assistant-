import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getDistricts,
  getStates,
  reverseGeocode,
  searchCities,
  validateLocation,
} from '../locations';

const cacheOrigin = 'https://urban.example';

function response(data: unknown): Response {
  return Response.json(data);
}

function cacheFor(reverse: unknown, boundary?: unknown) {
  return {
    match: vi.fn(async (key: RequestInfo | URL) => {
      const provider = new URL(String(key)).searchParams.get('provider') ?? '';
      if (provider.includes('nominatim') || provider.includes('reverse')) return response(reverse);
      if (provider.includes('livingatlas'))
        return boundary === undefined ? undefined : response(boundary);
      return undefined;
    }),
    put: vi.fn().mockResolvedValue(undefined),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('LGD location directories', () => {
  it('normalizes supported field aliases, trims names, and skips malformed rows', async () => {
    const data: Array<Record<string, unknown>> = Array.from({ length: 36 }, (_, index) => ({
      state_lgd_code: index + 1,
      state_name: ` Region ${index + 1} `,
    }));
    data.push({ state_lgd_code: -1, state_name: 'Invalid code' });
    data.push({ state_lgd_code: 40, state_name: '   ' });
    data[0] = {
      state_lgd_code: undefined,
      state_name: undefined,
      lgd_code: 2,
      name: 'Alias state',
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ success: true, data })));

    const result = await getStates(cacheOrigin);

    expect(result?.data).toHaveLength(36);
    expect(result?.data).toContainEqual({ id: 'lgd-state-2', code: 2, name: 'Alias state' });
    expect(result?.sourceDate).toBeNull();
  });

  it('rejects invalid and incomplete state directories', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(response({ success: true, data: [] }))
      .mockResolvedValueOnce(response({ success: false, data: [] }));
    vi.stubGlobal('fetch', fetch);

    await expect(getStates(cacheOrigin)).resolves.toBeNull();
    await expect(getStates(cacheOrigin)).resolves.toBeNull();
  });

  it('normalizes district aliases and returns null when there are no usable districts', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        response({
          success: true,
          data: [{ district_lgd_code: '607', district_name: 'Ernakulam' }],
        })
      )
      .mockResolvedValueOnce(response({ success: true, data: [{ id: 0, name: 'invalid' }] }));
    vi.stubGlobal('fetch', fetch);

    await expect(getDistricts(32, cacheOrigin)).resolves.toMatchObject({
      data: [{ id: 'lgd-district-32-607', code: 607, name: 'Ernakulam' }],
    });
    await expect(getDistricts(32, cacheOrigin)).resolves.toBeNull();
  });

  it('returns null for malformed and unavailable district responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('unavailable', { status: 502 })));
    await expect(getDistricts(32, cacheOrigin)).resolves.toBeNull();
  });
});

describe('city geocoding', () => {
  it('filters by country, normalized state and district, and populated-place code', async () => {
    const good = {
      id: 1,
      name: 'Kochi',
      latitude: 9.93,
      longitude: 76.27,
      admin1: 'Kerala State',
      admin2: 'Ernakulam District',
      country_code: 'IN',
      feature_code: 'PPLA3',
    };
    const fetch = vi.fn().mockResolvedValue(
      response({
        results: [
          good,
          { ...good, id: 2, country_code: 'US' },
          { ...good, id: 3, admin1: 'Tamil Nadu' },
          { ...good, id: 4, admin2: 'Kozhikode' },
          { ...good, id: 5, feature_code: 'PARK' },
        ],
      })
    );
    vi.stubGlobal('fetch', fetch);

    const result = await searchCities('Kochi', 'Kerala', 'Ernakulam', cacheOrigin);

    expect(result).toEqual([
      {
        id: 'geonames-1',
        name: 'Kochi',
        latitude: 9.93,
        longitude: 76.27,
        state: 'Kerala State',
        district: 'Ernakulam District',
        postcode: null,
      },
    ]);
    expect(String(fetch.mock.calls[0][0])).toContain('countryCode=IN');
  });

  it('handles omitted results and malformed geocoder payloads', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(response({}))
      .mockResolvedValueOnce(response({ results: 'bad' }));
    vi.stubGlobal('fetch', fetch);

    await expect(searchCities('Kochi', 'Kerala', 'Ernakulam', cacheOrigin)).resolves.toEqual([]);
    await expect(searchCities('Kochi', 'Kerala', 'Ernakulam', cacheOrigin)).resolves.toBeNull();
  });
});

describe('reverse geocoding and district verification', () => {
  it('rejects invalid coordinates without making a provider request', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    await expect(reverseGeocode({ lat: 91, lon: 20 }, cacheOrigin)).resolves.toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('fills missing reverse-address fields and supports address aliases', async () => {
    vi.stubGlobal('caches', {
      default: cacheFor({
        osm_type: 'node',
        osm_id: 3,
        display_name: 'Kochi, Kerala, India',
        address: {
          country_code: 'IN',
          state: 'Kerala',
          state_district: 'Ernakulam',
          town: 'Kochi',
          neighbourhood: 'Fort Kochi',
        },
      }),
    });

    await expect(reverseGeocode({ lat: 9.93, lon: 76.27 }, cacheOrigin)).resolves.toMatchObject({
      id: 'osm-node-3',
      state: 'Kerala',
      district: 'Ernakulam',
      city: 'Kochi',
      locality: 'Fort Kochi',
      postcode: '',
      countryCode: 'in',
    });
  });

  it('returns unverified for a non-India reverse-geocoded place', async () => {
    vi.stubGlobal('caches', {
      default: cacheFor({
        osm_type: 'node',
        osm_id: 3,
        display_name: 'Somewhere',
        address: { country_code: 'us', state: 'California', city: 'Oakland' },
      }),
    });

    await expect(
      validateLocation({ lat: 37, lon: -122, state: 'California' }, cacheOrigin)
    ).resolves.toMatchObject({ verified: false });
  });

  it('rejects a validation request if reverse lookup lacks a state', async () => {
    vi.stubGlobal('caches', {
      default: cacheFor({
        osm_type: 'node',
        osm_id: 3,
        display_name: 'Unknown',
        address: { country_code: 'in' },
      }),
    });

    await expect(
      validateLocation({ lat: 9, lon: 76, state: 'Kerala' }, cacheOrigin)
    ).resolves.toBeNull();
  });

  it('requires matching boundary state, district, and India country code', async () => {
    const reverse = {
      osm_type: 'node',
      osm_id: 3,
      display_name: 'Kochi, Kerala, India',
      address: { country_code: 'in', state: 'Kerala', state_district: 'Ernakulam', city: 'Kochi' },
    };
    vi.stubGlobal('caches', {
      default: cacheFor(reverse, {
        features: [{ attributes: { district: 'Ernakulam', state: 'Kerala', country: 'IN' } }],
      }),
    });

    await expect(
      validateLocation(
        { lat: 9.93, lon: 76.27, state: 'Kerala', district: 'Ernakulam' },
        cacheOrigin
      )
    ).resolves.toMatchObject({ verified: true });
    await expect(
      validateLocation(
        { lat: 9.93, lon: 76.27, state: 'Kerala', district: 'Kozhikode' },
        cacheOrigin
      )
    ).resolves.toMatchObject({ verified: false });
  });
});
