// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { inventedSource } from '../../../assessment/inventedPool';
import { showNumber } from '../../../assessment/numbers';
import type { QuestionSource } from '../../../assessment/questions';
import { RECORD_KEY } from '../../../assessment/store';
import { pool } from '../../../assessment/__tests__/records';
import { enough, held, HOW, JUST, NARROW, score, times, UNSETTLED, verdict, WIDE, WITHHELD } from './resultWords';
import { heading, main, open, paragraphs, press, sit, text, type Plan } from './sitting';

/**
 * Every row of the result's table, reached by typing answers.
 *
 * Questions on one plain scale, so that every width is known. The true value is 100, at the very top of the span:
 * that is the only way a range can cover nearly everything and still miss.
 */
const plain = (trueValue: number, spanHighest = 100): QuestionSource => ({
  ...inventedSource,
  trueValues: async (ids) =>
    (await inventedSource.trueValues(ids)).map(({ id }) => ({ id, trueValue, scale: 'linear', spanLowest: 0, spanHighest })),
});
const TOP = plain(100);
const MIDDLE = plain(50);

async function resultOf(plan: Plan, source: QuestionSource): Promise<string[]> {
  await open(source);
  await sit(plan, source);
  await press('See my result');
  expect(heading()).toBe('Your Baseline result');
  return verdict();
}

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('the result, by the number of ranges that held the true value', () => {
  // A hit from 40 to 60. A miss from 52 to 56: its middle is 4 away and its half-width 2, so twice as wide would do.
  const hits = (count: number): Plan => (_, i) => (i < count ? [40, 60] : [52, 56]);

  it.each([
    [0, [held(0), score(0), HOW, NARROW, times('about 2.0')]],
    [7, [held(7), score(10), HOW, NARROW, times('about 2.0')]],
    [12, [held(12), score(60), HOW, NARROW, times('about 2.0')]],
    [13, [held(13), score(70), HOW, UNSETTLED(13)]],
    [15, [held(15), score(90), HOW, UNSETTLED(15)]],
    [16, [held(16), score(100), HOW, JUST]],
    [17, [held(17), score(90), HOW, UNSETTLED(17)]],
    [19, [held(19), score(70), HOW, UNSETTLED(19)]],
  ])('%i', async (count, words) => {
    expect(await resultOf(hits(count), MIDDLE)).toEqual(words);
  });

  it.each([
    ['the share of the width that would do', [40, 70], enough(33)],
    ['a share near the whole width', [49, 149], enough(98)],
  ] as const)('20, with %s', async (_, [low, high], line) => {
    expect(await resultOf(() => [low, high], MIDDLE)).toEqual([held(20), score(60), HOW, WIDE, line]);
  });

  it.each([
    ['when it would be the whole width', [50, 60]],
    ['when it would be next to nothing', [40, 60]],
    ['when every range is one right number', [50, 50]],
  ] as const)('20, without that line %s', async (_, [low, high]) => {
    expect(await resultOf(() => [low, high], MIDDLE)).toEqual([held(20), score(60), HOW, WIDE]);
  });
});

describe('by how much the ranges were too narrow', () => {
  it.each([
    ['only just', ['50.01', '52'], times('about 1.1')],
    ['ten times', [59, 61], times('about 10.0')],
    ['more than ten times', [59.5, 61], times('more than 10')],
    ['without end, for a single wrong number', [60, 60], times('more than 10')],
  ] as const)('%s', async (_, [low, high], line) => {
    const words = await resultOf((_value, i) => (i < 5 ? [40, 60] : [low, high]), MIDDLE);
    expect(words).toEqual([held(5), score(0), HOW, NARROW, line]);
  });
});

describe('the result when half the ranges or more covered nearly everything', () => {
  // Ten open ranges: from 1 to 99 misses the true value of 100, and from 1 to 100 holds it.
  it.each([
    [0, 0, 0],
    [12, 10, 2],
    [16, 10, 6],
    [20, 10, 10],
  ])('%i hits: no score, no other verdict and no "by how much"', async (count, openHits, otherHits) => {
    const plan: Plan = (_, i) => {
      if (i < 10) return i < openHits ? [1, 100] : [1, 99];
      return i - 10 < otherHits ? [90, 100] : [20, 30];
    };
    expect(await resultOf(plan, TOP)).toEqual([held(count), WITHHELD]);
  });

  it('is the same with the questions the app has', async () => {
    const all: Plan = ({ spanLowest, spanHighest }) => [spanLowest, spanHighest];
    expect(await resultOf(all, inventedSource)).toEqual([held(20), WITHHELD]);
  });
});

describe('the list of answers', () => {
  const rows = () => [...main().querySelectorAll('ol > li')].map((li) => paragraphs(li));

  it('says where the true value lies against each range, with both ends inside', async () => {
    const cases = [
      [40, 60, 'In your range'],
      [40, 49, 'Above your range'],
      [51, 60, 'Below your range'],
      [50, 60, 'In your range'],
      [40, 50, 'In your range'],
      [50, 50, 'In your range'],
      [49, 49, 'Above your range'],
      [51, 51, 'Below your range'],
      [40, 49.999999, 'Above your range'],
      [50.000001, 60, 'Below your range'],
    ] as const;
    await resultOf((_, i) => [cases[i % 10]![0], cases[i % 10]![1]], MIDDLE);
    expect(rows().map((row) => row[3])).toEqual([...cases, ...cases].map(([, , place]) => place));
  });

  it('says the same on the scale of ratios', async () => {
    const plan: Plan = ({ trueValue, scale }, i) => {
      const step = scale === 'ratio' ? trueValue / 10 : 1;
      const near = (n: number) => Number((trueValue + n * step).toFixed(6));
      return [[near(-2), near(-1)], [near(1), near(2)], [near(-1), near(1)], [trueValue, near(1)], [near(-1), trueValue]][i % 5] as [number, number];
    };
    await resultOf(plan, inventedSource);
    const places = ['Above your range', 'Below your range', 'In your range', 'In your range', 'In your range'];
    expect(rows().map((row) => row[3])).toEqual([...places, ...places, ...places, ...places]);
  });

  it('has the 20 questions in the order they were asked, with the numbers in full', async () => {
    await resultOf(({ trueValue }) => [trueValue, trueValue + 1000], inventedSource);
    const ids = JSON.parse(localStorage.getItem(RECORD_KEY)!).baseline.questions as string[];
    const values = new Map((await inventedSource.trueValues(ids)).map(({ id, trueValue }) => [id, trueValue]));
    expect(text(main().querySelectorAll('h2')[1])).toBe('Your 20 ranges');
    expect(rows()).toEqual(
      ids.map((id) => {
        const question = pool.questions.find((one) => one.id === id)!;
        const value = values.get(id)!;
        const show = (n: number) => showNumber(n, question.unitBeside !== 'year');
        const unit = question.unitBeside === 'year' ? '' : ` ${question.unitBeside}`;
        return [
          question.words,
          `Your range: ${show(value)} to ${show(value + 1000)}${unit}`,
          `True value: ${show(value)}${unit}`,
          'In your range',
        ];
      }),
    );
  });
});
