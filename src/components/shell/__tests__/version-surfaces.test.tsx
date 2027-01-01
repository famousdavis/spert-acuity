// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import AboutPage from '../AboutPage';
import AppFooter from '../AppFooter';
import ChangelogPage from '../ChangelogPage';

// A version nothing else could produce. A number typed into a screen would not follow it.
vi.mock('../changelogData', () => ({
  CHANGELOG: [
    { version: '98.76.54', date: '2027-01-01', summary: 'Newest.', sections: [] },
    { version: '98.76.53', date: '2027-01-01', summary: 'Older.', sections: [] },
  ],
}));
afterEach(cleanup);

it.each([
  ['the footer', <AppFooter onOpenChangelog={() => {}} />],
  ['the About page', <AboutPage onOpenChangelog={() => {}} />],
  ['the changelog page', <ChangelogPage />],
])("%s shows the changelog's first version", (_, ui) => {
  const shown = (render(ui).container.textContent ?? '').match(/[Vv]ersion:? (\d+\.\d+\.\d+)/)?.[1];
  expect(shown).toBe('98.76.54');
});
