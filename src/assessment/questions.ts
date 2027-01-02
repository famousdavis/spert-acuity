// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Scale } from '../scoring/ranges';

/** An assessment asks this many questions. */
export const ROUND_SIZE = 20;

/** A question as the browser first gets it: without its true value, and without the span and scale that hint at it. */
export interface PoolQuestion {
  id: string;
  /** Goes up by one whenever the question or its true value is corrected. */
  version: number;
  /** Questions about the same kind of thing share a list, and a person never meets one list in both rounds. */
  list: string;
  words: string;
  /** The unit as it stands beside the boxes: "year". */
  unitBeside: string;
  /** The unit as it follows a number, or nothing: a year is "1850", not "1850 year". */
  unitAfter: string;
  /** Whether numbers take a thousands separator. Years do not. */
  separators: boolean;
  /** Whether an answer of zero or less makes no sense. */
  aboveZero: boolean;
  /** Whether a sensible answer can lie below zero, so that the keyboard must have a minus. Zero itself needs none. */
  belowZero: boolean;
}

export interface Pool {
  name: string;
  questions: PoolQuestion[];
}

/** What is needed to score one answer. */
export interface TrueValue {
  id: string;
  trueValue: number;
  scale: Scale;
  spanLowest: number;
  spanHighest: number;
}

/**
 * Where questions come from. Two calls on purpose: true values are asked for only once every question is answered, and
 * then by id alone, so that no answer is ever part of a request. Both can fail.
 */
export interface QuestionSource {
  /** Whether the questions are made up for testing. The app then says so on its screens. */
  invented: boolean;
  questions(): Promise<Pool>;
  /** Takes exactly 20 different ids that the pool has, and refuses anything else. */
  trueValues(ids: readonly string[]): Promise<TrueValue[]>;
}

/** Throws unless these are 20 different ids, all known. */
export function checkIds(ids: readonly string[], known: { has(id: string): boolean }): void {
  if (ids.length !== ROUND_SIZE || new Set(ids).size !== ROUND_SIZE || !ids.every((id) => known.has(id))) {
    throw new RangeError(`True values are given for exactly ${ROUND_SIZE} different questions of the pool.`);
  }
}
