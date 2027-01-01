// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { ROUND_SIZE, type PoolQuestion } from './questions';

/** Every list holds two questions, so a round is ten lists. */
export const LISTS_PER_ROUND = ROUND_SIZE / 2;

/** Gives a whole number from 0 to `limit` - 1, each equally likely. */
export type RandomBelow = (limit: number) => number;

/** Which questions a person meets in each round, in the order they meet them, and the lists left over. */
export interface Deal {
  baseline: string[];
  mastery: string[];
  spare: string[];
}

/** From the browser's own source. A draw past the last full multiple of `limit` is drawn again, or low numbers win. */
export const browserRandom: RandomBelow = (limit) => {
  const whole = Math.floor(2 ** 32 / limit) * limit;
  const draw = new Uint32Array(1);
  do crypto.getRandomValues(draw);
  while (draw[0]! >= whole);
  return draw[0]! % limit;
};

function shuffled<T>(items: readonly T[], random: RandomBelow): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = random(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Whether two questions of one list stand next to each other. */
export function hasNeighbours(lists: readonly (string | undefined)[]): boolean {
  return lists.some((list, i) => i > 0 && list === lists[i - 1]);
}

/** Shuffles until no neighbours share a list, which takes about three tries. So every allowed order is equally likely. */
function ordered(questions: readonly PoolQuestion[], random: RandomBelow): string[] {
  for (;;) {
    const order = shuffled(questions, random);
    if (!hasNeighbours(order.map(({ list }) => list))) return order.map(({ id }) => id);
  }
}

/**
 * Deals whole lists, so that nothing a person learns from the true values of one round helps in the other. Throws if the
 * pool is too small or a list does not hold two questions.
 */
export function deal(questions: readonly PoolQuestion[], random: RandomBelow = browserRandom): Deal {
  const lists = new Map<string, PoolQuestion[]>();
  for (const question of questions) lists.set(question.list, [...(lists.get(question.list) ?? []), question]);
  if (lists.size < 2 * LISTS_PER_ROUND || [...lists.values()].some((list) => list.length !== 2)) {
    throw new RangeError('The pool needs at least 20 lists of two questions each.');
  }
  const names = shuffled([...lists.keys()], random);
  const round = (from: number) =>
    ordered(names.slice(from, from + LISTS_PER_ROUND).flatMap((name) => lists.get(name)!), random);
  return { baseline: round(0), mastery: round(LISTS_PER_ROUND), spare: names.slice(2 * LISTS_PER_ROUND) };
}
