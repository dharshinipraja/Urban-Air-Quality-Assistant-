import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { buildAdvice, type Advice, type Profile } from '../../shared/src/index';
import { AqiCard } from './AqiCard';
import { Header } from './Header';
import { LocationDialog } from './LocationDialog';
import { ProfileForm } from './ProfileForm';
import { RecommendationGroups } from './RecommendationGrid';
import {
  clearCachedReading,
  parseLiveReading,
  readCachedReading,
  saveCachedReading,
  type CachedReading,
} from './cachedReading';
import {
  clearLocation,
  loadDeviceLocationEnabled,
  loadLocation,
  saveDeviceLocationEnabled,
  saveLocation,
} from './locationStorage';
import type { SavedPlace } from './locationTypes';
import type { AirMeasurement } from './locationTypes';
import { clearProfile, loadProfile, saveProfile } from './profileStorage';
import { loadTheme, saveTheme, type Theme } from './themeStorage';
import type { ForecastPoint } from './ForecastChart';
import { COPY, type Language } from './i18n';
import './styles/global.css';

const ForecastChart = lazy(() => import('./ForecastChart'));
const ChatPanel = lazy(() => import('./ChatPanel'));
const STARTER: SavedPlace = {
  id: 'default-delhi-city-centre',
  lat: 28.6139,
  lon: 77.209,
  name: 'New Delhi',
  state: 'Delhi',
  district: 'New Delhi',
  city: 'New Delhi',
  locality: '',
  postcode: '',
  method: 'default',
};
const LOCATION_LABEL_MAX_LENGTH = 80;
const LIVE_REQUEST_TIMEOUT_MS = 12_000;

