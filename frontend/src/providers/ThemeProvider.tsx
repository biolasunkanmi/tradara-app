'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ThemeContext, type Theme, type ThemeContextValue } from './themeContext';

export type { Theme } from './themeContext';

interface ThemeProviderProps {
  children: ReactNode;
  defaultTheme?: Theme;
}

const STORAGE_KEY = 'tradara-theme';
const MIGRATION_KEY = 'tradara-theme-default-migration';
const MIGRATION_VERSION = 'night-default-v1';

export function ThemeProvider({
  children,
  defaultTheme = 'dark',
}: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>(() => {
    if (typeof window === 'undefined') return defaultTheme;

    try {
      let saved = window.localStorage.getItem(STORAGE_KEY);
      if (window.localStorage.getItem(MIGRATION_KEY) !== MIGRATION_VERSION) {
        if (saved === 'light') {
          window.localStorage.setItem(STORAGE_KEY, 'dark');
          saved = 'dark';
        }
        window.localStorage.setItem(MIGRATION_KEY, MIGRATION_VERSION);
      }
      return saved === 'dark' || saved === 'light' ? saved : defaultTheme;
    } catch (error) {
      console.warn('[Tradara Theme] Saved preference is unavailable:', error);
      return defaultTheme;
    }
  });

  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('dark', theme === 'dark');
    html.classList.toggle('light', theme === 'light');
    html.style.colorScheme = theme;
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch (error) {
      console.warn('[Tradara Theme] Could not save preference:', error);
    }
  }, [theme]);

  useEffect(() => {
    const syncThemeAcrossTabs = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      if (event.newValue === 'dark' || event.newValue === 'light') {
        setThemeState(event.newValue);
      }
    };

    window.addEventListener('storage', syncThemeAcrossTabs);
    return () => window.removeEventListener('storage', syncThemeAcrossTabs);
  }, []);

  const setTheme = useCallback((value: Theme) => {
    setThemeState(value);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((previous) =>
      previous === 'dark' ? 'light' : 'dark'
    );
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isDark: theme === 'dark',
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}