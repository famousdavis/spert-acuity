// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { isValidQuestion } from '../../scoring/ranges';
import { isTypable } from '../numbers';
import { inventedSource } from '../inventedPool';
import { pool } from './records';

const ids = pool.questions.map(({ id }) => id);
const twenty = ids.slice(0, 20);

describe('the invented pool', () => {
  it('has 24 lists of two different questions', () => {
    const lists = new Set(pool.questions.map(({ list }) => list));
    expect(lists.size).toBe(24);
    expect([...lists].filter((name) => pool.questions.filter(({ list }) => list === name).length !== 2)).toEqual([]);
    expect(new Set(pool.questions.map(({ words }) => words)).size).toBe(48);
  });

  it('has every unit the real questions use', () => {
    expect([...new Set(pool.questions.map(({ unitBeside }) => unitBeside))].sort()).toEqual([
      'Earth days', 'US dollars', 'degrees Fahrenheit', 'feet', 'meters', 'miles', 'miles per hour', 'million people',
      'percent', 'points', 'thousand acres', 'year', 'years of age',
    ]);
  });

  it('gives the questions without a true value, a span or a scale', () => {
    expect([...new Set(pool.questions.flatMap((question) => Object.keys(question)))].sort()).toEqual([
      'aboveZero', 'belowZero', 'id', 'list', 'separators', 'unitAfter', 'unitBeside', 'version', 'words',
    ]);
  });

  it('calls for a minus in degrees Fahrenheit alone, and allows none at all of a percentage', () => {
    const units = (holds: (question: (typeof pool.questions)[number]) => boolean) => [
      ...new Set(pool.questions.filter(holds).map(({ unitBeside }) => unitBeside)),
    ];
    expect(units(({ belowZero }) => belowZero)).toEqual(['degrees Fahrenheit']);
    expect(units(({ aboveZero }) => !aboveZero).sort()).toEqual(['degrees Fahrenheit', 'percent']);
  });

  it('gives true values that can be scored and typed, and that fit what a person may answer', async () => {
    const values = [...(await inventedSource.trueValues(twenty)), ...(await inventedSource.trueValues(ids.slice(28)))];
    expect(values).toHaveLength(40);
    const question = (id: string) => pool.questions.find((one) => one.id === id)!;
    expect(values.filter((value) => !isValidQuestion(value) || !isTypable(value.trueValue))).toEqual([]);
    expect(values.filter(({ id, trueValue }) => question(id).aboveZero && trueValue <= 0)).toEqual([]);
  });
});

describe('asking for true values', () => {
  it('answers 20 different questions, in the order asked', async () => {
    const asked = [...twenty].reverse();
    expect((await inventedSource.trueValues(asked)).map(({ id }) => id)).toEqual(asked);
  });

  it.each([
    ['19 ids', twenty.slice(1)],
    ['21 ids', ids.slice(0, 21)],
    ['one id twice', [...twenty.slice(1), twenty[1]!]],
    ['an id the pool does not have', [...twenty.slice(1), 't99a']],
    ['none', []],
  ])('refuses %s', async (_, asked) => {
    await expect(inventedSource.trueValues(asked)).rejects.toThrow(RangeError);
  });
});
