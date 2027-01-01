// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import AboutPage from '../AboutPage';
import AppFooter from '../AppFooter';

// A year nothing else could produce. A © line that finds its year another way shows a different one.
vi.mock('../copyrightYear', () => ({ copyrightYear: () => 1234 }));
afterEach(cleanup);

it('takes the year in both © lines from the one function', () => {
  const years = [<AboutPage onOpenChangelog={() => {}} />, <AppFooter onOpenChangelog={() => {}} />].map((ui) =>
    [...(render(ui).container.textContent ?? '').matchAll(/© (\d{4})/g)].map((m) => m[1]),
  );
  expect(years).toEqual([['1234'], ['1234']]);
});

it('is the current year', async () => {
  const { copyrightYear } = await vi.importActual<typeof import('../copyrightYear')>('../copyrightYear');
  vi.useFakeTimers({ now: new Date(2031, 5, 1) });
  expect(copyrightYear()).toBe(2031);
  vi.useRealTimers();
});
