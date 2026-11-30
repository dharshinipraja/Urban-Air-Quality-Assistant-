import { z } from 'zod';

/** Current measured/modelled pollutant concentrations from one provider timestamp. */
export interface AirQuality {
  aqi: number;
  pm25: number;
  pm10: number | null;
  no2: number | null;
  so2: number | null;
  o3: number | null;
  co: number | null;
  observedAt: string;
  source: 'Open-Meteo / CAMS model';
}

/** A predicted hourly PM2.5 value; it must not be presented as an observation. */
export interface ForecastPoint {
  time: string;
  pm25: number;
  aqi: number;
}

/** Provider response with both current conditions and the next 24 hour forecast. */
export interface AirQualityResult {
  current: AirQuality;
  forecast: ForecastPoint[];
}

const TIMEOUT_MS = 5_000;
const RETRY_DELAY_MS = 250;
const MAX_ATTEMPTS = 2;
const CACHE_TTL_SECONDS = 15 * 60;
const CACHE_PATH = '/__cache/air-quality/v2';
const PM25_DECIMAL_SCALE = 10;
const PM25_TRUNCATION_EPSILON = 1e-9;
const MAX_PM25_FOR_AQI_500 = 325.4;
const MAX_AQI = 500;
const AQI_POINTS = [
  [0, 9, 0, 50],
  [9.1, 35.4, 51, 100],
  [35.5, 55.4, 101, 150],
  [55.5, 125.4, 151, 200],
  [125.5, 225.4, 201, 300],
  [225.5, 325.4, 301, 500],
] as const;
const numericValue = z.number().finite();
const nullableNumericValue = numericValue.nullable();
const forecastSchema = z.object({ time: z.string(), pm25: numericValue, aqi: numericValue });
const airQualityResultSchema = z.object({
  current: z.object({
    aqi: numericValue,
    pm25: numericValue,
    pm10: nullableNumericValue,
    no2: nullableNumericValue,
    so2: nullableNumericValue,
    o3: nullableNumericValue,
    co: nullableNumericValue,
    observedAt: z.string(),
    source: z.literal('Open-Meteo / CAMS model'),
  }),
  forecast: z.array(forecastSchema).max(24),
});
type EdgeCache = Pick<Cache, 'match' | 'put'>;

/** Maps modelled PM2.5 to the 2024 US EPA AQI breakpoints as an estimate, not an official AQI. */
export function pm25ToAqi(value: number): number {
  if (!Number.isFinite(value)) throw new TypeError('PM2.5 must be a finite number.');
  const concentration =
    Math.floor(Math.max(0, value) * PM25_DECIMAL_SCALE + PM25_TRUNCATION_EPSILON) /
    PM25_DECIMAL_SCALE;
  const point =
    AQI_POINTS.find(entry => concentration <= entry[1]) ?? AQI_POINTS[AQI_POINTS.length - 1];
  const interpolated =
    ((point[3] - point[2]) / (point[1] - point[0])) *
      (Math.min(concentration, MAX_PM25_FOR_AQI_500) - point[0]) +
    point[2];
  return Math.max(0, Math.min(MAX_AQI, Math.round(interpolated)));
}

/** Fetches JSON with a bounded timeout and retry for transient provider failures. */
async function fetchJson(url: URL): Promise<unknown | null> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (response.ok) return (await response.json()) as unknown;
    } catch {
      // A single retry handles short network interruptions and provider timeouts.
    }
    if (attempt + 1 < MAX_ATTEMPTS)
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS));
  }
  return null;
}

/** Narrows an unknown provider field to a finite number or unavailable value. */
function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Returns the Worker Cache API when present; local development remains uncached. */
function edgeCache(): EdgeCache | null {
  return (globalThis.caches as unknown as { default?: EdgeCache } | undefined)?.default ?? null;
}

/** Produces a stable same-origin cache key for the rounded provider coordinates. */
function cacheRequest(origin: string, lat: number, lon: number): Request {
  const key = new URL(CACHE_PATH, origin);
  key.searchParams.set('lat', lat.toFixed(3));
  key.searchParams.set('lon', lon.toFixed(3));
  return new Request(key);
}

