// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { isValidRange } from '../scoring/ranges';
import { hasNeighbours, LISTS_PER_ROUND, type Deal } from './deal';
import { isTypable } from './numbers';
import { ROUND_SIZE, type Pool } from './questions';

export const FORMAT = 1;

export interface Answer {
  question: string;
  version: number;
  lower: number;
  upper: number;
}

/** One sitting. Questions are answered in order and none is skipped, so `answers` always fills `questions` from the front. */
export interface Round {
  questions: string[];
  /** The person's own calendar day, as YYYY-MM-DD. */
  started: string | null;
  /** Set when the person asks for the result. From then on the answers are final. */
  finished: string | null;
  answers: Answer[];
}

/**
 * Everything the app keeps about a person. It holds no score and no true value: a true value can be corrected later,
 * and the result is worked out again each time from the answers.
 */
export interface AcuityRecord {
  format: typeof FORMAT;
  pool: string;
  baseline: Round;
  mastery: Round;
  /** Lists in neither round. */
  spare: string[];
}

const NAME = /^[a-z0-9]{1,12}$/;
const isName = (value: unknown): value is string => typeof value === 'string' && NAME.test(value);

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Different names, and no more than any pool could need. */
function names(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > 200 || !value.every(isName)) return null;
  return new Set(value).size === value.length ? [...value] : null;
}

function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d\d-\d\d$/.test(value)) return false;
  const day = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value);
}

function checkAnswer(value: unknown, question: string | undefined): Answer | null {
  if (!isObject(value) || question === undefined || value.question !== question) return null;
  const { version, lower, upper } = value;
  if (!Number.isInteger(version) || (version as number) < 1 || (version as number) > 9999) return null;
  if (!isTypable(lower) || !isTypable(upper) || !isValidRange({ lower, upper })) return null;
  return { question, version: version as number, lower, upper };
}

function checkRound(value: unknown): Round | null {
  if (!isObject(value)) return null;
  const { started, finished } = value;
  const questions = names(value.questions);
  if (questions?.length !== ROUND_SIZE || !Array.isArray(value.answers)) return null;
  const answers = value.answers.map((answer, i) => checkAnswer(answer, questions[i]));
  if (!answers.every((answer) => answer !== null)) return null;
  if (!(started === null || isDay(started)) || !(finished === null || isDay(finished))) return null;
  // The two dates are not compared: someone who flies west can finish on an earlier day than they started.
  if (started === null && (finished !== null || answers.length > 0)) return null;
  if (finished !== null && answers.length !== ROUND_SIZE) return null;
  return { questions, started, finished, answers };
}

/**
 * Checks a record from storage or from a code, which anybody can write. Gives a clean copy, with nothing in it that
 * was not checked, or null. `fitsPool` then checks it against the questions.
 */
export function checkRecord(value: unknown): AcuityRecord | null {
  if (!isObject(value) || value.format !== FORMAT || !isName(value.pool)) return null;
  const baseline = checkRound(value.baseline);
  const mastery = checkRound(value.mastery);
  const spare = names(value.spare);
  if (!baseline || !mastery || !spare) return null;
  // This version of the app has no second round, so no record of its making has started one.
  if (baseline.started === null || mastery.started !== null) return null;
  return { format: FORMAT, pool: value.pool, baseline, mastery, spare };
}

/** Whether the record's deal is one this pool could have given: ten whole lists in each round, each list in one place, none left out. */
export function fitsPool(record: AcuityRecord, pool: Pool): boolean {
  const listOf = new Map(pool.questions.map(({ id, list }) => [id, list]));
  const rounds = [record.baseline, record.mastery].map(({ questions }) => questions.map((id) => listOf.get(id)));
  const inRounds = rounds.map((lists) => [...new Set(lists)]);
  const dealt = [...inRounds.flat(), ...record.spare];
  return (
    record.pool === pool.name &&
    !rounds.some((lists) => lists.includes(undefined) || hasNeighbours(lists)) &&
    inRounds.every((lists) => lists.length === LISTS_PER_ROUND) &&
    dealt.length === new Set(dealt).size &&
    dealt.length === new Set(listOf.values()).size &&
    dealt.every((list) => pool.questions.some((question) => question.list === list))
  );
}

export function newRecord(pool: string, deal: Deal, today: string): AcuityRecord {
  const round = (questions: string[], started: string | null): Round => ({ questions, started, finished: null, answers: [] });
  return {
    format: FORMAT,
    pool,
    baseline: round(deal.baseline, today),
    mastery: round(deal.mastery, null),
    spare: deal.spare,
  };
}

/** Two records with the same key come from one deal. Tabs compare it before one writes over the other. */
export function dealKey({ pool, baseline, mastery }: AcuityRecord): string {
  return [pool, ...baseline.questions, ...mastery.questions].join(' ');
}

/** The record with one Baseline answer given or changed, or null if it may not be. */
export function withAnswer(record: AcuityRecord, answer: Answer): AcuityRecord | null {
  const { questions, answers, finished } = record.baseline;
  const at = questions.indexOf(answer.question);
  if (finished !== null || at < 0 || at > answers.length) return null;
  const next = [...answers];
  next[at] = answer;
  return { ...record, baseline: { ...record.baseline, answers: next } };
}

/** The record with its Baseline final, or null if a question has no answer or it is final already. */
export function withFinish(record: AcuityRecord, today: string): AcuityRecord | null {
  if (record.baseline.finished !== null || record.baseline.answers.length < ROUND_SIZE) return null;
  return { ...record, baseline: { ...record.baseline, finished: today } };
}

/** What stands in the boxes of questions not yet answered, or changed and not yet answered again. By question id. */
export type Typing = Record<string, readonly [low: string, high: string]>;

/** Reads stored typing. Anything that is not two short texts under a question's id is dropped. */
export function checkTyping(value: unknown): Typing {
  if (!isObject(value)) return {};
  const good = Object.entries(value).filter(
    ([id, texts]) => isName(id) && Array.isArray(texts) && texts.length === 2 && texts.every((text) => typeof text === 'string'),
  );
  return Object.fromEntries(good) as Typing;
}

/**
 * Where to carry on: the first question with no answer, or with something typed that is not an answer yet. 20 means
 * that nothing is open. Going on from there passes every open question, so nothing typed is left behind unseen.
 */
export function carryOnAt({ baseline }: AcuityRecord, typing: Typing): number {
  const open = baseline.questions.findIndex((id, i) => i >= baseline.answers.length || Object.hasOwn(typing, id));
  return open < 0 ? ROUND_SIZE : open;
}

/** Today in the person's own calendar, as YYYY-MM-DD. */
export function today(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}
