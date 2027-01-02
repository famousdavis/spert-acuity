// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { isValidRange } from '../scoring/ranges';
import { hasNeighbours, TOPICS_PER_ROUND, type Deal } from './deal';
import { isTypable } from './digits';
import { ROUND_SIZE, UNITS, type Pool, type Units } from './questions';

export const FORMAT = 2;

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

/** How sure a person is of one of their ranges on a second look: a place in the list of answers, from 1 to 8. */
export interface Look {
  question: string;
  sure: number;
}
const LOOKS = 3;
const MOST_SURE = 8;

/** What Awareness adds. This version of the app has no Awareness: it checks these and carries them. */
export interface Awareness {
  /** How many of their ranges the person thinks hold the true value. */
  guess: number | null;
  looks: Look[];
  finished: string | null;
}

/**
 * Everything the app keeps about a person. It holds no score and no true value: a true value can be corrected later,
 * and the result is worked out again each time from the answers.
 */
export interface AcuityRecord {
  format: typeof FORMAT;
  /** Chosen once, before the first answer, for both rounds. */
  units: Units;
  baseline: Round;
  awareness: Awareness;
  mastery: Round;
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

const NO_AWARENESS: Awareness = { guess: null, looks: [], finished: null };

const isWithin = (value: unknown, least: number, most: number): value is number =>
  Number.isInteger(value) && (value as number) >= least && (value as number) <= most;

function checkLooks(value: unknown, baseline: Round): Look[] | null {
  if (!Array.isArray(value) || (value.length !== 0 && value.length !== LOOKS)) return null;
  const looks = value.map((look: unknown) => {
    if (!isObject(look) || !baseline.questions.includes(look.question as string)) return null;
    return isWithin(look.sure, 1, MOST_SURE) ? { question: look.question as string, sure: look.sure } : null;
  });
  const different = new Set(looks.map((look) => look?.question)).size === looks.length;
  return different && looks.every((look) => look !== null) ? looks : null;
}

/** The guess comes after the last answer, the second look after the guess, and the end after both. */
function checkAwareness(value: unknown, baseline: Round): Awareness | null {
  if (!isObject(value)) return null;
  const { guess, finished } = value;
  const looks = checkLooks(value.looks, baseline);
  if (!looks || !(guess === null || isWithin(guess, 0, ROUND_SIZE)) || !(finished === null || isDay(finished))) return null;
  if (guess !== null && baseline.finished === null) return null;
  if (looks.length > 0 && guess === null) return null;
  return finished !== null && looks.length === 0 ? null : { guess, looks, finished };
}

const isUnits = (value: unknown): value is Units => UNITS.includes(value as Units);

/**
 * A record of 0.4.0. It had no choice of units: everything was asked in the US ones. It also named its pool and the
 * lists in neither round, which say nothing that its questions do not.
 */
function fromFormat1({ baseline, mastery }: Record<string, unknown>): Record<string, unknown> {
  const begun = isObject(mastery) && mastery.started !== null;
  return { format: FORMAT, units: 'us', baseline, awareness: NO_AWARENESS, mastery: begun ? null : mastery };
}

/**
 * Checks a record from storage or from a code, which anybody can write. Gives a clean copy, with nothing in it that
 * was not checked, or null. `fitsPool` then checks it against the questions.
 */
export function checkRecord(value: unknown): AcuityRecord | null {
  if (!isObject(value)) return null;
  const record = value.format === 1 ? fromFormat1(value) : value;
  if (record.format !== FORMAT || !isUnits(record.units)) return null;
  const baseline = checkRound(record.baseline);
  const mastery = checkRound(record.mastery);
  if (baseline?.started == null || !mastery) return null;
  const awareness = checkAwareness(record.awareness, baseline);
  if (!awareness || (mastery.started !== null && baseline.finished === null)) return null;
  return { format: FORMAT, units: record.units, baseline, awareness, mastery };
}

/**
 * Whether the record's deal is one this pool could have given, now or earlier: ten whole topics in each round, and none
 * in both. The pool may have gained topics since and retired questions, but it still has every question of the record.
 */
export function fitsPool({ baseline, mastery }: AcuityRecord, pool: Pool): boolean {
  const topicOf = new Map(pool.questions.map(({ id, topic }) => [id, topic]));
  const rounds = [baseline, mastery].map(({ questions }) => questions.map((id) => topicOf.get(id)));
  const inRounds = rounds.map((topics) => [...new Set(topics)]);
  return (
    !rounds.some((topics) => topics.includes(undefined) || hasNeighbours(topics)) &&
    inRounds.every((topics) => topics.length === TOPICS_PER_ROUND) &&
    rounds.every((topics) => topics.every((topic) => topics.filter((one) => one === topic).length === 2)) &&
    new Set(inRounds.flat()).size === 2 * TOPICS_PER_ROUND
  );
}

export function newRecord(units: Units, deal: Deal, today: string): AcuityRecord {
  const round = (questions: string[], started: string | null): Round => ({ questions, started, finished: null, answers: [] });
  return {
    format: FORMAT,
    units,
    baseline: round(deal.baseline, today),
    awareness: NO_AWARENESS,
    mastery: round(deal.mastery, null),
  };
}

/**
 * Two records with the same key come from one deal, in the same units. Tabs compare it before one writes over the other,
 * so no tab can give answers in other units than the record's.
 */
export function dealKey({ units, baseline, mastery }: AcuityRecord): string {
  return [units, ...baseline.questions, ...mastery.questions].join(' ');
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
