import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const THEME_STORAGE_KEY = 'mr_kanaku_theme';
const VALID_THEMES = ['dark', 'light', 'system'];

const ThemeContext = createContext({
  theme: 'dark',
  resolvedTheme: 'dark',
  setTheme: () => {}
});

function readStoredTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (VALID_THEMES.includes(saved)) return saved;
  } catch {
    // Ignore storage read errors
  }
  return 'dark';
}

function getSystemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveTheme(preference) {
  return preference === 'system' ? getSystemTheme() : preference;
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => readStoredTheme());
  const [resolvedTheme, setResolvedTheme] = useState(() => resolveTheme(readStoredTheme()));
  const transitionTimerRef = useRef(null);

  const applyThemeToDom = useCallback((pref, resolved, animate = false) => {
    const root = document.documentElement;
    if (animate) {
      root.classList.add('theme-transitioning');
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = setTimeout(() => {
        root.classList.remove('theme-transitioning');
      }, 260);
    }
    root.setAttribute('data-theme', resolved);
    root.setAttribute('data-theme-preference', pref);
    root.style.colorScheme = resolved;
  }, []);

  // Apply on initial mount (without flash/animation)
  useEffect(() => {
    applyThemeToDom(theme, resolvedTheme, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Listen to OS/device appearance changes when System mode is active
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const handleChange = () => {
      if (theme === 'system') {
        const nextResolved = mediaQuery.matches ? 'dark' : 'light';
        setResolvedTheme(nextResolved);
        applyThemeToDom('system', nextResolved, true);
      }
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, [theme, applyThemeToDom]);

  // Sync theme across browser tabs
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === THEME_STORAGE_KEY) {
        const nextPref = VALID_THEMES.includes(event.newValue) ? event.newValue : 'dark';
        const nextResolved = resolveTheme(nextPref);
        setThemeState(nextPref);
        setResolvedTheme(nextResolved);
        applyThemeToDom(nextPref, nextResolved, true);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [applyThemeToDom]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    };
  }, []);

  const setTheme = useCallback((nextTheme) => {
    if (!VALID_THEMES.includes(nextTheme)) return;
    const nextResolved = resolveTheme(nextTheme);
    setThemeState(nextTheme);
    setResolvedTheme(nextResolved);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage write errors
    }
    applyThemeToDom(nextTheme, nextResolved, true);
  }, [applyThemeToDom]);

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
