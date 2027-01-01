// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useSyncExternalStore } from 'react';

export type Theme = 'system' | 'light' | 'dark';

/** Also named in public/theme-init.js, which sets the theme before the first paint. */
export const THEME_KEY = 'spertacuity-theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * One copy of the chosen theme for the whole page. It is read from storage once. After that a choice holds for
 * the visit even if the browser refuses to store it.
 */
let chosen: Theme | null = null;
const listeners = new Set<() => void>();

function storedTheme(): Theme {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

function systemIsDark(): boolean {
  try {
    return window.matchMedia(DARK_QUERY).matches;
  } catch {
    return false;
  }
}

export function currentTheme(): Theme {
  chosen ??= storedTheme();
  return chosen;
}

/** Puts the current theme on the page. The frame's stylesheet switches on this one class. */
export function applyTheme(): void {
  const theme = currentTheme();
  document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && systemIsDark()));
}

export function setTheme(theme: Theme): void {
  chosen = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage is blocked or full. The choice still holds for this visit.
  }
  applyTheme();
  listeners.forEach((listener) => listener());
}

/** Follows the system's theme. A person's own choice of Light or Dark wins, because applyTheme reads it each time. */
export function followSystemTheme(): () => void {
  try {
    const query = window.matchMedia(DARK_QUERY);
    query.addEventListener('change', applyTheme);
    return () => query.removeEventListener('change', applyTheme);
  } catch {
    return () => {};
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme);
}
