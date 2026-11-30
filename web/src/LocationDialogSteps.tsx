import type { Language } from './i18n';
import type { DeviceCoordinates } from './locationDialogTypes';
import type { ReverseResult } from './locationDialogTypes';
import { TEXT } from './locationDialogText';

type DialogText = (typeof TEXT)[Language];

export function ChooseLocationStep({
  text,
  deviceLocationEnabled,
  error,
  onDeviceLocationChange,
  onUseDeviceLocation,
  onManual,
}: {
  text: DialogText;
  deviceLocationEnabled: boolean;
  error: string;
  onDeviceLocationChange(enabled: boolean): void;
  onUseDeviceLocation(): void;
  onManual(): void;
}): JSX.Element {
  return (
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
        onClick={onUseDeviceLocation}
        disabled={!deviceLocationEnabled}
      >
        {text.automatic}
      </button>
      <button className="secondary" type="button" onClick={onManual}>
        {text.manual}
      </button>
      <p>{text.permission}</p>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function GpsLocationStep({
  text,
  coordinates,
  busy,
  error,
  onLocate,
  onManual,
}: {
  text: DialogText;
  coordinates: DeviceCoordinates | null;
  busy: boolean;
  error: string;
  onLocate(): void;
  onManual(): void;
}): JSX.Element {
  return (
    <div>
      <p>{text.permission}</p>
      <button className="button" type="button" onClick={onLocate} disabled={busy}>
        {busy ? text.loading : text.allow}
      </button>
      {coordinates && (
        <p>
          {coordinates.lat.toFixed(5)}, {coordinates.lon.toFixed(5)}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <button className="secondary" type="button" onClick={onManual}>
        {text.manualAction}
      </button>
    </div>
  );
}

export function PreviewLocationStep({
  text,
  language,
  location,
  coordinates,
  accuracy,
  busy,
  error,
  onConfirm,
  onRetry,
  onManual,
}: {
  text: DialogText;
  language: Language;
  location: ReverseResult;
  coordinates: DeviceCoordinates;
  accuracy(meters: number, language: Language): string;
  busy: boolean;
  error: string;
  onConfirm(): void;
  onRetry(): void;
  onManual(): void;
}): JSX.Element {
  return (
    <div>
      <h3>{text.detected}</h3>
      <p>{location.address}</p>
      <p>
        {text.accuracy}: {Math.round(coordinates.accuracy)} m (
        {accuracy(coordinates.accuracy, language)}). {text.accuracyNote}
      </p>
      <p>
        {coordinates.lat.toFixed(5)}, {coordinates.lon.toFixed(5)}
      </p>
      {error && <p role="alert">{error}</p>}
      <button className="button" type="button" onClick={onConfirm} disabled={busy}>
        {busy ? text.loading : text.confirm}
      </button>
      <button className="secondary" type="button" onClick={onRetry} disabled={busy}>
        {text.retry}
      </button>
      <button className="secondary" type="button" onClick={onManual}>
        {text.manualAction}
      </button>
    </div>
  );
}
