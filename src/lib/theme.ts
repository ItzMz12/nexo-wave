export type ThemeId = 'midnight' | 'ocean' | 'sunset';

export interface ThemeOption {
  id: ThemeId;
  label: string;
  hint: string;
}

export const THEME_STORAGE_KEY = 'nexo_theme';

export const THEMES: ThemeOption[] = [
  { id: 'midnight', label: 'Midnight', hint: 'Teal and deep navy' },
  { id: 'ocean', label: 'Ocean', hint: 'Bright blue waves' },
  { id: 'sunset', label: 'Sunset', hint: 'Warm coral glow' },
];

export function isThemeId(value: unknown): value is ThemeId {
  return value === 'midnight' || value === 'ocean' || value === 'sunset';
}

export function readStoredTheme(): ThemeId {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeId(stored) ? stored : 'midnight';
  } catch {
    return 'midnight';
  }
}

/** Apply a theme to the page. Midnight clears the override so the owner's design shows. */
export function applyTheme(theme: ThemeId): void {
  const root = document.documentElement;
  if (theme === 'midnight') delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be blocked by the browser. The theme still applies for this visit.
  }
}
