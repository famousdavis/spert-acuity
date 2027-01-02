// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { checkRecord, FORMAT, type AcuityRecord, type Answer } from './record';

/**
 * The code is the record in one line of letters and digits, so that a double tap selects all of it and no chat program
 * takes part of it for formatting. Names and numbers use small letters and digits; the capitals are its punctuation:
 *
 *   ACU1 Z pool Z started Z finished Z baseline ids Z mastery ids Z spare lists Z answers Z check
 *
 * X stands between items and V between the parts of an answer. In a number, p is the decimal point and m the minus.
 * It is a description of the answers, not a secret, and its owner can change it. Nothing should be gated on it.
 */
const START = `ACU${FORMAT}`;
const CHECK_LENGTH = 8;

/** A full Baseline is about 500 characters, and under 1,100 with the longest numbers. */
const MOST_CHARACTERS = 4000;

/** In a link, the code follows this. A browser does not send what comes after "#" to the server. */
const IN_ADDRESS = '#code=';

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let crc = n;
  for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  return crc;
});

/** CRC-32. It catches every change that stays within four neighbouring characters, and nearly all others. */
function check(text: string): string {
  let crc = 0xffffffff;
  for (let i = 0; i < text.length; i += 1) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ text.charCodeAt(i)) & 0xff]!;
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(CHECK_LENGTH, '0');
}

const writeDay = (day: string | null) => (day ?? '').replaceAll('-', '');
const readDay = (text: string) => (text === '' ? null : `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6)}`);
const writeNumber = (value: number) => String(value).replace('-', 'm').replace('.', 'p');
const readNumber = (text: string | undefined) => Number((text ?? '').replace('m', '-').replace('p', '.') || NaN);
const readList = (text: string | undefined) => (text ? text.split('X') : []);

const writeAnswer = ({ version, lower, upper }: Answer) => [version, writeNumber(lower), writeNumber(upper)].join('V');
function readAnswer(text: string, question: string | undefined) {
  const [version, lower, upper] = text.split('V');
  return { question, version: Number(version), lower: readNumber(lower), upper: readNumber(upper) };
}

export function writeCode({ pool, baseline, mastery, spare }: AcuityRecord): string {
  const body = [
    START,
    pool,
    writeDay(baseline.started),
    writeDay(baseline.finished),
    baseline.questions.join('X'),
    mastery.questions.join('X'),
    spare.join('X'),
    baseline.answers.map(writeAnswer).join('X'),
    '',
  ].join('Z');
  return body + check(body);
}

/** How every code begins, of this version or another. */
const ANY_START = /ACU\d+Z/g;
/** A whole code of this version: eight sections, each closed by a Z, and then the check, whose length is known. */
const WHOLE = new RegExp(`${START}Z(?:[^Z]*Z){7}[0-9a-f]{${CHECK_LENGTH}}`);

/**
 * Finds the code in what a person pasted: a link, a mail with words and ">" round it, or the code alone. Everything in a
 * code is a letter or a digit, so whatever else stands in it came from copying. Null if there is none, or more than one.
 */
function find(text: string): string | null {
  const letters = text.replace(/[^0-9A-Za-z]/g, '');
  if (letters.match(ANY_START)?.length !== 1) return null;
  return WHOLE.exec(letters)?.[0] ?? null;
}

/** Reads a code from anywhere. Gives the record it holds, checked field by field, or null. */
export function readCode(text: string): AcuityRecord | null {
  if (text.length > 10 * MOST_CHARACTERS) return null;
  const code = find(text);
  if (code === null || code.length > MOST_CHARACTERS) return null;
  if (check(code.slice(0, -CHECK_LENGTH)) !== code.slice(-CHECK_LENGTH)) return null;
  const [, pool, started = '', finished = '', baseline, mastery, spare, answers] = code.split('Z');
  const questions = readList(baseline);
  const record = checkRecord({
    format: FORMAT,
    pool,
    baseline: {
      questions,
      started: readDay(started),
      finished: readDay(finished),
      answers: readList(answers).map((answer, i) => readAnswer(answer, questions[i])),
    },
    mastery: { questions: readList(mastery), started: null, finished: null, answers: [] },
    spare: readList(spare),
  });
  // A record has one spelling, and every other way to write it is refused.
  return record && writeCode(record) === code ? record : null;
}

export function linkTo(code: string, { origin, pathname }: Pick<Location, 'origin' | 'pathname'>): string {
  return `${origin}${pathname}${IN_ADDRESS}${code}`;
}

/** Takes the code out of the address, so that a copied address or a reload does not carry it on. Null if there is none. */
export function takeCodeFromAddress(): string | null {
  const { hash, pathname, search } = window.location;
  if (!hash.startsWith(IN_ADDRESS)) return null;
  window.history.replaceState(window.history.state, '', pathname + search);
  return hash.slice(IN_ADDRESS.length);
}
