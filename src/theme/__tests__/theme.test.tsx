// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** The system's theme, which a test can change. jsdom has no matchMedia. */
let systemDark = false;
const systemListeners = new Set<() => void>();
function setSystem(dark: boolean) {
  systemDark = dark;
  systemListeners.forEach((listener) => listener());
}

const isDark = () => document.documentElement.classList.contains('dark');
const button = () => screen.getByRole('button', { name: /^Theme: / });
const blockStorage = () => {
  const refuse = () => {
    throw new DOMException('blocked', 'SecurityError');
  };
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
};

/** The app as a fresh visit sees it: the theme's memory lives as long as the page. */
async function visit() {
  cleanup();
  document.documentElement.className = '';
  vi.resetModules();
  const { default: App } = await import('../../App');
  return render(<App />);
}

beforeEach(() => {
  systemDark = false;
  localStorage.clear();
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return systemDark;
    },
    addEventListener: (_: string, listener: () => void) => systemListeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => systemListeners.delete(listener),
  }));
});
afterEach(() => {
  cleanup();
  systemListeners.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the theme button', () => {
  it('goes from System to Light to Dark and back, and says so', async () => {
    systemDark = true;
    await visit();
    const seen = [0, 1, 2, 3].map((press) => {
      if (press) fireEvent.click(button());
      return [button().getAttribute('aria-label'), button().title, isDark()];
    });
    expect(seen).toEqual([
      ['Theme: System. Switch to Light', 'Theme: System', true],
      ['Theme: Light. Switch to Dark', 'Theme: Light', false],
      ['Theme: Dark. Switch to System', 'Theme: Dark', true],
      ['Theme: System. Switch to Light', 'Theme: System', true],
    ]);
  });

  it('keeps the choice for the next visit, under its own key', async () => {
    await visit();
    fireEvent.click(button());
    fireEvent.click(button());
    expect({ ...localStorage }).toEqual({ 'spertacuity-theme': 'dark' });
    await visit();
    expect(button().title).toBe('Theme: Dark');
    expect(isDark()).toBe(true);
  });

  it('draws its icon in its own colour, never a fixed one', async () => {
    await visit();
    const colours = [...button().querySelectorAll('svg, svg *')].flatMap((el) =>
      ['fill', 'stroke', 'opacity', 'style'].map((name) => el.getAttribute(name)).filter(Boolean),
    );
    expect(new Set(colours)).toEqual(new Set(['currentColor', 'none']));
  });
});

describe("a change of the system's theme", () => {
  it('is followed on System', async () => {
    await visit();
    setSystem(true);
    expect(isDark()).toBe(true);
    setSystem(false);
    expect(isDark()).toBe(false);
  });

  it('does not override Light or Dark, chosen in this visit', async () => {
    await visit();
    fireEvent.click(button());
    setSystem(true);
    expect([button().title, isDark()]).toEqual(['Theme: Light', false]);
    fireEvent.click(button());
    setSystem(false);
    expect([button().title, isDark()]).toEqual(['Theme: Dark', true]);
  });

  it('is no longer listened to once the app is gone', async () => {
    const { unmount } = await visit();
    expect(systemListeners.size).toBe(1);
    unmount();
    expect(systemListeners.size).toBe(0);
  });
});

describe('when the browser refuses', () => {
  it('storage: the app still shows, and a choice holds for the visit', async () => {
    blockStorage();
    await visit();
    fireEvent.click(button());
    fireEvent.click(button());
    expect([button().title, isDark()]).toEqual(['Theme: Dark', true]);
  });

  it('matchMedia: the app shows in light', async () => {
    vi.stubGlobal('matchMedia', undefined);
    await visit();
    expect([button().title, isDark()]).toEqual(['Theme: System', false]);
  });
});

describe('public/theme-init.js, before the first paint', () => {
  const script = readFileSync('public/theme-init.js', 'utf-8');

  it.each(
    [null, 'system', 'light', 'dark', 'nonsense', 'BLOCKED'].flatMap((stored) =>
      [true, false, undefined].map((system) => [stored, system] as const),
    ),
  )("decides as the app does: stored %s, system dark %s", async (stored, system) => {
    if (stored === 'BLOCKED') blockStorage();
    else if (stored !== null) localStorage.setItem('spertacuity-theme', stored);
    if (system === undefined) vi.stubGlobal('matchMedia', undefined);
    else systemDark = system;

    document.documentElement.className = '';
    new Function(script)();
    const before = isDark();

    vi.resetModules();
    const { applyTheme } = await import('../theme');
    applyTheme();
    expect(before).toBe(isDark());
    // And both are right, not only alike.
    expect(before).toBe(stored === 'dark' || (stored !== 'light' && system === true));
  });

  it('is loaded in the head, as a plain script that the page waits for', () => {
    const head = readFileSync('index.html', 'utf-8').split('</head>')[0];
    expect(head).toContain('<script src="/theme-init.js"></script>');
  });
});
