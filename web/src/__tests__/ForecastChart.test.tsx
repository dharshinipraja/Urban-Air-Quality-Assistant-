// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { axe } from 'jest-axe';
import ForecastChart from '../ForecastChart';
import { COPY } from '../i18n';

afterEach(cleanup);

describe('forecast chart', () => {
  it('explains when no forecast points are available', () => {
    render(<ForecastChart points={[]} labels={COPY.en} />);

    expect(screen.getByRole('heading', { name: COPY.en.forecast })).toBeTruthy();
    expect(screen.getByText(COPY.en.forecastUnavailable)).toBeTruthy();
  });

  it('provides a text table and accessible chart alternative for forecast data', async () => {
    const { container } = render(
      <ForecastChart
        points={[
          { time: '10:00', pm25: 18, aqi: 63 },
          { time: '16:00', pm25: 55, aqi: 150 },
          { time: '22:00', pm25: 25, aqi: 80 },
        ]}
        labels={COPY.en}
      />
    );

    expect(screen.getByRole('img', { name: COPY.en.forecast })).toBeTruthy();
    expect(screen.getByRole('table', { name: COPY.en.forecast })).toBeTruthy();
    expect(screen.getByText(/Lowest forecast: 10:00/)).toBeTruthy();
    expect(screen.getByText(/Highest forecast: 16:00/)).toBeTruthy();
    expect((await axe(container)).violations).toEqual([]);
  });
});
