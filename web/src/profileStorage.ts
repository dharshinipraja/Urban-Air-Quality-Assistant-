import type { Profile } from '../../shared/src/index';

const STORAGE_KEY = 'urban-air-profile';
/** Safely reads browser-only household preferences, discarding malformed data. */
export function loadProfile(): Profile { try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw) as Profile : {}; } catch { return {}; } }
/** Stores the minimal household profile on this device only. */
export function saveProfile(profile: Profile): void { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(profile)); } catch { /* Storage can be unavailable in private contexts. */ } }
/** Removes stored browser-only preferences. */
export function clearProfile(): void { try { localStorage.removeItem(STORAGE_KEY); } catch { /* Storage can be unavailable in private contexts. */ } }
