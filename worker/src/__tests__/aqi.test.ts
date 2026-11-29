import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchAirQuality, pm25ToAqi } from '../aqi';

const current = {
  time: '2026-11-28T10:00',
  pm2_5: 18,
  pm10: 30,
  nitrogen_dioxide: 12,
  sulphur_dioxide: 2,
  ozone: 20,
  carbon_monoxide: 180,
};

function providerResponse(
  hourly: { time: unknown; pm2_5: unknown } = { time: [current.time], pm2_5: [18] }
): Response {
  return Response.json({ current, hourly });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('PM2.5 to AQI conversion', () => {
  it.each([
    [0, 0],
    [9, 50],
    [9.1, 51],
    [35.4, 100],
    [35.5, 101],
    [55.4, 150],
    [55.5, 151],
    [125.4, 200],
    [125.5, 201],
    [225.4, 300],
    [225.5, 301],
    [325.4, 500],
    [800, 500],
  ])('maps PM2.5 %f to AQI %i', (pm25, aqi) => {
    expect(pm25ToAqi(pm25)).toBe(aqi);
  });

  it('truncates PM2.5 to one decimal before calculating the index', () => {
    expect(pm25ToAqi(9.09)).toBe(pm25ToAqi(9));
    expect(pm25ToAqi(9.1)).toBe(51);
  });

  it('clamps negative concentration and rejects non-finite input', () => {
    expect(pm25ToAqi(-4)).toBe(0);
    expect(() => pm25ToAqi(Number.NaN)).toThrow('finite number');
  });
});

describe('Open-Meteo air-quality provider', () => {
  it('parses current pollutants and returns the next 24 hourly points', async () => {
    const times = Array.from(
      { length: 40 },
      (_, index) =>
        `2026-11-${String(28 + Math.floor(index / 24)).padStart(2, '0')}T${String(index % 24).padStart(2, '0')}:00`
    );
    const fetch = vi
      .fn()
      .mockResolvedValue(providerResponse({ time: times, pm2_5: times.map(() => 18) }));
    vi.stubGlobal('fetch', fetch);

    const result = await fetchAirQuality(12.34567, 56.78912);

    expect(result?.current).toMatchObject({
      pm25: 18,
      pm10: 30,
      aqi: 68,
      source: 'Open-Meteo / CAMS model',
    });
    expect(result?.forecast).toHaveLength(24);
    expect(String(fetch.mock.calls[0][0])).toContain('latitude=12.346');
  });

  it('keeps an empty forecast when forecast arrays are missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(providerResponse({ time: null, pm2_5: null }))
    );
    await expect(fetchAirQuality(12, 56)).resolves.toMatchObject({ forecast: [] });
  });

  it('rejects a malformed current response without exposing invalid fields', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ current: { pm2_5: 'bad' } }));
    vi.stubGlobal('fetch', fetch);

    await expect(fetchAirQuality(12, 56)).resolves.toBeNull();
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('retries provider failures and succeeds on the second request', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('unavailable', { status: 503 }))
      .mockResolvedValueOnce(providerResponse());
    vi.stubGlobal('fetch', fetch);

    await expect(fetchAirQuality(12, 56)).resolves.toMatchObject({ current: { pm25: 18 } });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('returns null after repeated request timeouts', async () => {
    const fetch = vi.fn().mockRejectedValue(new DOMException('Timed out', 'TimeoutError'));
    vi.stubGlobal('fetch', fetch);

    await expect(fetchAirQuality(12, 56)).resolves.toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('serves a validated cache hit without contacting Open-Meteo', async () => {
    const cached = {
      current: {
        aqi: 57,
        pm25: 18,
        pm10: 30,
        no2: 12,
        so2: 2,
        o3: 20,
        co: 180,
        observedAt: current.time,
        source: 'Open-Meteo / CAMS model',
      },
      forecast: [],
    };
    const match = vi.fn().mockResolvedValue(Response.json(cached));
    const put = vi.fn();
    vi.stubGlobal('caches', { default: { match, put } });
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    const result = await fetchAirQuality(12.3456, 56.7891, 'https://urban.example');

    expect(result).toEqual(cached);
    expect(match.mock.calls[0][0].url).toContain('/__cache/air-quality/v2?');
    expect(match.mock.calls[0][0].url).toContain('lat=12.346');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('ignores invalid cache entries and stores valid provider data for 15 minutes', async () => {
    const match = vi.fn().mockResolvedValue(Response.json({ invalid: true }));
    const put = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('caches', { default: { match, put } });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(providerResponse()));

    const result = await fetchAirQuality(12, 56, 'https://urban.example');

    expect(result?.current.pm25).toBe(18);
    expect(put).toHaveBeenCalledOnce();
    expect((put.mock.calls[0][1] as Response).headers.get('Cache-Control')).toBe(
      'public, max-age=900'
    );
  });

  it('rejects invalid coordinates before making a provider request', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    await expect(fetchAirQuality(91, 181)).resolves.toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});
