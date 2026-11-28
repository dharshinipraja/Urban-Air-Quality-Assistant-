import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { buildAdvice, type Advice, type Profile } from '../../shared/src/index';
import { AqiCard } from './AqiCard';
import { Header } from './Header';
import { LocationDialog } from './LocationDialog';
import { ProfileForm } from './ProfileForm';
import { RecommendationGroups } from './RecommendationGrid';
import { clearLocation, loadLocation, saveLocation } from './locationStorage';
import type { SavedPlace } from './locationTypes';
import type { AirMeasurement } from './locationTypes';
import { clearProfile, loadProfile, saveProfile } from './profileStorage';
import { loadTheme, saveTheme, type Theme } from './themeStorage';
import type { ForecastPoint } from './ForecastChart';
import { COPY, type Language } from './i18n';
import './styles/global.css';

const ForecastChart = lazy(() => import('./ForecastChart'));
const ChatPanel = lazy(() => import('./ChatPanel'));
const STARTER: SavedPlace = { id: 'default-delhi-city-centre', lat: 28.6139, lon: 77.209, name: 'New Delhi', state: 'Delhi', district: 'New Delhi', city: 'New Delhi', locality: '', postcode: '', method: 'default' };
const CACHE_KEY = 'urban-air-last-live-v1';
const LOCATION_LABEL_MAX_LENGTH = 80;
type CachedReading = { advice: Advice; forecast: ForecastPoint[]; measurement?: AirMeasurement; observedAt: string; source: string; savedAt: number; lat: number; lon: number };

/** Reads only a structurally valid, same-device last live response. */
function readCachedReading(): CachedReading | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    if (typeof value !== 'object' || value === null) return null;
    const record = value as Partial<CachedReading>;
    if (!record.advice || !Array.isArray(record.forecast) || typeof record.observedAt !== 'string' || typeof record.source !== 'string' || typeof record.savedAt !== 'number' || typeof record.lat !== 'number' || typeof record.lon !== 'number') return null;
    return record as CachedReading;
  } catch { return null; }
}

/** Removes locally cached measurements, which can contain precise coordinates. */
function clearCachedReading(): void { try { localStorage.removeItem(CACHE_KEY); } catch { /* The visible data is still reset in memory. */ } }

