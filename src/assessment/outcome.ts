// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { scoreAssessment, targetHits, type AssessmentResult } from '../scoring/assessment';
import type { PoolQuestion, TrueValue } from './questions';
import type { Round } from './record';

/** What a result says. The library decides hits, score, verdict and factor; this only picks the words that go with them. */
export type Finding =
  | { says: 'no score' | 'just right' | 'not settled' }
  /** How many times as wide, as text with one decimal. Null is "more than 10 times". */
  | { says: 'too narrow'; timesAsWide: string | null }
  /** The share of their width that would have been enough, in percent. Null leaves the line out. */
  | { says: 'too wide'; enoughPercent: number | null };

/** "About 1.0 times as wide" would say that nothing had to change. */
const LEAST_TIMES = 1.1;
const MOST_TIMES = 10;
const LEAST_PERCENT = 5;

export function findingOf({ score, verdict, hits, questionCount, wideningFactor }: AssessmentResult): Finding {
  if (score === null) return { says: 'no score' };
  if (verdict === 'too narrow') {
    const timesAsWide = wideningFactor > MOST_TIMES ? null : Math.max(LEAST_TIMES, wideningFactor).toFixed(1);
    return { says: 'too narrow', timesAsWide };
  }
  if (verdict === 'too wide') {
    const percent = Math.round(100 * wideningFactor);
    return { says: 'too wide', enoughPercent: percent < LEAST_PERCENT || percent >= 100 ? null : percent };
  }
  return { says: hits === targetHits(questionCount) ? 'just right' : 'not settled' };
}

/** Where the true value lies against the range. The library holds a hit between -1 and 1, both ends included. */
export type Place = 'in' | 'above' | 'below';

export function placeOf(position: number): Place {
  if (Math.abs(position) <= 1) return 'in';
  return position > 0 ? 'above' : 'below';
}

/** One line of the list: a question, the person's range, and the true value. */
export interface Row {
  question: PoolQuestion;
  lower: number;
  upper: number;
  trueValue: number;
  place: Place;
}

export interface Outcome {
  result: AssessmentResult;
  finding: Finding;
  rows: Row[];
}

/** Scores a finished round. Throws if a question or a true value is missing or not valid: never part of a result. */
export function outcomeOf(round: Round, questions: readonly PoolQuestion[], trueValues: readonly TrueValue[]): Outcome {
  const parts = round.answers.map(({ question: id, lower, upper }) => {
    const question = questions.find((one) => one.id === id);
    const value = trueValues.find((one) => one.id === id);
    if (!question || !value) throw new RangeError('A question or its true value is missing.');
    return { question, value, range: { lower, upper } };
  });
  const result = scoreAssessment(parts.map(({ value, range }) => ({ question: value, range })));
  const rows = parts.map(({ question, value, range }, i) => ({
    question,
    ...range,
    trueValue: value.trueValue,
    place: placeOf(result.positions[i]!),
  }));
  return { result, finding: findingOf(result), rows };
}
