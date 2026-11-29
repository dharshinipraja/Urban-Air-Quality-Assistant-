// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadTheme, saveTheme } from '../themeStorage';

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('theme browser storage', () => {
  it.each(['light', 'dark'] as const)('round-trips the %s theme', theme => {
    saveTheme(theme);
    expect(loadTheme()).toBe(theme);
  });

  it('ignores unknown theme values and storage errors', () => {
    localStorage.setItem('urban-air-theme', 'neon');
    expect(loadTheme()).toBeNull();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });

    expect(loadTheme()).toBeNull();
    expect(() => saveTheme('dark')).not.toThrow();
  });
});
