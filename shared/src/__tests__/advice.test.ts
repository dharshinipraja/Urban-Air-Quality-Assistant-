import { describe, expect, test } from 'vitest';
import { buildAdvice, getAdvice, type Profile } from '../index';

describe('buildAdvice AQI categories', () => {
  test.each([
    [0, 'Good', 'Low'],
    [50, 'Good', 'Low'],
    [51, 'Moderate', 'Moderate'],
    [100, 'Moderate', 'Moderate'],
    [101, 'Unhealthy for sensitive groups', 'High for sensitive groups'],
    [150, 'Unhealthy for sensitive groups', 'High for sensitive groups'],
    [151, 'Unhealthy', 'High'],
    [200, 'Unhealthy', 'High'],
    [201, 'Very unhealthy', 'Very high'],
    [300, 'Very unhealthy', 'Very high'],
    [301, 'Hazardous', 'Emergency-level'],
  ])('classifies AQI %i', (aqi, category, risk) => {
    expect(buildAdvice('Delhi', aqi, 10)).toMatchObject({ aqi, category, risk });
  });

  test('rounds non-integer readings and clamps negative values', () => {
    expect(buildAdvice('Delhi', -2.4, -1).aqi).toBe(0);
    expect(buildAdvice('Delhi', 50.6, 10.7)).toMatchObject({ aqi: 51, pm25: 11 });
  });

  test('normalizes non-finite readings and caps displayed AQI at 500', () => {
    expect(buildAdvice('Delhi', Number.NaN, Number.POSITIVE_INFINITY)).toMatchObject({
      aqi: 0,
      pm25: 0,
      category: 'Good',
    });
    expect(buildAdvice('Delhi', Number.POSITIVE_INFINITY, 10).aqi).toBe(0);
    expect(buildAdvice('Delhi', 900, 10).aqi).toBe(500);
  });
});

