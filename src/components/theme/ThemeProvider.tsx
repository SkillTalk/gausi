'use client';

import { useSyncExternalStore, type ReactNode } from 'react';

export type SiteTheme = 'dark' | 'light';

const THEME_KEY = 'gausi_theme';
const THEME_EVENT = 'gausi-theme';

function isSiteTheme(value: string | null | undefined): value is SiteTheme {
  return value === 'light' || value === 'dark';
}

export function readTheme(): SiteTheme {
  if (typeof document !== 'undefined') {
    const current = document.documentElement.dataset.theme;
    if (isSiteTheme(current)) return current;
  }
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (isSiteTheme(saved)) return saved;
    } catch {
      return 'light';
    }
  }
  return 'light';
}

export function applyTheme(theme: SiteTheme) {
  document.documentElement.dataset.theme = theme;
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore private-mode storage failures; the page theme still updates.
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

function subscribeTheme(onStoreChange: () => void) {
  window.addEventListener(THEME_EVENT, onStoreChange);
  window.addEventListener('storage', onStoreChange);
  return () => {
    window.removeEventListener(THEME_EVENT, onStoreChange);
    window.removeEventListener('storage', onStoreChange);
  };
}

function getServerTheme(): SiteTheme {
  return 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  return children;
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, getServerTheme);
  return { theme, setTheme: applyTheme };
}

export const THEME_BOOTSTRAP = `(function(){try{var t=localStorage.getItem('${THEME_KEY}');document.documentElement.dataset.theme=(t==='light'||t==='dark')?t:'light';}catch(e){document.documentElement.dataset.theme='light';}})();`;
