import type { Profile } from '../../shared/src/index';

const STORAGE_KEY = 'urban-air-profile';
const BOOLEAN_FIELDS = [
  'hasPurifier',
  'hasChildren',
  'hasElderly',
  'hasRespiratoryCondition',
  'pregnancy',
] as const;
const COMMUTE_MODES = ['car', 'public', 'bike', 'walk'] as const;
const HOME_TYPES = ['apartment', 'house'] as const;
const COOKING_FUELS = ['gas', 'electric', 'biomass'] as const;

/** Narrows unknown browser data to the supported household profile fields. */
export function parseProfile(value: unknown): Profile | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const allowed = new Set<string>(['commuteMode', 'homeType', 'cookingFuel', ...BOOLEAN_FIELDS]);
  if (Object.keys(record).some(key => !allowed.has(key))) return null;
  if (
    record.commuteMode !== undefined &&
    !COMMUTE_MODES.includes(record.commuteMode as (typeof COMMUTE_MODES)[number])
  )
    return null;
  if (
    record.homeType !== undefined &&
    !HOME_TYPES.includes(record.homeType as (typeof HOME_TYPES)[number])
  )
    return null;
  if (
    record.cookingFuel !== undefined &&
    !COOKING_FUELS.includes(record.cookingFuel as (typeof COOKING_FUELS)[number])
  )
    return null;
  if (
    BOOLEAN_FIELDS.some(field => record[field] !== undefined && typeof record[field] !== 'boolean')
  )
    return null;
  return record as Profile;
}

/** Safely reads browser-only household preferences, discarding malformed data. */
export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return parseProfile(JSON.parse(raw) as unknown) ?? {};
  } catch {
    return {};
  }
}
/** Stores the minimal household profile on this device only. */
export function saveProfile(profile: Profile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    /* Storage can be unavailable in private contexts. */
  }
}
/** Removes stored browser-only preferences. */
export function clearProfile(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* Storage can be unavailable in private contexts. */
  }
}
