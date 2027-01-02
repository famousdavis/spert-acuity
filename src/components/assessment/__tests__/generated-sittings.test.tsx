// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { TrueValue } from '../../../assessment/questions';
import { RECORD_KEY } from '../../../assessment/store';
import { device, showRange, showValue } from '../../../assessment/numbers';
import { questionIn, UNITS } from '../../../assessment/questions';
import { pool, trueValuesIn } from '../../../assessment/__tests__/invented';
import { recordWith, seeded } from '../../../assessment/__tests__/records';
import { scoreAssessment } from '../../../scoring/assessment';
import { verdict, wordsFor } from './resultWords';
import { main, open, paragraphs, press } from './sitting';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const PLACES = ['Below your range', 'In your range', 'Above your range'];

describe('200 generated sittings, each in both units', () => {
  const random = seeded(2027);

  /** Ranges of every quality: this person is off by a little or a lot, and gives narrow or wide ranges. */
  function rangesFor(values: TrueValue[], off: number, openTo: number, draws: number[][]) {
    return values.map(({ trueValue, spanLowest, spanHighest }, i) => {
      if (i < openTo) return { lower: spanLowest, upper: spanHighest };
      const [width, side] = draws[i] as [number, number];
      const half = ((spanHighest - spanLowest) * (1 + width)) / 2000;
      const middle = trueValue + (half * off * (side - 1000)) / 700;
      return { lower: Number((middle - half).toFixed(4)), upper: Number((middle + half).toFixed(4)) };
    });
  }

  it.each(Array.from({ length: 10 }, (_, i) => i + 1))('say what the library returns for the numbers on the screen, part %i', async () => {
    const seen = new Set<string>();
    for (let n = 0; n < 20; n += 1) {
      const dealt = recordWith(20, random, false);
      const [off, openTo] = [[0.2, 0.6, 1, 2][random(4)]!, random(5) === 0 ? 12 : 0];
      const draws = Array.from({ length: 20 }, () => [random(100), random(2001)]);
      for (const units of UNITS) {
        const record = { ...structuredClone(dealt), units };
        const values = await trueValuesIn(units, record.baseline.questions);
        const ranges = rangesFor(values, off, openTo, draws);
        record.baseline.answers.forEach((answer, i) => Object.assign(answer, ranges[i]));
        localStorage.setItem(RECORD_KEY, JSON.stringify(record));
        await open();
        await press('Continue the Baseline');
        await press('See my result');

        const result = scoreAssessment(values.map((question, i) => ({ question, range: ranges[i]! })));
        expect(verdict()).toEqual(wordsFor(result));
        const rows = [...main().querySelectorAll('ol.rows > li')].map((li) => paragraphs(li));
        expect(rows).toEqual(values.map(({ id, trueValue }, i) => {
          const question = questionIn(units, pool.questions.find((one) => one.id === id)!);
          const { lower, upper } = ranges[i]!;
          const place = PLACES[1 + Number(trueValue > upper) - Number(trueValue < lower)];
          return [question.words, `Your range: ${showRange({ lower, upper }, question, device)}`, `True value: ${showValue(trueValue, question, device)}`, place];
        }));
        expect(rows.filter((row) => row[3] === PLACES[1])).toHaveLength(result.hits);
        seen.add(result.score === null ? 'no score' : result.verdict);
        cleanup();
        localStorage.clear();
      }
    }
    // Twenty sittings of one kind would say little.
    expect(seen.size).toBeGreaterThan(1);
  });
});
