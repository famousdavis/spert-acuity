// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// @vitest-environment node

import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserRandom, deal, hasNeighbours } from '../deal';
import { pool } from './invented';
import { seeded, topicOf } from './records';

afterEach(() => vi.restoreAllMocks());

const DEALS = 10_000;
/** With 30 degrees of freedom, chance goes past this about once in 1,000 tries. The seed is fixed, so it holds or it does not. */
const CHI_SQUARE_LIMIT = 59.7;

describe('the deal', () => {
  const random = seeded(20270112);
  const deals = Array.from({ length: DEALS }, () => deal(pool.questions, random));
  const topics = (ids: string[]) => ids.map((id) => topicOf.get(id)!);
  const inUse = pool.questions.filter(({ retired }) => !retired);

  it('gives each round 20 questions from ten whole topics, and no topic to both', () => {
    const wrong = deals.filter(({ baseline, mastery }) => {
      const first = new Set(topics(baseline));
      const second = new Set(topics(mastery));
      const all = new Set([...first, ...second]);
      const whole = new Set([...baseline, ...mastery]).size === 40 && baseline.length === 20 && mastery.length === 20;
      return !whole || first.size !== 10 || second.size !== 10 || all.size !== 20;
    });
    expect(deals).toHaveLength(DEALS);
    expect(wrong).toEqual([]);
  });

  it('never puts two questions of one topic next to each other', () => {
    expect(hasNeighbours(['a', 'b', 'b'])).toBe(true);
    expect(deals.filter(({ baseline, mastery }) => hasNeighbours(topics(baseline)) || hasNeighbours(topics(mastery)))).toEqual([]);
  });

  it.each(['baseline', 'mastery'] as const)('gives every topic an equal chance of the %s', (round) => {
    const counts = new Map(inUse.map(({ topic }) => [topic, 0]));
    for (const one of deals) for (const topic of new Set(topics(one[round]))) counts.set(topic, counts.get(topic)! + 1);
    const expected = (DEALS * 10) / 31;
    const spread = [...counts.values()].reduce((sum, n) => sum + (n - expected) ** 2 / expected, 0);
    expect(counts.size).toBe(31);
    expect(spread).toBeLessThan(CHI_SQUARE_LIMIT);
  });

  it('mixes the order: every question in use turns up in every place, and no retired one in any', () => {
    const seen = new Set(deals.flatMap(({ baseline }) => baseline.map((id, place) => `${id} ${place}`)));
    expect(seen.size).toBe(62 * 20);
    const dealt = new Set(deals.flatMap(({ baseline, mastery }) => [...baseline, ...mastery]));
    expect([...dealt].sort()).toEqual(inUse.map(({ id }) => id).sort());
    expect(pool.questions.length - inUse.length).toBe(3);
  });

  it('refuses a pool it cannot deal from', () => {
    expect(() => deal(inUse.slice(0, 38))).toThrow(RangeError);
    expect(() => deal(inUse.slice(0, 40))).not.toThrow();
    expect(() => deal(inUse.slice(1))).toThrow(RangeError);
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
