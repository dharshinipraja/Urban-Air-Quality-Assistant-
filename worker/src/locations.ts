import { z } from 'zod';

/** A stable administrative location suggestion. */
export interface LocationOption {
  id: string;
  name: string;
  code: number;
}
/** Directory records and the publisher's source snapshot date. */
export interface LocationDirectory {
  data: LocationOption[];
  sourceDate: string | null;
}
/** A city candidate with its GeoNames identifier and India hierarchy. */
export interface CityOption {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  state: string;
  district: string;
  postcode: string | null;
}
/** A reverse-geocoded device location and available address parts. */
export interface ReverseLocation {
  id: string;
  latitude: number;
  longitude: number;
  address: string;
  state: string;
  district: string;
  city: string;
  locality: string;
  postcode: string;
  countryCode: string;
}

const DIRECTORY_URL = 'https://india-lgd-index-api.vercel.app/v1';
const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';
const INDIA_BOUNDARY_URL =
  'https://livingatlas.esri.in/server/rest/services/LivingAtlas/IND_AdminBoundary/MapServer/2/query';
const REQUEST_TIMEOUT_MS = 7000;
const ADDRESS_TTL_SECONDS = 60 * 60 * 24 * 30;
const SEARCH_TTL_SECONDS = 60 * 60 * 24;
const MIN_INDIA_ADMIN1_COUNT = 36;
const NOMINATIM_MIN_INTERVAL_MS = 1000;
const POPULATED_PLACE_CODES = new Set(['PPLC', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4', 'PPL', 'PPLX']);
let lastNominatimRequestAt = 0;
let nominatimQueue: Promise<void> = Promise.resolve();
const directoryResponseSchema = z.object({
  success: z.literal(true),
  data: z.array(z.record(z.unknown())),
  meta: z.object({ source_date: z.string().optional() }).optional(),
});
const reverseSchema = z.object({
  lat: z.coerce.number().gte(-90).lte(90),
  lon: z.coerce.number().gte(-180).lte(180),
});
const geocodeSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.number(),
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        admin1: z.string().optional(),
        admin2: z.string().optional(),
        country_code: z.string(),
        feature_code: z.string().optional(),
        postcodes: z.array(z.string()).optional(),
      })
    )
    .optional(),
});
const addressSchema = z.object({
  state: z.string().optional(),
  state_district: z.string().optional(),
  district: z.string().optional(),
  county: z.string().optional(),
  city: z.string().optional(),
  town: z.string().optional(),
  village: z.string().optional(),
  municipality: z.string().optional(),
  suburb: z.string().optional(),
  neighbourhood: z.string().optional(),
  postcode: z.string().optional(),
  country_code: z.string().optional(),
});
const reverseResponseSchema = z.object({
  osm_type: z.string(),
  osm_id: z.number(),
  display_name: z.string(),
  address: addressSchema,
});
const boundaryResponseSchema = z.object({
  features: z.array(
    z.object({
      attributes: z.object({ district: z.string(), state: z.string(), country: z.string() }),
    })
  ),
});
type EdgeCache = Pick<Cache, 'match' | 'put'>;

/** Returns Cloudflare's default Cache API when running on Workers. */
function getEdgeCache(): EdgeCache | null {
  return (globalThis.caches as unknown as { default?: EdgeCache } | undefined)?.default ?? null;
}