describe('profile-tailored recommendations', () => {
  test.each([['hasChildren', 'hasElderly', 'hasRespiratoryCondition', 'pregnancy']])(
    'adds a medical caution when any sensitive household flag is set',
    (...flags) => {
      for (const flag of flags as Array<keyof Profile>) {
        expect(buildAdvice('Home', 151, 55, { [flag]: true }).medicalNote).toContain(
          'not medical advice'
        );
      }
    }
  );

  test('adds high risk guidance when a sensitive profile meets elevated AQI', () => {
    const advice = buildAdvice('Home', 151, 55, { hasChildren: true });
    expect(advice.summary).toContain('Sensitive household members');
    expect(advice.medicalNote).toBeDefined();
  });

  test('keeps general wording for sensitive profiles at low AQI', () => {
    const advice = buildAdvice('Home', 50, 8, { pregnancy: true });
    expect(advice.summary).toContain('Use the steps below');
    expect(advice.medicalNote).toBeDefined();
  });

  test.each([
    [{ commuteMode: 'car' }, 'car'],
    [{ commuteMode: 'walk' }, 'route'],
    [{ commuteMode: 'bike' }, 'route'],
  ] as const)('adds commute advice for %o', (profile, id) => {
    expect(
      buildAdvice('Home', 80, 20, profile).dailyRoutine.map(({ id: itemId }) => itemId)
    ).toContain(id);
  });

  test('does not add commute advice for transit or an empty profile', () => {
    for (const profile of [{ commuteMode: 'public' }, {}] satisfies Profile[]) {
      const ids = buildAdvice('Home', 80, 20, profile).dailyRoutine.map(({ id }) => id);
      expect(ids).not.toContain('car');
      expect(ids).not.toContain('route');
    }
  });

  test('selects purifier guidance only when a purifier is available', () => {
    expect(buildAdvice('Home', 80, 20, { hasPurifier: true }).indoorAir[0].id).toBe('purifier');
    expect(buildAdvice('Home', 80, 20).indoorAir[0].id).toBe('filter-room');
  });

  test('recommends a biomass transition only for biomass cooking', () => {
    expect(
      buildAdvice('Home', 80, 20, { cookingFuel: 'biomass' }).sustainableAlternatives[1].priority
    ).toBe('high');
    expect(
      buildAdvice('Home', 80, 20, { cookingFuel: 'gas' }).sustainableAlternatives[1].priority
    ).toBe('medium');
  });

  test('tailors indoor sealing advice to houses and apartments', () => {
    const house = buildAdvice('Home', 160, 60, { homeType: 'house' }).indoorAir[1];
    const apartment = buildAdvice('Home', 160, 60, { homeType: 'apartment' }).indoorAir[1];

    expect(house.why).toContain('exterior doors');
    expect(apartment.why).toContain('apartment windows');
  });

  test('uses the lowest cleaner forecast hour and safely falls back for an empty forecast', () => {
    const advice = buildAdvice(
      'Home',
      180,
      60,
      {},
      {
        forecast: [
          { time: '18:00', aqi: 100, pm25: 35 },
          { time: '14:00', aqi: 70, pm25: 25 },
          { time: '12:00', aqi: 70, pm25: 25 },
          { time: 'invalid', aqi: Number.NaN, pm25: 0 },
        ],
      }
    );
    const noForecast = buildAdvice('Home', 180, 60, {}, { forecast: [] });

    expect(advice.dailyRoutine[0].why).toContain('14:00');
    expect(noForecast.dailyRoutine[0].why).toContain('Avoid strenuous');
  });

  test('keeps every recommendation valid across all 1,920 supported profile combinations', () => {
    const commuteModes: Array<Profile['commuteMode']> = [
      undefined,
      'car',
      'public',
      'bike',
      'walk',
    ];
    const homeTypes: Array<Profile['homeType']> = [undefined, 'apartment', 'house'];
    const cookingFuels: Array<Profile['cookingFuel']> = [undefined, 'gas', 'electric', 'biomass'];
    const flags = [
      'hasPurifier',
      'hasChildren',
      'hasElderly',
      'hasRespiratoryCondition',
      'pregnancy',
    ] as const;

    for (const commuteMode of commuteModes) {
      for (const homeType of homeTypes) {
        for (const cookingFuel of cookingFuels) {
          for (let flagMask = 0; flagMask < 2 ** flags.length; flagMask += 1) {
            const profile: Profile = { commuteMode, homeType, cookingFuel };
            flags.forEach((flag, index) => {
              profile[flag] = Boolean(flagMask & (1 << index));
            });
            const advice = buildAdvice('Home', 180, 60, profile);
            const allRecommendations = [
              ...advice.dailyRoutine,
              ...advice.indoorAir,
              ...advice.sustainableAlternatives,
            ];
            const sensitive = flags.slice(1).some(flag => profile[flag]);

            expect(Boolean(advice.medicalNote)).toBe(sensitive);
            expect(advice.indoorAir[0].id).toBe(profile.hasPurifier ? 'purifier' : 'filter-room');
            expect(advice.sustainableAlternatives[1].priority).toBe(
              profile.cookingFuel === 'biomass' ? 'high' : 'medium'
            );
            expect(
              allRecommendations.every(
                item => item.id && item.title && item.why && item.impact.basis
              )
            ).toBe(true);
          }
        }
      }
    }
  });

  test('attaches qualitative impact notes without unsupported numerical claims', () => {
    const advice = buildAdvice('Home', 180, 60, { commuteMode: 'car', hasPurifier: true });
    for (const recommendation of [
      ...advice.dailyRoutine,
      ...advice.indoorAir,
      ...advice.sustainableAlternatives,
    ]) {
      expect(recommendation.id).not.toBe('');
      expect(recommendation.title).not.toBe('');
      expect(recommendation.why).not.toBe('');
      expect(recommendation.impact.exposureImpact).not.toBe('');
      expect(recommendation.impact.exposureImpact).not.toMatch(/\d|%/);
      expect(recommendation.impact.basis).toContain('Qualitative only');
    }
    expect(advice.sustainableAlternatives[0].impact.exposureImpact).toContain('amount varies');
  });
});

test('returns acceptable wording for low AQI from the compatibility helper', () => {
  expect(getAdvice({ location: 'Home', aqi: 50 })).toContain('acceptable');
});
