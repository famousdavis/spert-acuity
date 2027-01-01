// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { targetHits, type AssessmentResult } from './assessment';

/** The only size the rule below was worked out for. */
const QUESTIONS = 20;

/**
 * The fewest hits that may be called a change. With 6, someone who has not changed is told
 * "improved" about 4% of the time at worst; with 5, nearly 8%. That holds when the 20
 * questions are independent. In this app they come in pairs of the same kind, and then it is
 * higher: 5.6% if the two in a pair agree with a correlation of 0.2, and 7.1% at 0.4. A trial
 * with real people may move it.
 */
const CLEAR_CHANGE_HITS = 6;

/** Codes for the program to act on. They are not the words a person reads. */
export type Change = 'improved' | 'slipped' | 'no clear change';

export type Scored = Pick<AssessmentResult, 'questionCount' | 'hits' | 'score'>;

/**
 * Compares two assessments of 20 questions, or returns null unless both have a score.
 * More hits is not the same as better: 14 to 20 moves away from 16. Distance from 16 is
 * compared and not the score, because the score stops at 0 and would hide a move from 0 to 6.
 */
export function changeBetween(before: Scored, after: Scored): Change | null {
  if (before.questionCount !== QUESTIONS || after.questionCount !== QUESTIONS) {
    throw new RangeError(`Only assessments of ${QUESTIONS} questions can be compared.`);
  }
  if (before.score === null || after.score === null) return null;
  if (Math.abs(after.hits - before.hits) < CLEAR_CHANGE_HITS) return 'no clear change';

  const target = targetHits(QUESTIONS);
  const nearer = Math.abs(before.hits - target) - Math.abs(after.hits - target);
  if (nearer === 0) return 'no clear change';
  return nearer > 0 ? 'improved' : 'slipped';
}
