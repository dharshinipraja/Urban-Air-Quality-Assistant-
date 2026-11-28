/** Current measured/modelled pollutant concentrations from one provider timestamp. */
export interface AirQuality { aqi: number; pm25: number; pm10: number | null; no2: number | null; so2: number | null; o3: number | null; co: number | null; observedAt: string; source: 'Open-Meteo / CAMS model'; }
/** A predicted hourly PM2.5 value; it must not be presented as an observation. */
export interface ForecastPoint { time: string; pm25: number; aqi: number; }
/** Provider response with both current conditions and the next 24 hour forecast. */
export interface AirQualityResult { current: AirQuality; forecast: ForecastPoint[]; }
const TIMEOUT_MS = 5000;
const RETRY_DELAY_MS = 250;
const MAX_ATTEMPTS = 2;
const AQI_POINTS = [[0, 12, 0, 50], [12.1, 35.4, 51, 100], [35.5, 55.4, 101, 150], [55.5, 150.4, 151, 200], [150.5, 250.4, 201, 300], [250.5, 500.4, 301, 500]];

/** Converts PM2.5 µg/m³ to the documented US EPA AQI breakpoints. */
export function pm25ToAqi(value: number): number { const point = AQI_POINTS.find((entry) => value <= entry[1]) ?? AQI_POINTS[AQI_POINTS.length - 1]; return Math.min(500, Math.round(((point[3] - point[2]) / (point[1] - point[0])) * (Math.min(value, 500.4) - point[0]) + point[2])); }

/** Fetches JSON with a bounded retry for transient provider failures. */
async function fetchJson(url: URL): Promise<unknown | null> { for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) { try { const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) }); if (response.ok) return await response.json(); } catch { /* Retry once after a short delay. */ } if (attempt + 1 < MAX_ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS)); } return null; }

/** Narrows an unknown provider field to a finite number or unavailable value. */
function numberOrNull(value: unknown): number | null { return typeof value === 'number' && Number.isFinite(value) ? value : null; }

/** Fetches Open-Meteo current pollutants and a 24-hour PM2.5 forecast. */
export async function fetchAirQuality(lat: number, lon: number): Promise<AirQualityResult | null> {
  const url = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  url.search = new URLSearchParams({ latitude: String(lat), longitude: String(lon), current: 'pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide', hourly: 'pm2_5', forecast_days: '2', timezone: 'auto' }).toString();
  const data = await fetchJson(url) as { current?: Record<string, unknown>; hourly?: { time?: unknown; pm2_5?: unknown } } | null;
  const current = data?.current; const pm25 = numberOrNull(current?.pm2_5);
  if (!current || pm25 === null || typeof current.time !== 'string') return null;
  const currentTime = current.time;
  const times = Array.isArray(data?.hourly?.time) ? data.hourly.time : []; const values = Array.isArray(data?.hourly?.pm2_5) ? data.hourly.pm2_5 : [];
  const forecast = times.flatMap((time, index) => typeof time === 'string' && time >= currentTime && numberOrNull(values[index]) !== null ? [{ time, pm25: numberOrNull(values[index]) as number, aqi: pm25ToAqi(numberOrNull(values[index]) as number) }] : []).slice(0, 24);
  return { current: { aqi: pm25ToAqi(pm25), pm25, pm10: numberOrNull(current.pm10), no2: numberOrNull(current.nitrogen_dioxide), so2: numberOrNull(current.sulphur_dioxide), o3: numberOrNull(current.ozone), co: numberOrNull(current.carbon_monoxide), observedAt: currentTime, source: 'Open-Meteo / CAMS model' }, forecast };
}
