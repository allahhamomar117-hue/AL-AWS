import { useSyncExternalStore } from 'react';

const THEME_CHANGE_EVENT = 'app-theme-change';

const getThemeSnapshot = () =>
  document.documentElement.classList.contains('dark');

const subscribeToTheme = (onChange: () => void) => {
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(THEME_CHANGE_EVENT, onChange);
};

export function initializeDarkMode(): void {
  const enabled = localStorage.getItem('darkMode') === 'true';
  document.documentElement.classList.toggle('dark', enabled);
}

export function setDarkMode(enabled: boolean): void {
  document.documentElement.classList.toggle('dark', enabled);
  localStorage.setItem('darkMode', String(enabled));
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
