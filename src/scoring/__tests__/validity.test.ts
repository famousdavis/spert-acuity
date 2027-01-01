// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, expect, it } from 'vitest';

import { scoreAssessment } from '../assessment';
import { changeBetween } from '../change';
import { isValidRange, type Question } from '../ranges';

const question: Question = { scale: 'ratio', spanLowest: 100, spanHighest: 1e6, trueValue: 6650 };
const range = { lower: 2000, upper: 40000 };

describe('what the library accepts', () => {
  it('accepts a range with finite ends in order, including one of no width', () => {
    expect([range, { lower: 5, upper: 5 }, { lower: -4, upper: -1 }].map(isValidRange)).toEqual([true, true, true]);
  });

  it('refuses a range with an end that is not a finite number, or ends out of order', () => {
    const bad = [
      { lower: NaN, upper: 1 },
      { lower: 1, upper: NaN },
      { lower: -Infinity, upper: 1 },
      { lower: 1, upper: Infinity },
      { lower: 2, upper: 1 },
    ];
    expect(bad.map(isValidRange)).toEqual(bad.map(() => false));
    for (const one of bad) {
      expect(() => scoreAssessment([{ question, range }, { question, range: one }])).toThrow(RangeError);
    }
  });

  it('refuses an empty sitting', () => {
    expect(() => scoreAssessment([])).toThrow(RangeError);
  });

  it('refuses a malformed question', () => {
    const bad: Partial<Question>[] = [
      { spanLowest: 1e6, spanHighest: 100 },
      { spanLowest: 6650, spanHighest: 6650 },
      { trueValue: 99 },
      { trueValue: 1e6 + 1 },
      { trueValue: NaN },
      { spanLowest: 0 },
      { spanLowest: -1 },
      { spanHighest: Infinity },
      { scale: 'linear', spanLowest: -Infinity },
    ];
    for (const change of bad) {
      const items = [{ question: { ...question, ...change }, range }];
      expect(() => scoreAssessment(items), JSON.stringify(change)).toThrow(RangeError);
    }
  });

  it('accepts a linear question that reaches below zero, and a truth on either end of the span', () => {
    const cold: Question = { scale: 'linear', spanLowest: -40, spanHighest: 0, trueValue: -40 };
    const items = [cold, { ...cold, trueValue: 0 }].map((q) => ({ question: q, range: { lower: -40, upper: 0 } }));
    expect(scoreAssessment(items).positions).toEqual([-1, 1]);
  });

  it('returns signed positions in the order of the questions', () => {
    const linear: Question = { scale: 'linear', spanLowest: 0, spanHighest: 100, trueValue: 30 };
    const ranges = [{ lower: 10, upper: 20 }, { lower: 20, upper: 40 }, { lower: 40, upper: 50 }, { lower: 50, upper: 50 }];
    const { positions } = scoreAssessment(ranges.map((r) => ({ question: linear, range: r })));
    expect(positions).toEqual([3, 0, -3, -Infinity]);
  });

  it('compares assessments of 20 questions only', () => {
    const twenty = { questionCount: 20, hits: 16, score: 100 };
    const other = { questionCount: 25, hits: 20, score: 100 };
    expect(() => changeBetween(twenty, other)).toThrow(RangeError);
    expect(() => changeBetween(other, twenty)).toThrow(RangeError);
    expect(changeBetween(twenty, twenty)).toBe('no clear change');
  });

  it('gives no change unless both assessments have a score', () => {
    const withScore = { questionCount: 20, hits: 10, score: 40 };
    const without = { questionCount: 20, hits: 16, score: null };
    expect(changeBetween(withScore, without)).toBeNull();
    expect(changeBetween(without, withScore)).toBeNull();
    expect(changeBetween(withScore, { ...without, score: 100 })).toBe('improved');
  });
});
