// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { clearProfile, loadProfile, parseProfile, saveProfile } from '../profileStorage';

afterEach(() => localStorage.clear());

describe('browser profile storage', () => {
  it('accepts supported household preferences', () => {
    expect(
      parseProfile({ commuteMode: 'public', hasChildren: true, cookingFuel: 'electric' })
    ).toEqual({
      commuteMode: 'public',
      hasChildren: true,
      cookingFuel: 'electric',
    });
  });

  it.each([
    null,
    [],
    { commuteMode: 'teleport' },
    { homeType: 'treehouse' },
    { cookingFuel: 'coal' },
    { hasPurifier: 'yes' },
    { admin: true },
  ])('rejects malformed profile data %o', profile => {
    expect(parseProfile(profile)).toBeNull();
  });

  it('falls back to defaults for corrupted saved JSON', () => {
    expect(loadProfile()).toEqual({});
    localStorage.setItem('urban-air-profile', '{broken');
    expect(loadProfile()).toEqual({});
  });

  it('does not save unsupported properties', () => {
    saveProfile({ commuteMode: 'walk', hasElderly: true });
    expect(loadProfile()).toEqual({ commuteMode: 'walk', hasElderly: true });
    clearProfile();
    expect(loadProfile()).toEqual({});
  });
});
