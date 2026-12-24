import { useSyncExternalStore } from 'react';

const THEME_CHANGE_EVENT = 'app-theme-change';

const getThemeSnapshot = () =>
  document.documentElement.classList.contains('dark');

const subscribeToTheme = (onChange: () => void) => {
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(THEME_CHANGE_EVENT, onChange);
};

export function initializeDarkMode(): void {
  let enabled = false;
  try {
    enabled = localStorage.getItem('darkMode') === 'true';
  } catch {
    return;
  }
  document.documentElement.classList.toggle('dark', enabled);
}

export function setDarkMode(enabled: boolean): void {
  document.documentElement.classList.toggle('dark', enabled);
  try {
    localStorage.setItem('darkMode', String(enabled));
  } catch {
    // Theme changes still work for this session.
  }
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

export function useDarkMode(): readonly [boolean, () => void] {
  const enabled = useSyncExternalStore(
    subscribeToTheme,
    getThemeSnapshot,
    () => false
  );
  return [enabled, () => setDarkMode(!enabled)];
}
