// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * What a pool must be. The server, the browser and the scripts all check with this. Vercel runs the server's files as
 * plain modules, so every import that stays after compiling has its ".js".
 */
import { isValidQuestion } from '../scoring/ranges.js';
import { isTypable } from './digits.js';
import {
  ROUND_SIZE,
  UNITS,
  type Figures,
  type FullPool,
  type FullQuestion,
  type Look,
  type Pool,
  type ServedQuestion,
  type ServedValue,
} from './questions.js';

/** Both rounds need this many topics of two questions. */
export const LEAST_TOPICS = ROUND_SIZE;
/** No pool needs more questions than this, and a reply that claims to is not one. */
const MOST_QUESTIONS = 400;

type Check = (value: unknown) => boolean;
type Checks<T> = { [Key in keyof T]: Check };

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isFlag: Check = (value) => typeof value === 'boolean';
const isText: Check = (value) => typeof value === 'string' && value !== '' && value.trim() === value;

/** Real questions are r001 and so on, and invented ones t01a. So an answer to one can never meet the other's true value. */
const REAL_ID = /^r\d{3}$/;
const INVENTED_ID = /^t\d\d[a-z]$/;
const isId = (value: unknown): value is string =>
  typeof value === 'string' && (REAL_ID.test(value) || INVENTED_ID.test(value));

const ASKED: Checks<Omit<ServedQuestion, 'us' | 'metric'>> = {
  id: isId,
  version: (value) => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 9999,
  topic: (value) => typeof value === 'string' && /^t\d\d$/.test(value),
  words: isText,
  retired: isFlag,
  separators: isFlag,
};
const SCALED = { scale: (value: unknown) => value === 'linear' || value === 'ratio' };
const LOOK: Checks<Look> = {
  unitBeside: isText,
  unitAfter: (value) => value === '' || isText(value),
  aboveZero: isFlag,
  belowZero: isFlag,
  decimals: isFlag,
};
const FIGURES: Checks<Figures> = { trueValue: isTypable, spanLowest: isTypable, spanHighest: isTypable };

/**
 * Copies the named fields and nothing else, and notes the name of each that is wrong. What is wrong is never repeated:
 * the owner takes the assessments too, and must not be shown a true value by a refusal.
 */
function take<T extends object>(from: unknown, checks: Checks<T>, at: string, wrong: string[]): T {
  const fields = isObject(from) ? from : {};
  const taken = Object.entries<Check>(checks).map(([name, holds]) => {
    if (!Object.hasOwn(fields, name) || !holds(fields[name])) wrong.push(`${at}${name}`);
    return [name, fields[name]];
  });
  return Object.fromEntries(taken) as T;
}

/** A question with both unit systems. `own` and `sided` say which fields are wanted. */
function takeQuestion<T>(from: unknown, own: object, sided: object, at: string, wrong: string[]): T {
  const fields = isObject(from) ? from : {};
  const sides = UNITS.map((units) => [units, take(fields[units], sided as Checks<object>, `${at}${units}.`, wrong)]);
  return { ...take(fields, own as Checks<object>, at, wrong), ...Object.fromEntries(sides) } as T;
}

/** What to call a question in a message: its id, if it has a good one. */
function nameOf(from: unknown, index: number): string {
  return isObject(from) && isId(from.id) ? from.id : `question ${index + 1}`;
}

/** What must hold between the fields of one unit system. */
function sideProblems(scale: FullQuestion['scale'], side: Look & Figures): string[] {
  const { trueValue, spanLowest, aboveZero, belowZero, decimals } = side;
  return [
    !isValidQuestion({ scale, ...side }) && 'the true value, span and scale do not go together',
    aboveZero && belowZero && 'aboveZero and belowZero are both true',
    aboveZero && spanLowest <= 0 && 'aboveZero, but the span reaches zero',
    !belowZero && spanLowest < 0 && 'the span goes below zero, but belowZero is false',
    !decimals && !Number.isInteger(trueValue) && 'the true value has decimals, but decimals is false',
  ].filter((problem) => problem !== false);
}

const SAME: (keyof (Look & Figures))[] = [...Object.keys(LOOK), ...Object.keys(FIGURES)] as never;

/** What must hold within one question. */
function questionProblems({ id, scale, us, metric }: FullQuestion): string[] {
  const inUnits = UNITS.flatMap((units) =>
    sideProblems(scale, { us, metric }[units]).map((problem) => `${id}: ${units}: ${problem}`),
  );
  const differs = us.unitBeside === metric.unitBeside && SAME.some((field) => us[field] !== metric[field]);
  return differs ? [...inUnits, `${id}: the unit is the same in us and metric, but something else is not`] : inUnits;
}