/** Dashboard orchestration for confirmed location, live data, offline fallback and local preferences. */
export default function App(): JSX.Element {
  const [cached] = useState<CachedReading | null>(() => readCachedReading());
  const [profile, setProfile] = useState<Profile>(() => loadProfile());
  const [place, setPlace] = useState<SavedPlace>(() => loadLocation() ?? STARTER);
  const [locationDialogOpen, setLocationDialogOpen] = useState(false);
  const [advice, setAdvice] = useState<Advice>(() => cached && cached.lat === place.lat && cached.lon === place.lon ? buildAdvice(place.name, cached.advice.aqi, cached.advice.pm25, loadProfile()) : buildAdvice(place.name, 100, 35, loadProfile()));
  const [measurement, setMeasurement] = useState<AirMeasurement | undefined>(() => cached?.lat === place.lat && cached.lon === place.lon ? cached.measurement : undefined);
  const [status, setStatus] = useState<'none' | 'live' | 'offline' | 'estimate' | 'location' | 'cleared'>('none');
  const [forecast, setForecast] = useState<ForecastPoint[]>(() => cached && cached.lat === place.lat && cached.lon === place.lon ? cached.forecast : []);
  const [measurementSource, setMeasurementSource] = useState(() => cached && cached.lat === place.lat && cached.lon === place.lon ? `${cached.observedAt} · ${cached.source}` : 'offline');
  const [loading, setLoading] = useState(false);
  const [theme, setTheme] = useState<Theme>(() => loadTheme() ?? 'light');
  const [language, setLanguage] = useState<Language>('en');
  const copy = COPY[language];
  const sensitive = useMemo(() => Boolean(profile.hasChildren || profile.hasElderly || profile.hasRespiratoryCondition || profile.pregnancy), [profile]);
  useEffect(() => { document.documentElement.dataset.theme = theme; saveTheme(theme); }, [theme]);
  useEffect(() => { document.documentElement.lang = language; document.title = language === 'en' ? 'Urban Air | Winter smog support' : language === 'hi' ? 'अर्बन एयर | वायु गुणवत्ता सहायता' : 'அர்பன் ஏர் | காற்றுத் தர உதவி'; }, [language]);
  const updateProfile = (key: keyof Profile, value: Profile[keyof Profile]): void => setProfile((current) => ({ ...current, [key]: value }));
  const refresh = async (): Promise<void> => {
    setLoading(true); saveProfile(profile);
    const params = new URLSearchParams({ lat: String(place.lat), lon: String(place.lon), location: place.name.slice(0, LOCATION_LABEL_MAX_LENGTH), ...Object.fromEntries(Object.entries(profile).map(([key, value]) => [key, String(value)])) });
    try {
      const response = await fetch(`/api/advice?${params}`, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error('Air quality service unavailable');
      const result = await response.json() as { advice: Advice; measurement: AirMeasurement; forecast: ForecastPoint[] };
      const source = `${result.measurement.observedAt} · ${result.measurement.source}`;
      setAdvice(result.advice); setMeasurement(result.measurement); setForecast(result.forecast); setMeasurementSource(source); setStatus('live');
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ advice: result.advice, forecast: result.forecast, measurement: result.measurement, observedAt: result.measurement.observedAt, source, savedAt: Date.now(), lat: place.lat, lon: place.lon } satisfies CachedReading)); } catch { /* Keep the live response if browser storage is unavailable. */ }
    } catch {
      const lastReading = readCachedReading();
      if (lastReading && lastReading.lat === place.lat && lastReading.lon === place.lon) { setAdvice(buildAdvice(place.name, lastReading.advice.aqi, lastReading.advice.pm25, profile)); setMeasurement(lastReading.measurement); setForecast(lastReading.forecast); setMeasurementSource(`${lastReading.observedAt} · ${lastReading.source}`); setStatus('offline'); }
      else { setForecast([]); setMeasurement(undefined); setMeasurementSource('offline'); setAdvice(buildAdvice(place.name, 100, 35, profile)); setStatus('estimate'); }
    } finally { setLoading(false); }
  };
  useEffect(() => { void refresh(); }, [place]);
  useEffect(() => { const offline = (): void => setStatus('offline'); window.addEventListener('offline', offline); return () => window.removeEventListener('offline', offline); }, []);
  const onLocationConfirmed = (selected: SavedPlace): void => { saveLocation(selected); setPlace(selected); setAdvice(buildAdvice(selected.name, 100, 35, profile)); setMeasurement(undefined); setForecast([]); setMeasurementSource('offline'); setLocationDialogOpen(false); setStatus('location'); };
  const clear = (): void => { clearProfile(); clearLocation(); clearCachedReading(); setProfile({}); setPlace(STARTER); setAdvice(buildAdvice(STARTER.name, 100, 35)); setMeasurement(undefined); setForecast([]); setMeasurementSource('offline'); setStatus('cleared'); };
  const statusMessage = { none: '', live: copy.updatedLive, offline: copy.unavailable, estimate: copy.noCachedData, location: copy.locationUpdated, cleared: copy.cleared }[status];
  const accuracyLabel = place.accuracyM === undefined ? '' : `${copy.accuracy}: ±${Math.round(place.accuracyM)} m (${place.accuracyM <= 50 ? copy.high : place.accuracyM <= 200 ? copy.moderate : copy.low}). ${copy.accuracyNote}`;
  return <><a className="skip-link" href="#main-content">{copy.skip}</a><Header location={place.name} onLocate={() => setLocationDialogOpen(true)} theme={theme} onTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')} language={language} onLanguage={setLanguage} /><main id="main-content" className="page" tabIndex={-1}><section className="hero"><p className="muted">{copy.support}</p><h1>{copy.title}</h1><p>{copy.intro}</p></section><div className="dashboard"><ProfileForm profile={profile} onChange={updateProfile} onClear={clear} labels={copy} /><div className="dashboard-results"><AqiCard advice={advice} measurement={measurement} updated={copy.updated} source={measurementSource} onRefresh={() => void refresh()} loading={loading} labels={copy} language={language} /><p className="offline" role="status">{statusMessage}</p>{accuracyLabel && <p className="notice">{accuracyLabel}</p>}{sensitive && <p className="notice">{copy.medicalNote}</p>}<Suspense fallback={<div className="skeleton" aria-label={copy.forecast} />}><ForecastChart points={forecast} labels={copy} /></Suspense><RecommendationGroups advice={advice} titles={[copy.routine, copy.indoor, copy.sustainable]} labels={copy} language={language} /></div></div><p className="disclaimer">{copy.disclaimer}</p></main>{locationDialogOpen && <LocationDialog language={language} onClose={() => setLocationDialogOpen(false)} onConfirm={onLocationConfirmed} />}<Suspense fallback={null}><ChatPanel language={language} /></Suspense></>;
}
