import { defineConfig } from 'vitest/config';

/** Keeps the tested application logic above the repository's minimum coverage bar. */
export default defineConfig({
  test: {
    testTimeout: 10000,
    coverage: {
      provider: 'v8',
      thresholds: {
        statements: 85,
        branches: 75,
        functions: 90,
        lines: 85,
      },
    },
  },
});
