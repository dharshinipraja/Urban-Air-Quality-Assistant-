// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'jest-axe';
import { LocationDialog } from '../LocationDialog';
import type { SavedPlace } from '../locationTypes';

const states = [{ id: 'lgd-state-32', code: 32, name: 'Kerala' }];
const districts = [{ id: 'lgd-district-32-607', code: 607, name: 'Ernakulam' }];
const city = {
  id: 'geonames-1',
  name: 'Kochi',
  latitude: 9.93,
  longitude: 76.27,
  state: 'Kerala',
  district: 'Ernakulam',
  postcode: null,
};

function renderDialog(onConfirm = vi.fn<(place: SavedPlace) => void>()) {
  const onClose = vi.fn();
  const onDeviceLocationChange = vi.fn();
  const result = render(
    <LocationDialog
      language="en"
      onClose={onClose}
      onConfirm={onConfirm}
      deviceLocationEnabled
      onDeviceLocationChange={onDeviceLocationChange}
    />
  );
  return { ...result, onClose, onConfirm, onDeviceLocationChange };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'geolocation');
});

describe('location selection dialog', () => {
  it('loads and confirms a city selected through the state and district flow', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/locations/states')) return Response.json({ data: states });
      if (url.includes('/api/locations/districts')) return Response.json({ data: districts });
      if (url.includes('/api/locations/cities')) return Response.json({ data: [city] });
      return Response.json({ verified: true, location: { postcode: '682001' } });
    });
    vi.stubGlobal('fetch', fetch);
    const { onConfirm } = renderDialog();

    fireEvent.click(screen.getByRole('button', { name: 'Enter Location Manually' }));
    await screen.findByRole('option', { name: 'Kerala' });
    const selectors = screen.getAllByRole('combobox');
    fireEvent.change(selectors[0], { target: { value: '32' } });
    await screen.findByRole('option', { name: 'Ernakulam' });
    fireEvent.change(selectors[1], { target: { value: '607' } });
    fireEvent.change(screen.getByPlaceholderText('Type a city or locality, then search'), {
      target: { value: 'Kochi' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findByRole('option', { name: 'Kochi, Ernakulam, Kerala' });
    fireEvent.change(screen.getAllByRole('combobox')[2], { target: { value: 'geonames-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and save location' }));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledOnce());
    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Kochi, Ernakulam, Kerala',
        lat: 9.93,
        lon: 76.27,
        stateId: 32,
        districtId: 607,
        method: 'manual',
      })
    );
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('state_id=32'));
  });

  it('announces failed provider searches and keeps the dialog open for recovery', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) =>
        String(input).endsWith('/api/locations/states')
          ? Response.json({ data: states })
          : new Response('unavailable', { status: 503 })
      )
    );
    const { onClose } = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Enter Location Manually' }));
    await screen.findByRole('option', { name: 'Kerala' });
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: '32' } });

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('previews device coordinates and confirms them only after validation', async () => {
    const getCurrentPosition = vi.fn((success: PositionCallback) =>
      success({
        coords: {
          latitude: 9.93,
          longitude: 76.27,
          accuracy: 24,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
        },
        timestamp: 100,
      } as GeolocationPosition)
    );
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });
    const fetch = vi.fn(async (input: RequestInfo | URL) =>
      String(input).includes('reverse-geocode')
        ? Response.json({
            location: {
              id: 'osm-node-1',
              latitude: 9.93,
              longitude: 76.27,
              address: 'Kochi, Kerala, India',
              state: 'Kerala',
              district: 'Ernakulam',
              city: 'Kochi',
              locality: '',
              postcode: '682001',
              countryCode: 'in',
            },
          })
        : Response.json({
            verified: true,
            location: {
              state: 'Kerala',
              district: 'Ernakulam',
              postcode: '682001',
            },
          })
    );
    vi.stubGlobal('fetch', fetch);
    const { onConfirm } = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Use My Current Location' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Allow Location Access' }));

    expect(await screen.findByText('Kochi, Kerala, India')).toBeTruthy();
    expect(screen.getByText(/Accuracy radius: 24 m/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and save location' }));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledOnce());
    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'device', accuracyM: 24, lat: 9.93, lon: 76.27 })
    );
    expect(getCurrentPosition).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('traps keyboard focus, closes on Escape, and has no axe violations', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ data: states })));
    const { container, onClose } = renderDialog();
    const dialog = screen.getByRole('dialog', { name: 'Choose your location' });
    expect((await axe(container)).violations).toEqual([]);

    const buttons = screen.getAllByRole('button');
    buttons[0].focus();
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(buttons.at(-1));
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(onClose).toHaveBeenCalledOnce();
  });
});
