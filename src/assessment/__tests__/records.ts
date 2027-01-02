// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { deal, type RandomBelow } from '../deal';
import type { Units } from '../questions';
import { newRecord, type AcuityRecord } from '../record';
import { pool } from './invented';

export const topicOf = new Map(pool.questions.map(({ id, topic }) => [id, topic]));

/** Repeatable "random" numbers (mulberry32), so that a test that fails fails again. */
export function seeded(seed: number): RandomBelow {
  let state = seed;
  return (limit) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * limit);
  };
}

/** A number as a person might give it: whole, with decimals, below zero, large or tiny. */
function number(random: RandomBelow): number {
  const size = [random(10), random(3000), random(10 ** 6) / 10, 1000 * random(10 ** 6), random(10 ** 6) / 10 ** 6][random(5)]!;
  return random(4) === 0 && size > 0 ? -size : size;
}

/** A record as the app could have made it, with this many answers. */
export function recordWith(answered: number, random: RandomBelow, finished = answered === 20, units: Units = 'us'): AcuityRecord {
  const record = newRecord(units, deal(pool.questions, random), '2027-01-12');
  const answers = answersFor(record.baseline.questions.slice(0, answered), random);
  return { ...record, baseline: { ...record.baseline, finished: finished ? '2027-01-13' : null, answers } };
}

const answersFor = (questions: string[], random: RandomBelow) =>
  questions.map((question) => {
    const [lower, upper] = [number(random), number(random)].sort((a, b) => a - b) as [number, number];
    return { question, version: 1 + random(3), lower, upper };
  });

/** A record as a later version could make it, with Awareness, and Mastery as far as `masteryAnswers`. */
export function laterRecord(random: RandomBelow, units: Units, masteryAnswers = 20): AcuityRecord {
  const record = recordWith(20, random, true, units);
  const [a, b, c] = record.baseline.questions as [string, string, string];
  const looks = [c, a, b].map((question) => ({ question, sure: 1 + random(8) }));
  const { questions } = record.mastery;
  return {
    ...record,
    awareness: { guess: random(21), looks, finished: '2027-01-14' },
    mastery: {
      questions,
      started: '2027-01-21',
      finished: masteryAnswers === 20 ? '2027-01-22' : null,
      answers: answersFor(questions.slice(0, masteryAnswers), random),
    },
  };
}
