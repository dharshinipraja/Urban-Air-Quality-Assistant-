import { getAdvice } from '../../src/index';
import { test, expect } from 'vitest';

test('returns acceptable advice for low AQI', () => {
  const result = getAdvice({ location: 'Home', aqi: 50 });
  expect(result).toContain('acceptable');
});
