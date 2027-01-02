// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { inventedSource } from '../../../assessment/inventedPool';
import type { TrueValue } from '../../../assessment/questions';
import { RECORD_KEY } from '../../../assessment/store';
import { recordWith, seeded } from '../../../assessment/__tests__/records';
import { scoreAssessment } from '../../../scoring/assessment';
import { verdict, wordsFor } from './resultWords';
import { open, press } from './sitting';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('200 generated sittings', () => {
  const random = seeded(2027);

  /** Ranges of every quality: this person is off by a little or a lot, and gives narrow or wide ranges. */
  function rangesFor(values: TrueValue[]) {
    const off = [0.2, 0.6, 1, 2][random(4)]!;
    const openTo = random(5) === 0 ? 12 : 0;
    return values.map(({ trueValue, spanLowest, spanHighest }, i) => {
      if (i < openTo) return { lower: spanLowest, upper: spanHighest };
      const half = ((spanHighest - spanLowest) * (1 + random(100))) / 2000;
      const middle = trueValue + (half * off * (random(2001) - 1000)) / 700;
      return { lower: Number((middle - half).toFixed(4)), upper: Number((middle + half).toFixed(4)) };
    });
  }

  it.each(Array.from({ length: 10 }, (_, i) => i + 1))('say what the library returns, part %i', async () => {
    const seen = new Set<string>();
    for (let n = 0; n < 20; n += 1) {
      const record = recordWith(20, random, false);
      const values = await inventedSource.trueValues(record.baseline.questions);
      const ranges = rangesFor(values);
      record.baseline.answers.forEach((answer, i) => Object.assign(answer, ranges[i]));
      localStorage.setItem(RECORD_KEY, JSON.stringify(record));
      await open();
      await press('Continue the Baseline');
      await press('See my result');

      const result = scoreAssessment(values.map((question, i) => ({ question, range: ranges[i]! })));
      expect(verdict()).toEqual(wordsFor(result));
      seen.add(result.score === null ? 'no score' : result.verdict);
      cleanup();
      localStorage.clear();
    }
    // Twenty sittings of one kind would say little.
    expect(seen.size).toBeGreaterThan(1);
  });
});
