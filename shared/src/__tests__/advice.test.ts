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
    [501, 'Hazardous', 'Emergency-level'],
  ])('classifies AQI %i', (aqi, category, risk) => {
    expect(buildAdvice('Delhi', aqi, 10)).toMatchObject({ aqi, category, risk });
  });

  test('rounds non-integer readings and clamps negative values', () => {
    expect(buildAdvice('Delhi', -2.4, -1).aqi).toBe(0);
    expect(buildAdvice('Delhi', 50.6, 10.7)).toMatchObject({ aqi: 51, pm25: 11 });
  });
});

describe('profile-tailored recommendations', () => {
  test.each([
    ['hasChildren', 'hasElderly', 'hasRespiratoryCondition', 'pregnancy'],
  ])('adds a medical caution when any sensitive household flag is set', (...flags) => {
    for (const flag of flags as Array<keyof Profile>) {
      expect(buildAdvice('Home', 151, 55, { [flag]: true }).medicalNote).toContain('not medical advice');
    }
  });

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
    expect(buildAdvice('Home', 80, 20, profile).dailyRoutine.map(({ id: itemId }) => itemId)).toContain(id);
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
    expect(buildAdvice('Home', 80, 20, { cookingFuel: 'biomass' }).sustainableAlternatives[1].priority).toBe('high');
    expect(buildAdvice('Home', 80, 20, { cookingFuel: 'gas' }).sustainableAlternatives[1].priority).toBe('medium');
  });

  test('attaches complete, approximate impact metadata to every recommendation', () => {
    const advice = buildAdvice('Home', 180, 60, { commuteMode: 'car', hasPurifier: true });
    for (const recommendation of [...advice.dailyRoutine, ...advice.indoorAir, ...advice.sustainableAlternatives]) {
      expect(recommendation.id).not.toBe('');
      expect(recommendation.title).not.toBe('');
      expect(recommendation.why).not.toBe('');
      expect(recommendation.impact.exposureReductionPctRange).not.toBe('');
      expect(recommendation.impact.basis.toLowerCase()).toContain('approximate');
    }
    expect(advice.sustainableAlternatives[0].impact.co2SavedGrams).toBeGreaterThan(0);
  });
});

test('returns acceptable wording for low AQI from the compatibility helper', () => {
  expect(getAdvice({ location: 'Home', aqi: 50 })).toContain('acceptable');
});
