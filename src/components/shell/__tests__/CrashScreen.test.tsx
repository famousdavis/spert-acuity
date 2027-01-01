// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CrashBoundary, CrashScreen } from '../CrashScreen';

function Broken(): never {
  throw new Error('broken on purpose');
}

const isDark = () => document.documentElement.classList.contains('dark');

beforeEach(() => {
  document.documentElement.className = '';
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the crash screen', () => {
  it("shows the suite's words outside the frame, and reloads", () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onReload = vi.fn();
    render(
      <CrashBoundary onReload={onReload}>
        <Broken />
      </CrashBoundary>,
    );
    const alert = screen.getByRole('alert');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Something went wrong');
    expect(alert.querySelector('p')?.textContent).toBe(
      'SPERT® Acuity could not display this page. Reload to try again.',
    );
    expect(alert.querySelector('p .sf-mark')?.textContent).toBe('®');
    expect(document.querySelector('[data-sf="app"]')).toBeNull();
    expect(logged).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('stays out of the way when nothing is wrong', () => {
    render(
      <CrashBoundary>
        <p>the app</p>
      </CrashBoundary>,
    );
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('the app')).toBeDefined();
  });

  it('puts the chosen theme on the page itself, because the app may never have run', async () => {
    localStorage.setItem('spertacuity-theme', 'dark');
    vi.resetModules();
    const fresh = await import('../CrashScreen');
    render(<fresh.CrashScreen />);
    expect(isDark()).toBe(true);
  });

  it('still draws when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    render(<CrashScreen />);
    expect(screen.getByRole('alert')).toBeDefined();
  });

  it('wraps the whole app', () => {
    expect(readFileSync('src/main.tsx', 'utf-8')).toMatch(/<CrashBoundary>\s*<App \/>\s*<\/CrashBoundary>/);
  });
});