/** Dashboard orchestration for confirmed location, live data, offline fallback and local preferences. */
export default function App(): JSX.Element {
  const [cached] = useState<CachedReading | null>(() => readCachedReading());
  const [profile, setProfile] = useState<Profile>(() => loadProfile());
  const [place, setPlace] = useState<SavedPlace>(() => loadLocation() ?? STARTER);
  const [locationDialogOpen, setLocationDialogOpen] = useState(false);
  const [deviceLocationEnabled, setDeviceLocationEnabled] = useState<boolean>(() =>
    loadDeviceLocationEnabled()
  );
  const [advice, setAdvice] = useState<Advice>(() =>
    cached && cached.lat === place.lat && cached.lon === place.lon
      ? buildAdvice(place.name, cached.advice.aqi, cached.advice.pm25, loadProfile(), {
          forecast: cached.forecast,
        })
      : buildAdvice(place.name, 100, 35, loadProfile())
  );
  const [measurement, setMeasurement] = useState<AirMeasurement | undefined>(() =>
    cached?.lat === place.lat && cached.lon === place.lon ? cached.measurement : undefined
  );
  const [status, setStatus] = useState<
    'none' | 'live' | 'offline' | 'estimate' | 'location' | 'cleared'
  >('none');
  const [forecast, setForecast] = useState<ForecastPoint[]>(() =>
    cached && cached.lat === place.lat && cached.lon === place.lon ? cached.forecast : []
  );
  const [loading, setLoading] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);
  const [theme, setTheme] = useState<Theme>(() => loadTheme() ?? 'light');
  const [language, setLanguage] = useState<Language>('en');
  const copy = COPY[language];
  const sensitive = useMemo(
    () =>
      Boolean(
        profile.hasChildren ||
        profile.hasElderly ||
        profile.hasRespiratoryCondition ||
        profile.pregnancy
      ),
    [profile]
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = copy.pageTitle;
  }, [copy.pageTitle, language]);
  useEffect(() => {
    if (Object.keys(profile).length > 0) saveProfile(profile);
  }, [profile]);
  function updateProfile(key: keyof Profile, value: Profile[keyof Profile]): void {
    setProfile(current => ({ ...current, [key]: value }));
  }
  async function refresh(requestController?: AbortController): Promise<void> {
    activeRequest.current?.abort();
    const controller = requestController ?? new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    const params = new URLSearchParams({
      lat: String(place.lat),
      lon: String(place.lon),
      location: place.name.slice(0, LOCATION_LABEL_MAX_LENGTH),
      ...Object.fromEntries(Object.entries(profile).map(([key, value]) => [key, String(value)])),
    });
    try {
      const response = await fetch(`/api/advice?${params}`, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(LIVE_REQUEST_TIMEOUT_MS)]),
      });
      if (!response.ok) throw new Error('Air quality service unavailable');
      const result = parseLiveReading(await response.json());
      if (!result) throw new Error('Air quality service returned invalid data');
      const source = `${result.measurement.observedAt} · ${result.measurement.source}`;
      setAdvice(result.advice);
      setMeasurement(result.measurement);
      setForecast(result.forecast);
      setStatus('live');
      saveCachedReading({
        advice: result.advice,
        forecast: result.forecast,
        measurement: result.measurement,
        observedAt: result.measurement.observedAt,
        source,
        savedAt: Date.now(),
        lat: place.lat,
        lon: place.lon,
      });
    } catch {
      if (controller.signal.aborted) return;
      const lastReading = readCachedReading();
      if (lastReading && lastReading.lat === place.lat && lastReading.lon === place.lon) {
        setAdvice(
          buildAdvice(place.name, lastReading.advice.aqi, lastReading.advice.pm25, profile, {
            forecast: lastReading.forecast,
          })
        );
        setMeasurement(lastReading.measurement);
        setForecast(lastReading.forecast);
        setStatus('offline');
      } else {
        setForecast([]);
        setMeasurement(undefined);
        setAdvice(buildAdvice(place.name, 100, 35, profile));
        setStatus('estimate');
      }
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setLoading(false);
      }
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller);
    return () => controller.abort();
  }, [
    place.lat,
    place.lon,
    place.name,
    profile.commuteMode,
    profile.hasPurifier,
    profile.homeType,
    profile.cookingFuel,
    profile.hasChildren,
    profile.hasElderly,
    profile.hasRespiratoryCondition,
    profile.pregnancy,
  ]);
  useEffect(() => {
    function offline(): void {
      setStatus('offline');
    }
    window.addEventListener('offline', offline);
    return () => window.removeEventListener('offline', offline);
  }, []);
  function onLocationConfirmed(selected: SavedPlace): void {
    saveLocation(selected);
    setPlace(selected);
    setAdvice(buildAdvice(selected.name, 100, 35));
    setMeasurement(undefined);
    setForecast([]);
    setLocationDialogOpen(false);
    setStatus('location');
  }
  function clear(): void {
    clearProfile();
    clearLocation();
    clearCachedReading();
    setDeviceLocationEnabled(true);
    setProfile({});
    setPlace(STARTER);
    setAdvice(buildAdvice(STARTER.name, 100, 35));
    setMeasurement(undefined);
    setForecast([]);
    setStatus('cleared');
  }
  const statusMessage = {
    none: '',
    live: copy.updatedLive,
    offline: copy.unavailable,
    estimate: copy.noCachedData,
    location: copy.locationUpdated,
    cleared: copy.cleared,
  }[status];
  const announcement =
    status === 'cleared' && loading
      ? `${copy.cleared} ${copy.loading}`
      : loading
        ? copy.loading
        : statusMessage;
  const accuracyLabel =
    place.accuracyM === undefined
      ? ''
      : `${copy.accuracy}: ±${Math.round(place.accuracyM)} m (${place.accuracyM <= 50 ? copy.high : place.accuracyM <= 200 ? copy.moderate : copy.low}). ${copy.accuracyNote}`;
  return (
    <>
      <a className="skip-link" href="#main-content">
        {copy.skip}
      </a>
      <Header
        location={place.name}
        onLocate={() => setLocationDialogOpen(true)}
        theme={theme}
        onTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')}
        language={language}
        onLanguage={setLanguage}
      />
      <main id="main-content" className="page" tabIndex={-1}>
        <section className="hero">
          <p className="muted">{copy.support}</p>
          <h1>{copy.title}</h1>
          <p>{copy.intro}</p>
        </section>
        <div className="dashboard">
          <ProfileForm profile={profile} onChange={updateProfile} onClear={clear} labels={copy} />
          <div className="dashboard-results">
            <AqiCard
              advice={advice}
              measurement={measurement}
              onRefresh={() => void refresh()}
              loading={loading}
              labels={copy}
              language={language}
            />
            <p className="offline" role="status">
              {announcement}
            </p>
            {accuracyLabel && <p className="notice">{accuracyLabel}</p>}
            {sensitive && <p className="notice">{copy.medicalNote}</p>}
            <Suspense fallback={<div className="skeleton" role="img" aria-label={copy.forecast} />}>
              <ForecastChart points={forecast} labels={copy} />
            </Suspense>
            <RecommendationGroups
              advice={advice}
              titles={[copy.routine, copy.indoor, copy.sustainable]}
              labels={copy}
              language={language}
            />
          </div>
        </div>
        <p className="disclaimer">{copy.disclaimer}</p>
      </main>
      {locationDialogOpen && (
        <LocationDialog
          language={language}
          onClose={() => setLocationDialogOpen(false)}
          onConfirm={onLocationConfirmed}
          deviceLocationEnabled={deviceLocationEnabled}
          onDeviceLocationChange={enabled => {
            setDeviceLocationEnabled(enabled);
            saveDeviceLocationEnabled(enabled);
          }}
        />
      )}
      <Suspense fallback={null}>
        <ChatPanel language={language} />
      </Suspense>
    </>
  );
}
