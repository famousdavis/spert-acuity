// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { createHash } from 'node:crypto';

import { checkFullPool, toServed, toServedValue } from '../assessment/pool.js';
import type { FullPool, FullQuestion } from '../assessment/questions.js';

/**
 * Reads the approved question file: one JSON object a line. Its checks are the server's own, and a few more that only a
 * file needs. No message repeats what stands in the file, because the owner reads the messages and takes the
 * assessments too. They name questions, fields and line numbers.
 */
const LOADED = ['approved', 'retired'];
/** Any other word refuses the file. A misspelt "retired" would otherwise drop a question that people still hold. */
const STATUSES = [...LOADED, 'reserve', 'rejected', 'draft'];

/** The two true values of a question may differ by rounding, and by no more than this. */
const MOST_APART = 0.01;
/** Of a real question. One invented question of 0.4.0 has three, and keeps them, or the answers given to it would change. */
const MOST_DECIMALS = 2;

/** From US to metric, by the words beside the boxes. Used to find two systems that were exchanged, never to score. */
const CONVERSIONS: Record<string, (value: number) => number> = {
  'miles > kilometers': (miles) => miles * 1.609344,
  'miles per hour > kilometers per hour': (miles) => miles * 1.609344,
  'feet > meters': (feet) => feet * 0.3048,
  'inches > millimeters': (inches) => inches * 25.4,
  'inches > centimeters': (inches) => inches * 2.54,
  'thousand acres > thousand hectares': (acres) => acres * 0.40468564,
};
const DEGREES = new Set(['degrees Fahrenheit > degrees Celsius', '°F > °C']);

type Line = { status?: unknown; id?: unknown; invented?: unknown };

/** Whether the two true values are one quantity in two units. Null if this pair of units is not known. */
function agree({ us, metric }: FullQuestion): boolean | null {
  if (us.unitBeside === metric.unitBeside) return true;
  const pair = `${us.unitBeside} > ${metric.unitBeside}`;
  // A share of a temperature means nothing, because its zero is arbitrary. Half a degree is what rounding can do.
  if (DEGREES.has(pair)) return Math.abs(((us.trueValue - 32) * 5) / 9 - metric.trueValue) <= 0.5;
  const convert = Object.hasOwn(CONVERSIONS, pair) ? CONVERSIONS[pair]! : null;
  return convert && Math.abs(convert(us.trueValue) - metric.trueValue) <= MOST_APART * Math.abs(metric.trueValue);
}

const decimalsOf = (value: number) => (String(value).split('.')[1] ?? '').length;

function fileProblems(question: FullQuestion, invented: boolean): string[] {
  const { id, us, metric } = question;
  const same = agree(question);
  const tooLong = (value: number) => !invented && decimalsOf(value) > MOST_DECIMALS;
  return [
    same === null && `${id}: this pair of units is not known to the script`,
    same === false && `${id}: the true values in us and metric are not the same quantity`,
    tooLong(us.trueValue) && `${id}: us.trueValue has more than two decimals`,
    tooLong(metric.trueValue) && `${id}: metric.trueValue has more than two decimals`,
  ].filter((problem) => typeof problem === 'string');
}

/** Each line's object, or the number of a line that is not one. JavaScript's own message would quote the line. */
function readLines(text: string): { lines: Line[]; problems: string[] } {
  const problems: string[] = [];
  const lines = text.split('\n').flatMap((line, i): Line[] => {
    if (line.trim() === '') return [];
    try {
      const value: unknown = JSON.parse(line);
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) return [value];
    } catch {
      // Told below, without the message.
    }
    problems.push(`line ${i + 1}: not one JSON object`);
    return [];
  });
  return { lines, problems };
}

export interface QuestionFile {
  pool: FullPool | null;
  problems: string[];
  /** How many questions have each status. */
  counts: Record<string, number>;
}

export function readQuestionFile(text: string): QuestionFile {
  const { lines, problems } = readLines(text);
  const counts: Record<string, number> = {};
  lines.forEach(({ status }, i) => {
    if (typeof status !== 'string' || !STATUSES.includes(status)) problems.push(`question ${i + 1}: status`);
    else counts[status] = (counts[status] ?? 0) + 1;
  });
  const loaded = lines.filter(({ status }) => LOADED.includes(status as string));
  const marks = new Set(loaded.map(({ invented }) => invented));
  // Real questions carry no such mark. Invented ones carry it on every line.
  if (marks.size > 1 || (marks.size === 1 && ![true, undefined].includes([...marks][0] as never))) {
    problems.push('invented: every line has it and says true, or none has it');
  }
  if (problems.length > 0) return { pool: null, problems, counts };
  const questions = loaded.map((line) => ({ ...line, retired: line.status === 'retired' }));
  const checked = checkFullPool({ invented: marks.has(true), questions });
  const { pool } = checked;
  const found = pool ? pool.questions.flatMap((question) => fileProblems(question, pool.invented)) : checked.problems;
  return { pool: found.length > 0 ? null : pool, problems: found, counts };
}

/** A short name for everything a pool holds, whatever the order of its questions. Nothing can be read back from it. */
export function fingerprint({ invented, questions }: FullPool): string {
  const sorted = [...questions].sort((a, b) => (a.id < b.id ? -1 : 1));
  const all = sorted.map((question) => [toServed(question), toServedValue(question)]);
  return createHash('sha256').update(JSON.stringify([invented, all])).digest('hex').slice(0, 12);
}
