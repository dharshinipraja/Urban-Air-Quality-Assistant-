import type { Language } from './i18n';
import type { SavedPlace } from './locationTypes';

/** A normalized address returned by the reverse-geocoding provider. */
export interface ReverseResult {
  id: string;
  latitude: number;
  longitude: number;
  address: string;
  state: string;
  district: string;
  city: string;
  locality: string;
  postcode: string;
}

/** Inputs required to render and operate the location selection dialog. */
export interface LocationDialogProps {
  language: Language;
  onClose: () => void;
  onConfirm: (place: SavedPlace) => void;
  deviceLocationEnabled: boolean;
  onDeviceLocationChange: (enabled: boolean) => void;
}

export interface DeviceCoordinates {
  lat: number;
  lon: number;
  accuracy: number;
  timestamp: number;
}
