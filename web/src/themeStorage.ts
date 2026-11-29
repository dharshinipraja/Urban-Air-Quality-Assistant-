/** Stored user preference for the colour theme. */
export type Theme = 'light' | 'dark';
const KEY = 'urban-air-theme';
/** Reads a validated theme preference without making storage availability an error. */
export function loadTheme(): Theme | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}
/** Persists a theme choice on this device only. */
export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* Private browsing may deny storage. */
  }
}