const repeated = (values: string[]) => new Set(values.filter((value, i) => values.indexOf(value) < i));

/** What must hold between the questions of a pool. */
function setProblems({ invented, questions }: Pool | FullPool): string[] {
  const form = invented ? INVENTED_ID : REAL_ID;
  const ids = repeated(questions.map(({ id }) => id));
  const words = repeated(questions.map((question) => question.words));
  const topics = new Map(questions.map(({ topic }) => [topic, 0]));
  for (const { topic, retired } of questions) if (!retired) topics.set(topic, topics.get(topic)! + 1);
  const whole = [...topics.values()].filter((count) => count === 2).length;
  return [
    ...questions.filter(({ id }) => !form.test(id)).map(({ id }) => `${id}: the id is not of this kind of pool`),
    ...[...ids].map((id) => `${id}: the id is used twice`),
    ...questions.filter((question) => words.has(question.words)).map(({ id }) => `${id}: the words are used twice`),
    ...[...topics]
      .filter(([, count]) => count !== 0 && count !== 2)
      .map(([topic, count]) => `${topic}: ${count} questions are in use, and a topic needs two or none`),
    ...(whole < LEAST_TOPICS ? [`${whole} topics have two questions in use, and ${LEAST_TOPICS} are needed`] : []),
  ];
}

/** Takes a pool of either kind. Anything wrong with a field is told before anything else is looked at. */
function takePool<T extends ServedQuestion>(value: unknown, own: object, sided: object, each: (question: T) => string[]) {
  const from = isObject(value) ? value : {};
  const list: unknown[] = Array.isArray(from.questions) ? from.questions : [];
  const wrong: string[] = [];
  const { invented } = take(from, { invented: isFlag } as Checks<{ invented: boolean }>, '', wrong);
  if (list.length === 0 || list.length > MOST_QUESTIONS) wrong.push('questions');
  const questions = list
    .slice(0, MOST_QUESTIONS)
    .map((question, i) => takeQuestion<T>(question, own, sided, `${nameOf(question, i)}: `, wrong));
  const pool = { invented, questions };
  return { pool, problems: wrong.length > 0 ? wrong : [...questions.flatMap(each), ...setProblems(pool)] };
}

/** A pool is taken whole or not at all. `problems` name questions and fields, and never what stands in them. */
export function checkFullPool(value: unknown): { pool: FullPool | null; problems: string[] } {
  const { pool, problems } = takePool<FullQuestion>(value, { ...ASKED, ...SCALED }, { ...LOOK, ...FIGURES }, questionProblems);
  return { pool: problems.length > 0 ? null : pool, problems };
}

/** The server's reply to the first call, or null if it is anything else. */
export function checkPool(value: unknown): Pool | null {
  const { pool, problems } = takePool<ServedQuestion>(value, ASKED, LOOK, () => []);
  return problems.length > 0 ? null : pool;
}

/** The server's reply to the second call, or null if it is not the true values of just these questions. */
export function checkTrueValues(value: unknown, ids: readonly string[]): ServedValue[] | null {
  if (!Array.isArray(value) || value.length !== ids.length) return null;
  const wrong: string[] = [];
  const values = value.map((one) => takeQuestion<ServedValue>(one, { id: isId, ...SCALED }, FIGURES, '', wrong));
  const valid = values.every(({ scale, us, metric }) => [us, metric].every((side) => isValidQuestion({ scale, ...side })));
  const came = new Set(values.map(({ id }) => id));
  return wrong.length === 0 && valid && came.size === ids.length && ids.every((id) => came.has(id)) ? values : null;
}

/** Twenty different ids, whatever they name. */
export function areTwentyIds(value: unknown): value is string[] {
  return Array.isArray(value) && value.length === ROUND_SIZE && value.every(isId) && new Set(value).size === ROUND_SIZE;
}

/** A question without its true value, its spans and its scale. Every field is named, so that a new one cannot slip out. */
export function toServed(question: FullQuestion): ServedQuestion {
  return takeQuestion<ServedQuestion>(question, ASKED, LOOK, '', []);
}
export function toServedValue(question: FullQuestion): ServedValue {
  return takeQuestion<ServedValue>(question, { id: isId, ...SCALED }, FIGURES, '', []);
}
