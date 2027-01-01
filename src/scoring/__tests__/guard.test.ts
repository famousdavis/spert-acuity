// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, expect, it } from 'vitest';

import { scoreAssessment } from '../assessment';
import { isOpen, type Scale } from '../ranges';

/** Name, scale, span, range, and whether it is open. Checked in 50-digit decimals. */
const VECTORS: [string, Scale, [number, number], [number, number], boolean][] = [
  // The first three come out the other way if the two scales are swapped.
  ['ratio, just inside both ends', 'ratio', [100, 1e6], [110, 950000], true],
  ['ratio, starts too far in', 'ratio', [100, 1e6], [130, 1e6], false],
  ['linear, just inside both ends', 'linear', [10, 1000], [30, 990], true],
  ['linear, stops short of the top', 'linear', [1500, 2000], [1500, 1980], false],
  ['linear, both ends exactly on the line', 'linear', [1500, 2000], [1512.5, 1987.5], true],
  ['linear, starts just past the line', 'linear', [1500, 2000], [1512.6, 2000], false],
  ['linear, starts at 2.505% of the span', 'linear', [1500, 2000], [1512.525, 2000], false],
  // Plain arithmetic puts this start at 0.025000000000000005 of the span.
  ['linear, a decimal exactly on the line', 'linear', [0.1, 4.1], [0.2, 4.1], true],
];

/** A sitting of hits, of which the first `open` ranges cover the whole span. */
function sitting(size: number, open: number) {
  const question = { scale: 'linear' as const, spanLowest: 0, spanHighest: 100, trueValue: 50 };
  return Array.from({ length: size }, (_, i) => ({
    question,
    range: i < open ? { lower: 0, upper: 100 } : { lower: 40, upper: 60 },
  }));
}

describe('the guard against ranges that cover everything', () => {
  it.each(VECTORS)('open range: %s', (_name, scale, [spanLowest, spanHighest], [lower, upper], expected) => {
    expect(isOpen({ scale, spanLowest, spanHighest }, { lower, upper })).toBe(expected);
  });

  it.each([
    [20, 9],
    [25, 12],
  ])('gives a score for %i answers with %i open', (size, open) => {
    expect(scoreAssessment(sitting(size, open))).toMatchObject({ openRanges: open, score: 60 });
  });

  it.each([
    [20, 10],
    [25, 13],
  ])('withholds the score, and nothing else, for %i answers with %i open', (size, open) => {
    expect(scoreAssessment(sitting(size, open))).toMatchObject({
      openRanges: open,
      score: null,
      hits: size,
      verdict: 'too wide',
      wideningFactor: 0,
    });
  });
});
