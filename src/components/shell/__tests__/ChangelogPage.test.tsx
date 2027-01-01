// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { readFileSync } from 'node:fs';

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { formatDateLong } from '../../../lib/formatChangelogDate';
import { CHANGELOG, type ChangelogEntry } from '../changelogData';
import ChangelogPage from '../ChangelogPage';

/** CHANGELOG.md, written out from the app's own entries. The two must be the same file. */
function asMarkdown(entries: ChangelogEntry[]): string {
  const blocks = entries.flatMap((entry) => [
    `## v${entry.version} (${formatDateLong(entry.date)})`,
    entry.summary,
    ...entry.sections.map(
      ({ title, items }) => `### ${title}\n${items.map(({ lead, text }) => `- **${lead}** ${text}`).join('\n')}`,
    ),
  ]);
  return `${['# SPERT® Acuity — Changelog', ...blocks].join('\n\n')}\n`;
}

afterEach(cleanup);

describe('the changelog', () => {
  it('says the same in the app and in CHANGELOG.md, word for word', () => {
    expect(asMarkdown(CHANGELOG)).toBe(readFileSync('CHANGELOG.md', 'utf-8'));
  });

  it('has an entry for every release, newest first', () => {
    expect(CHANGELOG.map(({ version }) => version).slice(-2)).toEqual(['0.2.0', '0.1.0']);
    const order = CHANGELOG.map(({ version }) => version.split('.').reduce((n, part) => n * 1000 + Number(part), 0));
    expect(order).toEqual([...new Set(order)].sort((a, b) => b - a));
  });

  it('has something to read in every entry and every section', () => {
    const thin = CHANGELOG.filter(
      ({ summary, sections }) => !summary || !sections.length || sections.some(({ items }) => !items.length),
    );
    expect(thin).toEqual([]);
  });

  it('can show every date', () => {
    expect(formatDateLong('January 1, 2027')).toBe('Invalid Date');
    expect(formatDateLong('2027-01-01')).toBe('January 1, 2027');
    expect(CHANGELOG.filter(({ date }) => !/^[A-Z][a-z]+ \d{1,2}, \d{4}$/.test(formatDateLong(date)))).toEqual([]);
  });

  it('shows every word of every entry', () => {
    const shown = (render(<ChangelogPage />).container.textContent ?? '').replace(/\s+/g, ' ');
    for (const { version, date, summary, sections } of CHANGELOG) {
      expect(shown).toContain(`v${version} ${formatDateLong(date)}${summary}`);
      for (const { lead, text } of sections.flatMap(({ items }) => items)) expect(shown).toContain(`${lead} ${text}`);
    }
  });
});
