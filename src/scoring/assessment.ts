// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { isHit, isOpen, isValidQuestion, isValidRange, position, type Question, type Range } from './ranges';

/** Every scored question asks for a range the person is 80% sure of. In whole percent. */
const LEVEL = 80;

/** A verdict is given only if someone whose ranges fit would do this badly 5% of the time or less. */
const VERDICT_LIMIT = 0.05;

/**
 * The most questions a verdict is given for. The sum in `tails` starts from 0.2 to the
 * power of this, which a computer can no longer hold exactly from about 440 questions and
 * rounds to 0 from 463. Every verdict would then be "too narrow".
 */
const MOST_QUESTIONS = 400;

/** Codes for the program to act on. They are not the words a person reads. */
export type Verdict = 'too narrow' | 'too wide' | 'no verdict';

/**
 * A description of one sitting. It is not a grade, and nothing should be gated on it.
 * Save the answers and score them again, and do not save this: some of these numbers can
 * be infinite, and JSON turns Infinity into null.
 */
export interface AssessmentResult {
  questionCount: number;
  hits: number;
  /** Ranges that covered nearly the whole span of their question. */
  openRanges: number;
  /** The acuity score, 0 to 100, or null if half the ranges or more were open. */
  score: number | null;
  verdict: Verdict;
  /**
   * What every range had to be multiplied by, about its middle and on its question's
   * scale, for 80% of them to hold the truth. Above 1 is wider, below 1 narrower. On a
   * ratio scale it multiplies proportions: 1,000 to 4,000 widened by 2 is 500 to 8,000.
   * Infinity if no widening would do it, because too many ranges were wrong and either had
   * no width or, on a ratio scale, ran from zero or less to no higher than the span's lowest.
   */
  wideningFactor: number;
  /** The truth that fell farthest from the middle of its range, in half-widths. 1 or less if all were hits. */
  worstMiss: number;
  /** Where each truth fell, in the order of the questions. See `position`. */
  positions: number[];
}

/** The hits that 80% calls for, rounded up: 16 of 20. */
export function targetHits(questionCount: number): number {
  return Math.ceil((LEVEL * questionCount) / 100);
}

/**
 * 100, less 200 times the distance between the share of hits and 80%, and never below 0.
 * At 20 questions that is 10 points for every hit above or below 16: too many hits cost
 * as much as too few, because ranges that always hold the truth are too wide.
 * Whole numbers up to the one division, so that a half point always rounds the same way.
 * Expects whole numbers, at least one question, and no more hits than questions.
 */
export function acuityScore(hits: number, questionCount: number): number {
  const distance = Math.abs(100 * hits - LEVEL * questionCount);
  return Math.max(0, Math.round((100 * questionCount - 2 * distance) / questionCount));
}

/**
 * The chance of this many hits or fewer, and of this many or more, for someone whose ranges
 * fit. Expects what `acuityScore` does, and throws a RangeError above 400 questions.
 */
export function tails(hits: number, questionCount: number): { atMost: number; atLeast: number } {
  if (questionCount > MOST_QUESTIONS) {
    throw new RangeError(`No more than ${MOST_QUESTIONS} questions can be scored at once.`);
  }
  const odds = LEVEL / (100 - LEVEL);
  let chance = ((100 - LEVEL) / 100) ** questionCount;
  let atMost = 0;
  let atLeast = 0;
  for (let i = 0; i <= questionCount; i += 1) {
    if (i <= hits) atMost += chance;
    if (i >= hits) atLeast += chance;
    chance *= ((questionCount - i) / (i + 1)) * odds;
  }
  return { atMost, atLeast };
}

/**
 * At 20 questions: 12 hits or fewer is too narrow, all 20 is too wide, and the rest can't be
 * told. Expects what `acuityScore` does, and throws a RangeError above 400 questions.
 */
export function verdict(hits: number, questionCount: number): Verdict {
  const { atMost, atLeast } = tails(hits, questionCount);
  if (atMost <= VERDICT_LIMIT) return 'too narrow';
  return atLeast <= VERDICT_LIMIT ? 'too wide' : 'no verdict';
}

/**
 * Scores one sitting. Throws a RangeError if there are no answers or more than 400, or if
 * any question or range is not valid: a sitting is scored whole or not at all.
 */
export function scoreAssessment(items: readonly { question: Question; range: Range }[]): AssessmentResult {
  if (items.length === 0) throw new RangeError('An assessment needs at least one answer.');
  items.forEach(({ question, range }, i) => {
    if (!isValidQuestion(question)) throw new RangeError(`Question ${i + 1} is not valid.`);
    if (!isValidRange(range)) throw new RangeError(`The range for question ${i + 1} is not valid.`);
  });

  const questionCount = items.length;
  const hits = items.filter(({ question, range }) => isHit(range, question.trueValue)).length;
  const openRanges = items.filter(({ question, range }) => isOpen(question, range)).length;
  const positions = items.map(({ question, range }) => position(question, range));
  const distances = positions.map(Math.abs).sort((a, b) => a - b);

  return {
    questionCount,
    hits,
    openRanges,
    score: 2 * openRanges >= questionCount ? null : acuityScore(hits, questionCount),
    verdict: verdict(hits, questionCount),
    wideningFactor: distances[targetHits(questionCount) - 1] as number,
    worstMiss: distances[questionCount - 1] as number,
    positions,
  };
}
