// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { AssessmentResult } from '../../../scoring/assessment';
import { main, paragraphs } from './sitting';

/**
 * The approved words of a result, typed here in full. If a test that uses them fails, the screen is wrong, not the
 * words.
 */
export const held = (hits: number) => `${hits} of your 20 ranges held the true value. At 80% sure, about 16 should.`;
export const score = (points: number) => `Acuity score: ${points} out of 100`;
export const HOW =
  '100 means that exactly 16 of 20 held the true value. Each one more or fewer takes off 10 points, down to 0.';
export const NARROW =
  'Your ranges were too narrow. You were more certain than you should have been. Most people start here, and it is what Awareness works on.';
export const UNSETTLED = (hits: number) =>
  `Twenty questions can't settle this one. Someone who judges uncertainty well could get ${hits} by chance, and so could someone whose ranges are a little too narrow or too wide.`;
export const JUST = "Just what 80% sure should give. One assessment can't rule out luck, so Mastery will be worth taking.";
export const WIDE =
  'Your ranges were probably too wide. You know more than your ranges say. Being 80% sure means missing about 4 in 20.';
export const WITHHELD =
  "No acuity score this time. At least half of your ranges were so wide that they could hardly have missed, so they don't show how well you judge uncertainty.";
export const times = (size: string) =>
  `For 16 of them to hold the true value, every range would have had to be ${size} times as wide.`;
export const enough = (percent: number) => `At about ${percent}% of their width, 16 of them would still have held the true value.`;

export const verdict = () => paragraphs(main().querySelector('[data-acuity="verdict"]')!);

/** What the approved table says for a result of the library. */
export function wordsFor({ hits, score: points, verdict: says, wideningFactor: factor }: AssessmentResult): string[] {
  if (points === null) return [held(hits), WITHHELD];
  const start = [held(hits), score(points), HOW];
  if (says === 'too narrow') return [...start, NARROW, times(factor > 10 ? 'more than 10' : `about ${Math.max(1.1, factor).toFixed(1)}`)];
  if (says === 'no verdict') return [...start, hits === 16 ? JUST : UNSETTLED(hits)];
  const percent = Math.round(factor * 100);
  return percent >= 5 && percent < 100 ? [...start, WIDE, enough(percent)] : [...start, WIDE];
}