/** Reads and validates cached advice inputs; corrupt entries are ignored. */
async function readCached(cache: EdgeCache, key: Request): Promise<AirQualityResult | null> {
  try {
    const response = await cache.match(key);
    if (!response) return null;
    const parsed = airQualityResultSchema.safeParse((await response.json()) as unknown);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Caches a validated result for fifteen minutes without failing the live response. */
async function writeCached(
  cache: EdgeCache,
  key: Request,
  result: AirQualityResult
): Promise<void> {
  const response = new Response(JSON.stringify(result), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}`,
    },
  });
  try {
    await cache.put(key, response);
  } catch {
    // Cache availability must never prevent fresh air-quality data from being served.
  }
}

/** Parses the Open-Meteo response into current conditions and a bounded forecast. */
function parseProviderResult(data: unknown): AirQualityResult | null {
  if (typeof data !== 'object' || data === null) return null;
  const provider = data as {
    current?: Record<string, unknown>;
    hourly?: { time?: unknown; pm2_5?: unknown };
  };
  const current = provider.current;
  const pm25 = numberOrNull(current?.pm2_5);
  if (!current || pm25 === null || typeof current.time !== 'string') return null;
  const currentTime = current.time;

  const times = Array.isArray(provider.hourly?.time) ? provider.hourly.time : [];
  const values = Array.isArray(provider.hourly?.pm2_5) ? provider.hourly.pm2_5 : [];
  const forecast = times
    .flatMap((time, index) => {
      const value = numberOrNull(values[index]);
      return typeof time === 'string' && time >= currentTime && value !== null
        ? [{ time, pm25: value, aqi: pm25ToAqi(value) }]
        : [];
    })
    .slice(0, 24);

  return {
    current: {
      aqi: pm25ToAqi(pm25),
      pm25,
      pm10: numberOrNull(current.pm10),
      no2: numberOrNull(current.nitrogen_dioxide),
      so2: numberOrNull(current.sulphur_dioxide),
      o3: numberOrNull(current.ozone),
      co: numberOrNull(current.carbon_monoxide),
      observedAt: currentTime,
      source: 'Open-Meteo / CAMS model',
    },
    forecast,
  };
}

/** Fetches Open-Meteo current pollutants, caching results per rounded coordinates. */
export async function fetchAirQuality(
  lat: number,
  lon: number,
  cacheOrigin?: string
): Promise<AirQualityResult | null> {
  if (!isValidCoordinates(lat, lon)) return null;
  const roundedLat = Number(lat.toFixed(3));
  const roundedLon = Number(lon.toFixed(3));
  const cache = cacheOrigin ? edgeCache() : null;
  const key = cache && cacheOrigin ? cacheRequest(cacheOrigin, roundedLat, roundedLon) : null;
  const cached = cache && key ? await readCached(cache, key) : null;
  if (cached) return cached;
  return fetchAndCache(roundedLat, roundedLon, cache, key);
}

function isValidCoordinates(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    Number.isFinite(lon) &&
    lon >= -180 &&
    lon <= 180
  );
}

async function fetchAndCache(
  lat: number,
  lon: number,
  cache: EdgeCache | null,
  key: Request | null
): Promise<AirQualityResult | null> {
  const result = await fetchProvider(lat, lon);
  if (result && cache && key) await writeCached(cache, key, result);
  return result;
}

/** Builds the provider URL using the same coordinate precision as its cache key. */
function providerUrl(lat: number, lon: number): URL {
  const url = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  url.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: 'pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide',
    hourly: 'pm2_5',
    forecast_days: '2',
    timezone: 'auto',
  }).toString();
  return url;
}

/** Fetches provider data and returns null when the response is unavailable or malformed. */
async function fetchProvider(lat: number, lon: number): Promise<AirQualityResult | null> {
  const data = await fetchJson(providerUrl(lat, lon));
  return parseProviderResult(data);
}