/** Returns an integer administrative code from the LGD mirror's field aliases. */
function codeFrom(row: Record<string, unknown>): number | null {
  const value = row.lgd_code ?? row.state_lgd_code ?? row.district_lgd_code ?? row.code ?? row.id;
  const parsed =
    typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

/** Returns a display name from the LGD mirror's field aliases. */
function nameFrom(row: Record<string, unknown>): string | null {
  const value = row.name ?? row.state_name ?? row.district_name ?? row.state_or_ut_name;
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** Normalizes names for comparing geocoded administrative hierarchy labels. */
function normalizeName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(national capital territory of|nct of|district|state|union territory|ut)\b/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/** Fetches and validates a JSON provider response, using the Worker cache when available. */
async function fetchProviderJson(
  url: URL,
  ttl: number,
  cacheOrigin: string,
  headers?: HeadersInit
): Promise<unknown | null> {
  const cache = getEdgeCache();
  const cacheKey = cacheUrl(cacheOrigin, url);
  try {
    const cached = cache ? await cache.match(cacheKey) : undefined;
    if (cached) return await cached.json();
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    if (cache) {
      const cachedResponse = new Response(JSON.stringify(data), {
        headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${ttl}` },
      });
      try {
        await cache.put(cacheKey, cachedResponse);
      } catch {
        /* Provider data remains usable without the optional edge cache. */
      }
    }
    return data;
  } catch {
    return null;
  }
}

/** Builds a same-origin cache key while keeping provider requests server-side. */
function cacheUrl(cacheOrigin: string, providerUrl: URL): string {
  const key = new URL('/__location_cache', cacheOrigin);
  key.searchParams.set('provider', providerUrl.toString());
  return key.toString();
}

/** Serializes uncached Nominatim calls to respect its public service rate limit per isolate. */
async function fetchNominatimJson(url: URL, cacheOrigin: string): Promise<unknown | null> {
  const task = nominatimQueue.then(async () => {
    const cache = getEdgeCache();
    const key = cacheUrl(cacheOrigin, url);
    try {
      const cached = cache ? await cache.match(key) : undefined;
      if (cached) return (await cached.json()) as unknown;
    } catch {
      /* Continue to the provider when cache storage is unavailable. */
    }
    const waitMs = Math.max(0, NOMINATIM_MIN_INTERVAL_MS - (Date.now() - lastNominatimRequestAt));
    if (waitMs) await new Promise(resolve => setTimeout(resolve, waitMs));
    lastNominatimRequestAt = Date.now();
    return fetchProviderJson(url, ADDRESS_TTL_SECONDS, cacheOrigin, {
      'User-Agent': 'UrbanAirQualityAssistant/1.0 (location lookup)',
    });
  });
  nominatimQueue = task.then(
    () => undefined,
    () => undefined
  );
  return task;
}

/** Loads the current state and union-territory list from an LGD-derived directory. */
export async function getStates(cacheOrigin: string): Promise<LocationDirectory | null> {
  const data = await fetchProviderJson(
    new URL(`${DIRECTORY_URL}/states`),
    SEARCH_TTL_SECONDS,
    cacheOrigin
  );
  const parsed = directoryResponseSchema.safeParse(data);
  if (!parsed.success) return null;
  const states = parsed.data.data
    .flatMap(row => {
      const code = codeFrom(row);
      const name = nameFrom(row);
      return code && name ? [{ id: `lgd-state-${code}`, code, name }] : [];
    })
    .sort((left, right) => left.name.localeCompare(right.name));
  return states.length >= MIN_INDIA_ADMIN1_COUNT
    ? { data: states, sourceDate: parsed.data.meta?.source_date ?? null }
    : null;
}

/** Loads districts for a selected LGD state code. */
export async function getDistricts(
  stateCode: number,
  cacheOrigin: string
): Promise<LocationDirectory | null> {
  const url = new URL(`${DIRECTORY_URL}/districts`);
  url.searchParams.set('state', String(stateCode));
  const raw = await fetchProviderJson(url, SEARCH_TTL_SECONDS, cacheOrigin);
  const parsed = directoryResponseSchema.safeParse(raw);
  if (!parsed.success) return null;
  const districts = parsed.data.data
    .flatMap(row => {
      const code = codeFrom(row);
      const name = nameFrom(row);
      return code && name ? [{ id: `lgd-district-${stateCode}-${code}`, code, name }] : [];
    })
    .sort((left, right) => left.name.localeCompare(right.name));
  return districts.length
    ? { data: districts, sourceDate: parsed.data.meta?.source_date ?? null }
    : null;
}

/** Searches Open-Meteo's GeoNames index for cities inside the selected India district. */
export async function searchCities(
  query: string,
  stateName: string,
  districtName: string,
  cacheOrigin: string
): Promise<CityOption[] | null> {
  const url = new URL(GEOCODING_URL);
  url.search = new URLSearchParams({
    name: `${query}, ${stateName}`,
    count: '50',
    language: 'en',
    format: 'json',
    countryCode: 'IN',
  }).toString();
  const parsed = geocodeSchema.safeParse(
    await fetchProviderJson(url, SEARCH_TTL_SECONDS, cacheOrigin)
  );
  if (!parsed.success) return null;
  return (parsed.data.results ?? [])
    .filter(
      result =>
        result.country_code === 'IN' &&
        result.admin1 &&
        normalizeName(result.admin1) === normalizeName(stateName) &&
        result.admin2 &&
        normalizeName(result.admin2) === normalizeName(districtName) &&
        result.feature_code &&
        POPULATED_PLACE_CODES.has(result.feature_code)
    )
    .map(result => ({
      id: `geonames-${result.id}`,
      name: result.name,
      latitude: result.latitude,
      longitude: result.longitude,
      state: result.admin1 ?? stateName,
      district: result.admin2 ?? districtName,
      postcode: result.postcodes?.[0] ?? null,
    }));
}

/** Reverse-geocodes consented coordinates with Nominatim and maps available address levels. */
export async function reverseGeocode(
  input: unknown,
  cacheOrigin: string
): Promise<ReverseLocation | null> {
  const coordinates = reverseSchema.safeParse(input);
  if (!coordinates.success) return null;
  const url = new URL(REVERSE_URL);
  url.search = new URLSearchParams({
    lat: String(coordinates.data.lat),
    lon: String(coordinates.data.lon),
    format: 'jsonv2',
    addressdetails: '1',
    zoom: '18',
  }).toString();
  const result = reverseResponseSchema.safeParse(await fetchNominatimJson(url, cacheOrigin));
  if (!result.success) return null;
  const address = result.data.address;
  return {
    id: `osm-${result.data.osm_type}-${result.data.osm_id}`,
    latitude: coordinates.data.lat,
    longitude: coordinates.data.lon,
    address: result.data.display_name,
    state: address.state ?? '',
    district: address.state_district ?? address.district ?? address.county ?? '',
    city: address.city ?? address.town ?? address.village ?? address.municipality ?? '',
    locality: address.suburb ?? address.neighbourhood ?? '',
    postcode: address.postcode ?? '',
    countryCode: address.country_code?.toLowerCase() ?? '',
  };
}

/** Confirms reverse-geocoded coordinates agree with the selected state and district names. */
export async function validateLocation(
  input: unknown,
  cacheOrigin: string
): Promise<{ location: ReverseLocation; verified: boolean } | null> {
  const schema = reverseSchema.extend({
    state: z.string().trim().min(1).max(100),
    district: z.string().trim().max(100).optional(),
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success) return null;
  const location = await reverseGeocode(parsed.data, cacheOrigin);
  if (!location || !location.state) return null;
  const stateMatches = normalizeName(location.state) === normalizeName(parsed.data.state);
  if (location.countryCode !== 'in') return { location, verified: false };
  const boundaryUrl = new URL(INDIA_BOUNDARY_URL);
  boundaryUrl.search = new URLSearchParams({
    geometry: `${parsed.data.lon},${parsed.data.lat}`,
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: 'district,state,country',
    returnGeometry: 'false',
    f: 'json',
  }).toString();
  const boundary = boundaryResponseSchema.safeParse(
    await fetchProviderJson(boundaryUrl, ADDRESS_TTL_SECONDS, cacheOrigin)
  );
  if (!boundary.success) return null;
  const feature = boundary.data.features[0]?.attributes;
  const boundaryDistrictMatches = Boolean(
    feature &&
    normalizeName(feature.district) === normalizeName(parsed.data.district ?? location.district)
  );
  const boundaryStateMatches = Boolean(
    feature && normalizeName(feature.state) === normalizeName(parsed.data.state)
  );
  const indiaBoundary =
    feature?.country === 'IND' || feature?.country === 'IN' || feature?.country === 'India';
  return {
    location,
    verified: stateMatches && boundaryStateMatches && boundaryDistrictMatches && indiaBoundary,
  };
}
