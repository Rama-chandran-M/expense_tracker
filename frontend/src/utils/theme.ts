export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'expensepulse_theme';

export function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Ignore storage errors in restricted environments
  }

  return 'dark';
}

export function applyTheme(theme: ThemeMode): void {
  try {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#0b1120' : '#4f46e5');
    }
  } catch {
    // Ignore DOM/storage errors
  }
}
