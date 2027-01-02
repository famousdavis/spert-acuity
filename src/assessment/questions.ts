// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Scale } from '../scoring/ranges';

/** An assessment asks this many questions. */
export const ROUND_SIZE = 20;

/** A person chooses one before the first question, and keeps it through both rounds. */
export const UNITS = ['metric', 'us'] as const;
export type Units = (typeof UNITS)[number];

/** How a question is asked in one of the two unit systems. */
export interface Look {
  /** The unit as it stands beside the boxes: "year". */
  unitBeside: string;
  /** The unit as it follows a number, or nothing: a year is "1850", not "1850 year". */
  unitAfter: string;
  /** Whether an answer of zero or less makes no sense. */
  aboveZero: boolean;
  /** Whether a sensible answer can lie below zero, so that the keyboard must have a minus. Zero itself needs none. */
  belowZero: boolean;
  /** Whether a sensible answer may need a decimal. */
  decimals: boolean;
}

/** What is needed to score an answer in one of the two unit systems. */
export interface Figures {
  trueValue: number;
  spanLowest: number;
  spanHighest: number;
}

interface Asked {
  /** Never used for another question, in any pool. */
  id: string;
  /** Goes up by one whenever the true value is corrected. A question whose words change is a new question. */
  version: number;
  /** Questions about the same kind of thing share a topic, and a person never meets one topic in both rounds. */
  topic: string;
  words: string;
  /** It is dealt to nobody any more, and still served to those who have it. */
  retired: boolean;
  /** Whether numbers take a thousands separator. Years do not. */
  separators: boolean;
}

/** A question as the browser first gets it: without its true value, and without the span and scale that hint at it. */
export type ServedQuestion = Asked & Record<Units, Look>;

/** What the browser gets once every question is answered. In both systems: asking for one would tell which was chosen. */
export type ServedValue = { id: string; scale: Scale } & Record<Units, Figures>;

/** A question with everything in it. Only the server holds these. */
export type FullQuestion = Asked & { scale: Scale } & Record<Units, Look & Figures>;

interface PoolOf<Question> {
  /** Whether the questions are made up for testing. The app then says so on its screens. */
  invented: boolean;
  questions: Question[];
}
export type Pool = PoolOf<ServedQuestion>;
export type FullPool = PoolOf<FullQuestion>;

/** A question in the units of the person who is asked. */
export type Question = Asked & Look;
/** What is needed to score one answer, in the units of the person who gave it. */
export type TrueValue = { id: string; scale: Scale } & Figures;

/** The only two places where one unit system is picked. Nothing in the app converts a number. */
export function questionIn(units: Units, { us, metric, ...asked }: ServedQuestion): Question {
  return { ...asked, ...{ us, metric }[units] };
}
export function trueValueIn(units: Units, { id, scale, us, metric }: ServedValue): TrueValue {
  return { id, scale, ...{ us, metric }[units] };
}

/**
 * Where questions come from. Two calls on purpose: true values are asked for only once every question is answered, and
 * then by id alone, so that no answer and no choice is ever part of a request. Both can fail.
 */
export interface QuestionSource {
  questions(): Promise<Pool>;
  /** Takes exactly 20 different ids that the pool has, and refuses anything else. */
  trueValues(ids: readonly string[]): Promise<ServedValue[]>;
}
