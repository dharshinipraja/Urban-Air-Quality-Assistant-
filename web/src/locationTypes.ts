/** A user-confirmed location used by the air-quality request and local storage. */
export interface SavedPlace {
  id: string;
  name: string;
  address?: string;
  lat: number;
  lon: number;
  stateId?: number;
  state: string;
  districtId?: number;
  district: string;
  city: string;
  locality: string;
  postcode: string;
  accuracyM?: number;
  capturedAt?: number;
  method: 'manual' | 'device' | 'default';
}

/** A stable state or district option from the LGD directory. */
export interface AdministrativeOption {
  id: string;
  name: string;
  code: number;
}

/** A city/locality suggestion returned by Open-Meteo's GeoNames index. */
export interface CitySuggestion {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  state: string;
  district: string;
  postcode: string | null;
}

/** Current modelled pollutant concentrations returned by Open-Meteo. */
export interface AirMeasurement {
  aqi: number;
  pm25: number;
  pm10: number | null;
  no2: number | null;
  so2: number | null;
  o3: number | null;
  co: number | null;
  observedAt: string;
  source: string;
}
