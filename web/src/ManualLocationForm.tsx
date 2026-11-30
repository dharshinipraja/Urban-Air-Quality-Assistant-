import type { FormEvent } from 'react';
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
  stateSearch: string;
  districtSearch: string;
  query: string;
  busy: boolean;
  error: string;
  onStateSearchChange(value: string): void;
  onDistrictSearchChange(value: string): void;
  onQueryChange(value: string): void;
  onStateChange(code: string): void;
  onDistrictChange(code: string): void;
  onCityChange(id: string): void;
  onSearch(event: FormEvent): void;
  onConfirm(): void;
}

/** Presents the state, district, and city selectors for manual location entry. */
export function ManualLocationForm({
  language,
  state,
  district,
  city,
  states,
  districts,
  cities,
  stateSearch,
  districtSearch,
  query,
  busy,
  error,
  onStateSearchChange,
  onDistrictSearchChange,
  onQueryChange,
  onStateChange,
  onDistrictChange,
  onCityChange,
  onSearch,
  onConfirm,
}: ManualLocationFormProps): JSX.Element {
  const text = TEXT[language];
  const filteredStates = states.filter(item =>
    item.name.toLowerCase().includes(stateSearch.toLowerCase())
  );
  const filteredDistricts = districts.filter(item =>
    item.name.toLowerCase().includes(districtSearch.toLowerCase())
  );

  return (
    <div className="location-manual">
      <label>
        {text.country}
        <input value={text.india} readOnly />
      </label>
      <label>
        {text.state}
        <input
          value={stateSearch}
          onChange={event => onStateSearchChange(event.target.value)}
          placeholder={text.stateSearch}
        />
        <select
          value={state ? String(state.code) : ''}
          onChange={event => onStateChange(event.target.value)}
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
          onChange={event => onDistrictSearchChange(event.target.value)}
          placeholder={text.districtSearch}
          disabled={!state}
        />
        <select
          value={district ? String(district.code) : ''}
          onChange={event => onDistrictChange(event.target.value)}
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
      <form onSubmit={onSearch}>
        <label>
          {text.city}
          <input
            value={query}
            onChange={event => onQueryChange(event.target.value)}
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
          onChange={event => onCityChange(event.target.value)}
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
      <button className="button" type="button" onClick={onConfirm} disabled={busy}>
        {busy ? text.loading : text.confirm}
      </button>
    </div>
  );
}
