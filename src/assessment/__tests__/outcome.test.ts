// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// @vitest-environment node

import { describe, expect, it } from 'vitest';

import type { AssessmentResult } from '../../scoring/assessment';
import { findingOf, outcomeOf, placeOf } from '../outcome';
import { questionIn } from '../questions';
import { pool, trueValuesIn } from './invented';
import { recordWith, seeded } from './records';

const result = (changes: Partial<AssessmentResult>): AssessmentResult => ({
  questionCount: 20,
  hits: 16,
  openRanges: 0,
  score: 100,
  verdict: 'no verdict',
  wideningFactor: 1,
  worstMiss: 1,
  positions: [],
  ...changes,
});

describe('what a result says', () => {
  it.each(['too narrow', 'too wide', 'no verdict'] as const)('is "no score" whenever the score is withheld: %s', (verdict) => {
    expect(findingOf(result({ score: null, verdict, wideningFactor: 3 }))).toEqual({ says: 'no score' });
  });

  it.each([
    [1.0001, 1.1],
    [1.04, 1.1],
    [1.1, 1.1],
    [1.16, 1.2],
    [2.5, 2.5],
    [2, 2],
    [9.97, 10],
    [10, 10],
    [10.01, null],
    [250, null],
    [Infinity, null],
  ])('a factor of %d reads %s', (wideningFactor, timesAsWide) => {
    expect(findingOf(result({ verdict: 'too narrow', hits: 9, wideningFactor }))).toEqual({ says: 'too narrow', timesAsWide });
  });

  it.each([
    [0, null],
    [0.0449, null],
    [0.0451, 5],
    [0.6, 60],
    [0.994, 99],
    [0.996, null],
    [1, null],
  ])('with all 20, a factor of %d reads %s percent', (wideningFactor, enoughPercent) => {
    expect(findingOf(result({ verdict: 'too wide', hits: 20, wideningFactor }))).toEqual({ says: 'too wide', enoughPercent });
  });

  it.each([
    [13, 'not settled'],
    [15, 'not settled'],
    [16, 'just right'],
    [17, 'not settled'],
    [19, 'not settled'],
  ])('%i hits is "%s"', (hits, says) => {
    expect(findingOf(result({ hits }))).toEqual({ says });
  });
});

it.each([
  [0, 'in'],
  [1, 'in'],
  [-1, 'in'],
  [1 + Number.EPSILON, 'above'],
  [-1 - Number.EPSILON, 'below'],
  [Infinity, 'above'],
  [-Infinity, 'below'],
])('a position of %d is %s', (position, place) => {
  expect(placeOf(position)).toBe(place);
});

describe('the outcome of a round', () => {
  const { baseline } = recordWith(20, seeded(3));
  const questions = pool.questions.map((question) => questionIn('us', question));

  it('lists the answers in the order they were asked, each with its own true value', async () => {
    const values = await trueValuesIn('us', [...baseline.questions].sort());
    const { rows } = outcomeOf(baseline, questions, values);
    expect(rows.map(({ question }) => question.id)).toEqual(baseline.questions);
    expect(rows.map(({ trueValue }) => trueValue)).toEqual(
      baseline.questions.map((id) => values.find((value) => value.id === id)!.trueValue),
    );
    expect(rows.map(({ lower, upper }) => [lower, upper])).toEqual(baseline.answers.map(({ lower, upper }) => [lower, upper]));
  });

  it('is never made from a part of the true values or of the questions', async () => {
    const values = await trueValuesIn('us', baseline.questions);
    expect(() => outcomeOf(baseline, questions, values.slice(1))).toThrow(RangeError);
    expect(() => outcomeOf(baseline, questions.filter(({ id }) => id !== baseline.questions[5]), values)).toThrow(RangeError);
    const broken = values.map((value, i) => (i === 4 ? { ...value, trueValue: NaN } : value));
    expect(() => outcomeOf(baseline, questions, broken)).toThrow(RangeError);
  });
});
