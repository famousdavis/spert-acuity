// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Question, Range } from './ranges';

export type Verdict = 'too narrow' | 'too wide' | 'no verdict';

export interface AssessmentResult {
  questionCount: number;
  hits: number;
  openRanges: number;
  score: number | null;
  verdict: Verdict;
  wideningFactor: number;
  worstMiss: number;
  positions: number[];
}

export function targetHits(_questionCount: number): number {
  throw new Error('not built');
}

export function acuityScore(_hits: number, _questionCount: number): number {
  throw new Error('not built');
}

export function tails(_hits: number, _questionCount: number): { atMost: number; atLeast: number } {
  throw new Error('not built');
}

export function verdict(_hits: number, _questionCount: number): Verdict {
  throw new Error('not built');
}

export function scoreAssessment(_items: readonly { question: Question; range: Range }[]): AssessmentResult {
  throw new Error('not built');
}
