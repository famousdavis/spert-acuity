// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { ROUND_SIZE, type ServedQuestion } from './questions';

/** Every topic has two questions in use, so a round is ten topics. */
export const TOPICS_PER_ROUND = ROUND_SIZE / 2;

/** Gives a whole number from 0 to `limit` - 1, each equally likely. */
export type RandomBelow = (limit: number) => number;

/** Which questions a person meets in each round, in the order they meet them. */
export interface Deal {
  baseline: string[];
  mastery: string[];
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

/** Whether two questions of one topic stand next to each other. */
export function hasNeighbours(topics: readonly (string | undefined)[]): boolean {
  return topics.some((topic, i) => i > 0 && topic === topics[i - 1]);
}

/** Shuffles until no neighbours share a topic, which takes about three tries. So every allowed order is equally likely. */
function ordered(questions: readonly ServedQuestion[], random: RandomBelow): string[] {
  for (;;) {
    const order = shuffled(questions, random);
    if (!hasNeighbours(order.map(({ topic }) => topic))) return order.map(({ id }) => id);
  }
}

/**
 * Deals whole topics, so that nothing a person learns from the true values of one round helps in the other. A retired
 * question is dealt to nobody. Throws if the pool is too small or a topic does not have two questions in use.
 */
export function deal(questions: readonly ServedQuestion[], random: RandomBelow = browserRandom): Deal {
  const topics = new Map<string, ServedQuestion[]>();
  for (const question of questions) {
    if (!question.retired) topics.set(question.topic, [...(topics.get(question.topic) ?? []), question]);
  }
  if (topics.size < 2 * TOPICS_PER_ROUND || [...topics.values()].some((topic) => topic.length !== 2)) {
    throw new RangeError('The pool needs at least 20 topics with two questions in use.');
  }
  const names = shuffled([...topics.keys()], random);
  const round = (from: number) =>
    ordered(names.slice(from, from + TOPICS_PER_ROUND).flatMap((name) => topics.get(name)!), random);
  return { baseline: round(0), mastery: round(TOPICS_PER_ROUND) };
}
