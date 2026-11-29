import { afterEach, describe, expect, it, vi } from 'vitest';
import { handler } from '../index';

let requestNumber = 1;
function request(path: string, options: RequestInit = {}): Request {
  const headers = new Headers(options.headers);
  headers.set('CF-Connecting-IP', `198.51.100.${requestNumber++}`);
  return new Request(`https://urban.example${path}`, { ...options, headers });
}

function response(data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

const stateRows = Array.from({ length: 36 }, (_, index) => ({
  state_lgd_code: index + 1,
  state_name: `Region ${index + 1}`,
}));

afterEach(() => vi.unstubAllGlobals());

describe('India location API', () => {
  it('rejects cross-origin directory requests', async () => {
    const mockFetch = vi.fn();
    vi.stubGlobal('fetch', mockFetch);
    const result = await handler({
      request: request('/api/locations/states', {
        headers: { Origin: 'https://untrusted.example' },
      }),
    });
    expect(result.status).toBe(403);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('returns all 36 dynamic states and stable LGD identifiers', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        response({ success: true, data: stateRows, meta: { source_date: '01Nov2026' } })
      )
    );
    const result = await handler({ request: request('/api/locations/states') });
    const body = (await result.json()) as {
      data: Array<{ id: string; code: number }>;
      meta: { sourceDate: string };
    };
    expect(result.status).toBe(200);
    expect(body.data).toHaveLength(36);
    expect(body.data.find(item => item.code === 32)).toEqual({
      id: 'lgd-state-32',
      code: 32,
      name: 'Region 32',
    });
    expect(body.meta.sourceDate).toBe('01Nov2026');
  });

  it('returns only districts belonging to the selected LGD state', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        response({ success: true, data: [{ district_lgd_code: 607, district_name: 'Ernakulam' }] })
      )
    );
    const result = await handler({ request: request('/api/locations/districts?state_id=32') });
    const body = (await result.json()) as {
      data: Array<{ id: string; code: number; name: string }>;
    };
    expect(body.data).toEqual([{ id: 'lgd-district-32-607', code: 607, name: 'Ernakulam' }]);
  });

  it('filters city suggestions by selected state and district', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/v1/states'))
        return response({
          success: true,
          data: [
            { state_lgd_code: 32, state_name: 'Kerala' },
            ...stateRows.filter(item => item.state_lgd_code !== 32),
          ],
        });
      if (url.includes('/v1/districts'))
        return response({
          success: true,
          data: [{ district_lgd_code: 607, district_name: 'Ernakulam' }],
        });
      return response({
        results: [
          {
            id: 1,
            name: 'Kochi',
            latitude: 9.93,
            longitude: 76.27,
            admin1: 'Kerala',
            admin2: 'Ernakulam',
            country_code: 'IN',
            feature_code: 'PPLA3',
          },
          {
            id: 2,
            name: 'Kochi',
            latitude: 26,
            longitude: 80,
            admin1: 'Uttar Pradesh',
            admin2: 'Ernakulam',
            country_code: 'IN',
            feature_code: 'PPLA3',
          },
        ],
      });
    });
    vi.stubGlobal('fetch', mockFetch);
    const result = await handler({
      request: request('/api/locations/cities?q=Kochi&state_id=32&district_id=607'),
    });
    const body = (await result.json()) as { data: Array<{ id: string; name: string }> };
    expect(body.data).toEqual([
      {
        id: 'geonames-1',
        name: 'Kochi',
        latitude: 9.93,
        longitude: 76.27,
        state: 'Kerala',
        district: 'Ernakulam',
        postcode: null,
      },
    ]);
  });

  it('rejects invalid coordinates before calling reverse geocoding', async () => {
    const mockFetch = vi.fn();
    vi.stubGlobal('fetch', mockFetch);
    const result = await handler({
      request: request('/api/location/reverse-geocode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: 91, lon: 77 }),
      }),
    });
    expect(result.status).toBe(400);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('reverse-geocodes and verifies a location against India district boundaries', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) =>
      String(input).includes('nominatim')
        ? response({
            osm_type: 'relation',
            osm_id: 5,
            display_name: 'Kochi, Ernakulam, Kerala, India',
            address: {
              country_code: 'in',
              state: 'Kerala',
              state_district: 'Ernakulam',
              city: 'Kochi',
            },
          })
        : response({
            features: [{ attributes: { district: 'Ernakulam', state: 'Kerala', country: 'IND' } }],
          })
    );
    vi.stubGlobal('fetch', mockFetch);
    const result = await handler({
      request: request('/api/location/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: 9.93, lon: 76.27, state: 'Kerala', district: 'Ernakulam' }),
      }),
    });
    const body = (await result.json()) as {
      verified: boolean;
      location: { state: string; district: string };
    };
    expect(result.status).toBe(200);
    expect(body.verified).toBe(true);
    expect(body.location).toMatchObject({ state: 'Kerala', district: 'Ernakulam' });
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});
