// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'jest-axe';
import { buildAdvice } from '../../../shared/src/index';
import App from '../App';
import { COPY } from '../i18n';

function liveResponse() {
  const advice = buildAdvice('New Delhi', 160, 62);
  return Response.json({
    advice,
    measurement: {
      aqi: advice.aqi,
      pm25: advice.pm25,
      pm10: null,
      no2: null,
      so2: null,
      o3: null,
      co: null,
      observedAt: '2026-11-29T10:00',
      source: 'Open-Meteo / CAMS model',
    },
    forecast: [{ time: '2026-11-29T10:00', pm25: 62, aqi: 160 }],
  });
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.lang = 'en';
  vi.unstubAllGlobals();
});

describe('air-quality dashboard integration', () => {
  it('loads live advice and announces loading and completion accessibly', async () => {
    const fetch = vi.fn().mockResolvedValue(liveResponse());
    vi.stubGlobal('fetch', fetch);
    const { container } = render(<App />);

    expect(screen.getByRole('status').textContent).toBe(COPY.en.loading);
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(COPY.en.updatedLive));
    expect(
      await screen.findByRole('img', { name: COPY.en.forecast }, { timeout: 15000 })
    ).toBeTruthy();
    await screen.findByRole('heading', { name: COPY.en.chatLabel }, { timeout: 15000 });
    expect((await axe(container)).violations).toEqual([]);
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('refetches personal advice when a household commute choice changes', async () => {
    const fetch = vi.fn().mockResolvedValue(liveResponse());
    vi.stubGlobal('fetch', fetch);
    render(<App />);
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce());

    fireEvent.change(screen.getByRole('combobox', { name: COPY.en.commute }), {
      target: { value: 'car' },
    });

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(String(fetch.mock.calls[1][0])).toContain('commuteMode=car');
    expect(localStorage.getItem('urban-air-profile')).toContain('"commuteMode":"car"');

    fireEvent.change(screen.getByRole('combobox', { name: COPY.en.homeType }), {
      target: { value: 'apartment' },
    });
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
    expect(String(fetch.mock.calls[2][0])).toContain('homeType=apartment');
  });

  it('updates the document language when the language control changes', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(liveResponse()));
    render(<App />);

    fireEvent.change(screen.getByRole('combobox', { name: COPY.en.language }), {
      target: { value: 'hi' },
    });

    await waitFor(() => expect(document.documentElement.lang).toBe('hi'));
  });

  it('shows safe estimate guidance when the API is offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network unavailable')));
    render(<App />);

    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(COPY.en.noCachedData));
    expect(screen.getByRole('heading', { name: COPY.en.forecast }).textContent).toBe(
      COPY.en.forecast
    );
    expect(screen.getByText(COPY.en.disclaimer)).toBeTruthy();
  });

  it('rejects a malformed successful API response and shows the offline estimate', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ advice: { aqi: 501 } })));
    render(<App />);

    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(COPY.en.noCachedData));
    expect(screen.getByText(COPY.en.disclaimer)).toBeTruthy();
  });

  it('clears saved preferences and confirms the action in the live status region', async () => {
    localStorage.setItem('urban-air-profile', JSON.stringify({ hasChildren: true }));
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(liveResponse())
      .mockReturnValue(new Promise(() => {}));
    vi.stubGlobal('fetch', fetch);
    render(<App />);
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce());

    fireEvent.click(screen.getByRole('button', { name: COPY.en.clear }));

    await waitFor(() => expect(localStorage.getItem('urban-air-profile')).toBeNull());
    expect(localStorage.getItem('urban-air-confirmed-location-v1')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain(COPY.en.cleared);
  });

  it('opens and closes the location dialog from the header control', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL) =>
      String(input).includes('/api/locations/states') ? Response.json({ data: [] }) : liveResponse()
    );
    vi.stubGlobal('fetch', fetch);
    render(<App />);
    const locationButton = screen.getByRole('button', { name: COPY.en.locate });
    locationButton.focus();
    fireEvent.click(locationButton);
    expect(await screen.findByRole('dialog', { name: 'Choose your location' })).toBeTruthy();
    const cancelButtons = screen.getAllByRole('button', { name: 'Cancel' });
    fireEvent.click(cancelButtons[cancelButtons.length - 1]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(locationButton);
  });

  it('refreshes the reading on demand and updates the selected theme', async () => {
    const fetch = vi.fn().mockResolvedValue(liveResponse());
    vi.stubGlobal('fetch', fetch);
    render(<App />);
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole('button', { name: COPY.en.refresh }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole('button', { name: COPY.en.theme }));

    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
  });
});
