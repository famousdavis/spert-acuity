// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// @vitest-environment node

import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserRandom, deal, hasNeighbours } from '../deal';
import { listOf, pool, seeded } from './records';

afterEach(() => vi.restoreAllMocks());

const DEALS = 10_000;
/** With 23 degrees of freedom, chance goes past this about once in 1,000 tries. The seed is fixed, so it holds or it does not. */
const CHI_SQUARE_LIMIT = 49.73;

describe('the deal', () => {
  const random = seeded(20270112);
  const deals = Array.from({ length: DEALS }, () => deal(pool.questions, random));
  const lists = (ids: string[]) => ids.map((id) => listOf.get(id)!);

  it('gives each round 20 questions from ten whole lists, and no list to both', () => {
    const wrong = deals.filter(({ baseline, mastery, spare }) => {
      const first = new Set(lists(baseline));
      const second = new Set(lists(mastery));
      const all = new Set([...first, ...second, ...spare]);
      const whole = new Set([...baseline, ...mastery]).size === 40 && baseline.length === 20 && mastery.length === 20;
      return !whole || first.size !== 10 || second.size !== 10 || spare.length !== 4 || all.size !== 24;
    });
    expect(deals).toHaveLength(DEALS);
    expect(wrong).toEqual([]);
  });

  it('never puts two questions of one list next to each other', () => {
    expect(hasNeighbours(['a', 'b', 'b'])).toBe(true);
    expect(deals.filter(({ baseline, mastery }) => hasNeighbours(lists(baseline)) || hasNeighbours(lists(mastery)))).toEqual([]);
  });

  it.each(['baseline', 'mastery'] as const)('gives every list an equal chance of the %s', (round) => {
    const counts = new Map([...new Set(listOf.values())].map((list) => [list, 0]));
    for (const one of deals) for (const list of new Set(lists(one[round]))) counts.set(list, counts.get(list)! + 1);
    const expected = (DEALS * 10) / 24;
    const spread = [...counts.values()].reduce((sum, n) => sum + (n - expected) ** 2 / expected, 0);
    expect(counts.size).toBe(24);
    expect(spread).toBeLessThan(CHI_SQUARE_LIMIT);
  });

  it('mixes the order: every question turns up in every place', () => {
    const seen = new Set(deals.flatMap(({ baseline }) => baseline.map((id, place) => `${id} ${place}`)));
    expect(seen.size).toBe(48 * 20);
  });

  it('refuses a pool it cannot deal from', () => {
    expect(() => deal(pool.questions.slice(0, 38))).toThrow(RangeError);
    expect(() => deal(pool.questions.slice(1))).toThrow(RangeError);
  });
});

describe("the browser's random numbers", () => {
  it('stay below the limit, and reach all of it', () => {
    expect(new Set(Array.from({ length: 2000 }, () => browserRandom(7)))).toEqual(new Set([0, 1, 2, 3, 4, 5, 6]));
  });

  it('are drawn again when they fall in the uneven end', () => {
    const draws = [2 ** 32 - 1, 8];
    const draw = vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => {
      (array as Uint32Array)[0] = draws.shift()!;
      return array;
    });
    expect(browserRandom(7)).toBe(1);
    expect(draw).toHaveBeenCalledTimes(2);
  });

  it('are what the deal uses', () => {
    const draw = vi.spyOn(crypto, 'getRandomValues');
    deal(pool.questions);
    expect(draw).toHaveBeenCalled();
  });
});
