import { useCallback, useEffect, useRef, useState } from 'react';
import type { CitySuggestion, AdministrativeOption } from './locationTypes';
import type { DeviceCoordinates, LocationDialogProps, ReverseResult } from './locationDialogTypes';
import { TEXT } from './locationDialogText';
import {
  accuracyBand,
  locationErrorMessage,
  locationLabel,
  resolveDeviceLocation,
} from './locationDialogUtils';
import { ManualLocationForm } from './ManualLocationForm';
import { ChooseLocationStep, GpsLocationStep, PreviewLocationStep } from './LocationDialogSteps';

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
  const [coordinates, setCoordinates] = useState<DeviceCoordinates | null>(null);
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
      const result = await resolveDeviceLocation();
      setCoordinates(result.coordinates);
      setDetected(result.location);
      setMode('preview');
    } catch (cause) {
      setError(locationErrorMessage(cause, language));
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

  let step: JSX.Element | null = null;
  switch (mode) {
    case 'choose':
      step = (
        <ChooseLocationStep
          text={text}
          deviceLocationEnabled={deviceLocationEnabled}
          error={error}
          onDeviceLocationChange={onDeviceLocationChange}
          onUseDeviceLocation={() => setMode('gps')}
          onManual={() => setMode('manual')}
        />
      );
      break;
    case 'gps':
      step = (
        <GpsLocationStep
          text={text}
          coordinates={coordinates}
          busy={busy}
          error={error}
          onLocate={() => void locate()}
          onManual={() => setMode('manual')}
        />
      );
      break;
    case 'preview':
      step =
        detected && coordinates ? (
          <PreviewLocationStep
            text={text}
            language={language}
            location={detected}
            coordinates={coordinates}
            accuracy={accuracyBand}
            busy={busy}
            error={error}
            onConfirm={() => void confirmGps()}
            onRetry={() => void locate()}
            onManual={() => setMode('manual')}
          />
        ) : null;
      break;
    case 'manual':
      step = (
        <ManualLocationForm
          language={language}
          state={state}
          district={district}
          city={city}
          states={states}
          districts={districts}
          cities={cities}
          stateSearch={stateSearch}
          districtSearch={districtSearch}
          query={query}
          busy={busy}
          error={error}
          onStateSearchChange={setStateSearch}
          onDistrictSearchChange={setDistrictSearch}
          onQueryChange={setQuery}
          onStateChange={code => void chooseState(code)}
          onDistrictChange={code => {
            setDistrict(districts.find(item => String(item.code) === code) ?? null);
            setCity(null);
            setCities([]);
          }}
          onCityChange={id => setCity(cities.find(item => item.id === id) ?? null)}
          onSearch={event => void searchCities(event)}
          onConfirm={() => void confirmManual()}
        />
      );
      break;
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
        {step}
        <button className="secondary" type="button" onClick={onClose}>
          {text.close}
        </button>
      </section>
    </div>
  );
}
