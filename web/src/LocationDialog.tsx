import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CitySuggestion, AdministrativeOption } from './locationTypes';
import type { LocationDialogProps, ReverseResult } from './locationDialogTypes';
import { TEXT } from './locationDialogText';
import { accuracyBand, locationLabel, requestCoordinates } from './locationDialogUtils';

/** Accessible consent, GPS preview, and India-wide cascaded manual location dialog. */
export function LocationDialog({
  language,
  onClose,
  onConfirm,
  deviceLocationEnabled,
  onDeviceLocationChange,
}: LocationDialogProps): JSX.Element {
  const text = TEXT[language];
  const [mode, setMode] = useState<'choose' | 'manual' | 'gps' | 'preview'>('choose');
  const [states, setStates] = useState<AdministrativeOption[]>([]);
  const [districts, setDistricts] = useState<AdministrativeOption[]>([]);
  const [state, setState] = useState<AdministrativeOption | null>(null);
  const [district, setDistrict] = useState<AdministrativeOption | null>(null);
  const [stateSearch, setStateSearch] = useState('');
  const [districtSearch, setDistrictSearch] = useState('');
  const [query, setQuery] = useState('');
  const [cities, setCities] = useState<CitySuggestion[]>([]);
  const [city, setCity] = useState<CitySuggestion | null>(null);
  const [detected, setDetected] = useState<ReverseResult | null>(null);
  const [coordinates, setCoordinates] = useState<{
    lat: number;
    lon: number;
    accuracy: number;
    timestamp: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const loadStates = useCallback(async (): Promise<void> => {
    try {
      const response = await fetch('/api/locations/states');
      const result = (await response.json()) as { data?: AdministrativeOption[] };
      if (!response.ok || !result.data) throw new Error();
      setStates(result.data);
    } catch {
      setError(text.noStates);
    }
  }, [text.noStates]);
  const filteredStates = useMemo(
    () => states.filter(item => item.name.toLowerCase().includes(stateSearch.toLowerCase())),
    [states, stateSearch]
  );
  const filteredDistricts = useMemo(
    () => districts.filter(item => item.name.toLowerCase().includes(districtSearch.toLowerCase())),
    [districts, districtSearch]
  );

  useEffect(() => {
    void loadStates();
  }, [loadStates]);
  useEffect(() => {
    const previouslyFocusedElement = document.activeElement;
    const dialog = dialogRef.current;
    const first = dialog?.querySelector<HTMLElement>('button, input, select');
    first?.focus();
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') onCloseRef.current();
    }
    function onTab(event: KeyboardEvent): void {
      if (event.key !== 'Tab' || !dialog) return;
      const elements = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled])'
        )
      );
      const firstElement = elements[0];
      const lastElement = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement?.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement?.focus();
      }
    }
    function handleKeyDown(event: KeyboardEvent): void {
      onKeyDown(event);
      onTab(event);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocusedElement instanceof HTMLElement && previouslyFocusedElement.isConnected)
        previouslyFocusedElement.focus();
    };
  }, []);

  async function chooseState(code: string): Promise<void> {
    const selected = states.find(item => String(item.code) === code) ?? null;
    setState(selected);
    setDistrict(null);
    setCity(null);
    setCities([]);
    setDistricts([]);
    setError('');
    if (!selected) return;
    try {
      const response = await fetch(`/api/locations/districts?state_id=${selected.code}`);
      const result = (await response.json()) as { data?: AdministrativeOption[] };
      if (!response.ok || !result.data) throw new Error();
      setDistricts(result.data);
    } catch {
      setError(text.noDistricts);
    }
  }

  async function searchCities(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (!state || !district || query.trim().length < 2) {
      setError(text.placeRequired);
      return;
    }
    setBusy(true);
    setError('');
    setCities([]);
    setCity(null);
    try {
      const params = new URLSearchParams({
        q: query.trim(),
        state_id: String(state.code),
        district_id: String(district.code),
      });
      const response = await fetch(`/api/locations/cities?${params}`);
      const result = (await response.json()) as { data?: CitySuggestion[]; error?: string };
      if (response.status === 503) {
        setError(text.validation);
        return;
      }
      if (!response.ok || !result.data) throw new Error(result.error);
      setCities(result.data);
      if (!result.data.length) setError(text.noCities);
    } catch {
      setError(text.validation);
    } finally {
      setBusy(false);
    }
  }

  async function locate(): Promise<void> {
    if (!deviceLocationEnabled) return;
    setMode('gps');
    setBusy(true);
    setError('');
    setDetected(null);
    setCoordinates(null);
    try {
      const position = await requestCoordinates();
      const coords = {
        lat: position.coords.latitude,
        lon: position.coords.longitude,
        accuracy: position.coords.accuracy,
        timestamp: position.timestamp,
      };
      if (
        ![coords.lat, coords.lon, coords.accuracy, coords.timestamp].every(Number.isFinite) ||
        coords.lat < -90 ||
        coords.lat > 90 ||
        coords.lon < -180 ||
        coords.lon > 180 ||
        coords.accuracy < 0
      )
        throw new Error('invalid-coordinates');
      setCoordinates(coords);
      const response = await fetch('/api/location/reverse-geocode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: coords.lat, lon: coords.lon }),
      });
      const result = (await response.json()) as { location?: ReverseResult };
      if (response.status === 503) throw new Error(text.validation);
      if (!response.ok || !result.location) throw new Error(text.notFound);
      setDetected(result.location);
      setMode('preview');
    } catch (cause) {
      if (
        cause instanceof Error &&
        (cause.message === text.notFound || cause.message === text.validation)
      )
        setError(cause.message);
      else if (cause instanceof Error && cause.message === 'invalid-coordinates')
        setError(text.unavailable);
      else if (typeof cause === 'object' && cause !== null && 'code' in cause) {
        const code = (cause as GeolocationPositionError).code;
        setError(code === 1 ? text.denied : code === 3 ? text.timeout : text.unavailable);
      } else
        setError(
          cause instanceof Error && cause.message === 'unsupported'
            ? text.unavailable
            : text.notFound
        );
      setMode('gps');
    } finally {
      setBusy(false);
    }
  }

  async function confirmGps(): Promise<void> {
    if (!detected || !coordinates) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/location/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat: detected.latitude,
          lon: detected.longitude,
          state: detected.state,
          district: detected.district,
        }),
      });
      const result = (await response.json()) as { verified?: boolean; location?: ReverseResult };
      if (response.status === 503) {
        setError(text.validation);
        return;
      }
      if (!response.ok || !result.verified || !result.location) {
        setError(text.invalid);
        return;
      }
      onConfirm({
        id: detected.id,
        name: locationLabel(
          detected.city,
          detected.locality,
          detected.district,
          detected.state,
          detected.address
        ),
        address: detected.address,
        lat: coordinates.lat,
        lon: coordinates.lon,
        state: detected.state,
        district: detected.district,
        city: detected.city,
        locality: detected.locality,
        postcode: detected.postcode,
        accuracyM: coordinates.accuracy,
        capturedAt: coordinates.timestamp,
        method: 'device',
      });
    } catch {
      setError(text.validation);
    } finally {
      setBusy(false);
    }
  }

  async function confirmManual(): Promise<void> {
    if (!state || !district || !city) {
      setError(text.placeRequired);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/location/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat: city.latitude,
          lon: city.longitude,
          state: state.name,
          district: district.name,
        }),
      });
      const result = (await response.json()) as { verified?: boolean; location?: ReverseResult };
      if (response.status === 503) {
        setError(text.validation);
        return;
      }
      if (!response.ok || !result.verified) {
        setError(text.invalid);
        return;
      }
      onConfirm({
        id: city.id,
        name: locationLabel(city.name, '', district.name, state.name, city.name),
        lat: city.latitude,
        lon: city.longitude,
        state: state.name,
        stateId: state.code,
        district: district.name,
        districtId: district.code,
        city: city.name,
        locality: '',
        postcode: city.postcode ?? result.location?.postcode ?? '',
        address: result.location?.address,
        method: 'manual',
      });
    } catch {
      setError(text.validation);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="location-backdrop" role="presentation">
      <section
        ref={dialogRef}
        className="location-dialog card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-title"
      >
        <button
          className="location-close secondary"
          type="button"
          onClick={onClose}
          aria-label={text.close}
        >
          ×
        </button>
        <h2 id="location-title">{text.title}</h2>
        <p>{text.explain}</p>
        {mode === 'choose' && (
          <div className="location-actions">
            <label className="device-location-toggle">
              <input
                type="checkbox"
                checked={deviceLocationEnabled}
                onChange={event => onDeviceLocationChange(event.target.checked)}
              />{' '}
              {text.automatic}
            </label>
            <button
              className="button"
              type="button"
              onClick={() => setMode('gps')}
              disabled={!deviceLocationEnabled}
            >
              {text.automatic}
            </button>
            <button className="secondary" type="button" onClick={() => setMode('manual')}>
              {text.manual}
            </button>
            <p>{text.permission}</p>
            {error && <p role="alert">{error}</p>}
          </div>
        )}
        {mode === 'gps' && (
          <div>
            <p>{text.permission}</p>
            <button className="button" type="button" onClick={() => void locate()} disabled={busy}>
              {busy ? text.loading : text.allow}
            </button>
            {coordinates && (
              <p>
                {coordinates.lat.toFixed(5)}, {coordinates.lon.toFixed(5)}
              </p>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="secondary" type="button" onClick={() => setMode('manual')}>
              {text.manualAction}
            </button>
          </div>
        )}
        {mode === 'preview' && detected && coordinates && (
          <div>
            <h3>{text.detected}</h3>
            <p>{detected.address}</p>
            <p>
              {text.accuracy}: {Math.round(coordinates.accuracy)} m (
              {accuracyBand(coordinates.accuracy, language)}). {text.accuracyNote}
            </p>
            <p>
              {coordinates.lat.toFixed(5)}, {coordinates.lon.toFixed(5)}
            </p>
            {error && <p role="alert">{error}</p>}
            <button
              className="button"
              type="button"
              onClick={() => void confirmGps()}
              disabled={busy}
            >
              {busy ? text.loading : text.confirm}
            </button>
            <button
              className="secondary"
              type="button"
              onClick={() => void locate()}
              disabled={busy}
            >
              {text.retry}
            </button>
            <button className="secondary" type="button" onClick={() => setMode('manual')}>
              {text.manualAction}
            </button>
          </div>
        )}
        {mode === 'manual' && (
          <div className="location-manual">
            <label>
              {text.country}
              <input value={text.india} readOnly />
            </label>
            <label>
              {text.state}
              <input
                value={stateSearch}
                onChange={event => setStateSearch(event.target.value)}
                placeholder={text.stateSearch}
              />
              <select
                value={state ? String(state.code) : ''}
                onChange={event => void chooseState(event.target.value)}
              >
                <option value="">{text.choose}</option>
                {filteredStates.map(item => (
                  <option key={item.id} value={item.code}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {text.district}
              <input
                value={districtSearch}
                onChange={event => setDistrictSearch(event.target.value)}
                placeholder={text.districtSearch}
                disabled={!state}
              />
              <select
                value={district ? String(district.code) : ''}
                onChange={event => {
                  const selected =
                    districts.find(item => String(item.code) === event.target.value) ?? null;
                  setDistrict(selected);
                  setCity(null);
                  setCities([]);
                }}
                disabled={!state}
              >
                <option value="">{text.choose}</option>
                {filteredDistricts.map(item => (
                  <option key={item.id} value={item.code}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <form onSubmit={event => void searchCities(event)}>
              <label>
                {text.city}
                <input
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  placeholder={text.citySearch}
                  disabled={!district}
                  minLength={2}
                  maxLength={80}
                />
              </label>
              <button className="button" type="submit" disabled={!district || busy}>
                {busy ? text.searching : text.search}
              </button>
            </form>
            <label>
              {text.choose}
              <select
                value={city?.id ?? ''}
                onChange={event =>
                  setCity(cities.find(item => item.id === event.target.value) ?? null)
                }
                disabled={!cities.length}
              >
                <option value="">{text.choose}</option>
                {cities.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.name}, {item.district}, {item.state}
                  </option>
                ))}
              </select>
            </label>
            {error && <p role="alert">{error}</p>}
            <button
              className="button"
              type="button"
              onClick={() => void confirmManual()}
              disabled={busy}
            >
              {busy ? text.loading : text.confirm}
            </button>
          </div>
        )}
        <button className="secondary" type="button" onClick={onClose}>
          {text.close}
        </button>
      </section>
    </div>
  );
}
