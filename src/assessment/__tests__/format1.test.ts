// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { readCode, writeCode } from '../code';
import { device, showRange, showValue } from '../numbers';
import { outcomeOf } from '../outcome';
import { questionIn } from '../questions';
import { checkRecord, fitsPool } from '../record';
import kept from './format1.json';
import { pool, trueValuesIn } from './invented';

/** Ten codes and ten stored records that version 0.4.0 made itself, in a browser, with the words it showed for them. */
const PLACE = { in: 'In your range', above: 'Above your range', below: 'Below your range' };
const american = pool.questions.map((question) => questionIn('us', question));

describe('what 0.4.0 left behind', () => {
  it('is ten codes and ten records', () => {
    expect([kept.madeBy, kept.codes.length, kept.records.length]).toEqual(['0.4.0', 10, 10]);
    expect(kept.codes.every(({ code }) => code.startsWith('ACU1Z'))).toBe(true);
  });

  it.each(kept.codes.map((one, i) => [i + 1, one] as const))('code %i gives the same result, in US units', async (_, { code, verdict, rows }) => {
    const record = readCode(code)!;
    expect(record).toMatchObject({ format: 2, units: 'us', awareness: { guess: null, looks: [], finished: null } });
    expect(fitsPool(record, pool)).toBe(true);
    const { result, rows: now } = outcomeOf(record.baseline, american, await trueValuesIn('us', record.baseline.questions));
    expect(verdict[0]).toBe(`${result.hits} of your 20 ranges held the true value. At 80% sure, about 16 should.`);
    expect(verdict[1]).toMatch(result.score === null ? /^No acuity score/ : new RegExp(`^Acuity score: ${result.score} out`));
    expect(now.map((row) => [
      row.question.words,
      `Your range: ${showRange(row, row.question, device)}`,
      `True value: ${showValue(row.trueValue, row.question, device)}`,
      PLACE[row.place],
    ])).toEqual(rows);
    expect(readCode(writeCode(record))).toEqual(record);
    expect(writeCode(record)).toMatch(/^ACU2ZusZ/);
  });

  it.each(kept.records.map((one, i) => [i + 1, one] as const))('stored record %i keeps every answer', (_, { stored, answered }) => {
    const record = checkRecord(stored)!;
    expect(record.units).toBe('us');
    expect(record.baseline).toEqual(stored.baseline);
    expect(record.mastery).toEqual(stored.mastery);
    expect(record.baseline.answers).toHaveLength(answered);
    expect(fitsPool(record, pool)).toBe(true);
  });

  it('is still refused when it is damaged, or when Mastery was begun in it', () => {
    const { code } = kept.codes[0]!;
    for (let i = 0; i < code.length; i += 1) {
      const other = code[i] === '1' ? '2' : '1';
      expect(readCode(code.slice(0, i) + other + code.slice(i + 1))).toBeNull();
      expect(readCode(code.slice(0, i))).toBeNull();
    }
    const { stored } = kept.records[0]!;
    expect(checkRecord({ ...stored, mastery: { ...stored.mastery, started: '2027-01-20' } })).toBeNull();
    expect(checkRecord({ ...stored, mastery: null })).toBeNull();
  });
});
