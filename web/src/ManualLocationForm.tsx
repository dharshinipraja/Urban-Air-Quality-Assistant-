import type { CitySuggestion, AdministrativeOption } from './locationTypes';
import type { Language } from './i18n';
import { TEXT } from './locationDialogText';

interface ManualLocationFormProps {
  language: Language;
  state: AdministrativeOption | null;
  district: AdministrativeOption | null;
  city: CitySuggestion | null;
  states: AdministrativeOption[];
  districts: AdministrativeOption[];
  cities: CitySuggestion[];
  busy: boolean;
  error: string;
  onStateChange(code: string): void;
  onDistrictChange(code: string): void;
  onCityChange(id: string): void;
  onConfirm(): void;
}

/** Presents location dropdowns without requiring users to type a place name. */
export function ManualLocationForm({
  language,
  state,
  district,
  city,
  states,
  districts,
  cities,
  busy,
  error,
  onStateChange,
  onDistrictChange,
  onCityChange,
  onConfirm,
}: ManualLocationFormProps): JSX.Element {
  const text = TEXT[language];

  return (
    <div className="location-manual">
      <div className="location-country">
        <span>{text.country}</span>
        <strong>{text.india}</strong>
      </div>
      <label>
        {text.state}
        <select
          value={state ? String(state.code) : ''}
          onChange={event => onStateChange(event.target.value)}
        >
          <option value="">{text.choose}</option>
          {states.map(item => (
            <option key={item.id} value={item.code}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {text.district}
        <select
          value={district ? String(district.code) : ''}
          onChange={event => onDistrictChange(event.target.value)}
          disabled={!state}
        >
          <option value="">{text.choose}</option>
          {districts.map(item => (
            <option key={item.id} value={item.code}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {text.city}
        <select
          value={city?.id ?? ''}
          onChange={event => onCityChange(event.target.value)}
          disabled={!district || busy || !cities.length}
        >
          <option value="">{busy ? text.searching : text.choose}</option>
          {cities.map(item => (
            <option key={item.id} value={item.id}>
              {item.name}, {item.district}, {item.state}
            </option>
          ))}
        </select>
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="button" type="button" onClick={onConfirm} disabled={busy}>
        {busy ? text.loading : text.confirm}
      </button>
    </div>
  );
}
