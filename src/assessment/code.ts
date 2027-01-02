// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { checkRecord, FORMAT, type AcuityRecord, type Answer, type Look, type Round } from './record';

/**
 * The code is the record in one line of letters and digits, so that a double tap selects all of it and no chat program
 * takes part of it for formatting. Names and numbers use small letters and digits; the capitals are its punctuation:
 *
 *   ACU2 Z units Z the Baseline Z guess Z second looks Z Awareness finished Z Mastery Z check
 *
 * where a round is: started Z finished Z ids Z answers. X stands between items and V between the parts of one. In a
 * number, p is the decimal point and m the minus.
 * It is a description of the answers, not a secret, and its owner can change it. Nothing should be gated on it.
 */
const START = `ACU${FORMAT}`;
const CHECK_LENGTH = 8;

/** A full Baseline is about 500 characters, everything is about 900, and under 1,800 with the longest numbers. */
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

const writeRound = ({ started, finished, questions, answers }: Round) => [
  writeDay(started),
  writeDay(finished),
  questions.join('X'),
  answers.map(writeAnswer).join('X'),
];
function readRound([started = '', finished = '', ids, answers]: string[]) {
  const questions = readList(ids);
  return {
    questions,
    started: readDay(started),
    finished: readDay(finished),
    answers: readList(answers).map((answer, i) => readAnswer(answer, questions[i])),
  };
}

const writeLook = ({ question, sure }: Look) => `${question}V${sure}`;
function readLook(text: string) {
  const [question, sure] = text.split('V');
  return { question, sure: Number(sure) };
}

/** Closes each section with a Z, and adds the check. */
function seal(sections: (string | number)[]): string {
  const body = sections.map((section) => `${section}Z`).join('');
  return body + check(body);
}

export function writeCode({ units, baseline, awareness, mastery }: AcuityRecord): string {
  const { guess, looks, finished } = awareness;
  const middle = [guess ?? '', looks.map(writeLook).join('X'), writeDay(finished)];
  return seal([START, units, ...writeRound(baseline), ...middle, ...writeRound(mastery)]);
}

/**
 * What 0.4.0 wrote: ACU1 Z pool Z started Z finished Z baseline ids Z mastery ids Z spare lists Z answers Z check. Its
 * pool and spare lists are not kept, so they are passed through for the comparison with the code that was read.
 */
function writeFormat1({ baseline, mastery }: AcuityRecord, pool: string, spare: string): string {
  const [started, finished, ids, answers] = writeRound(baseline) as [string, string, string, string];
  return seal(['ACU1', pool, started, finished, ids, mastery.questions.join('X'), spare, answers]);
}

/** Splits a code into its record and the one way that record is written. Null if the record is not a good one. */
function open(code: string): { record: AcuityRecord; written: string } | null {
  const sections = code.split('Z');
  if (code.startsWith(START)) {
    const [, units, a = '', b = '', c = '', d = '', guess = '', looks, finished = '', ...rest] = sections;
    const awareness = {
      guess: guess === '' ? null : Number(guess),
      looks: readList(looks).map(readLook),
      finished: readDay(finished),
    };
    const baseline = readRound([a, b, c, d]);
    const record = checkRecord({ format: FORMAT, units, baseline, awareness, mastery: readRound(rest) });
    return record && { record, written: writeCode(record) };
  }
  const [, pool = '', started = '', finished = '', ids = '', mastery = '', spare = '', answers = ''] = sections;
  const baseline = readRound([started, finished, ids, answers]);
  const record = checkRecord({ format: 1, baseline, mastery: readRound(['', '', mastery, '']) });
  return record && { record, written: writeFormat1(record, pool, spare) };
}

/** How every code begins, of this version or another. */
const ANY_START = /ACU\d+Z/g;
/** A whole code: its sections, each closed by a Z, and then the check, whose length is known. */
const WHOLE = new RegExp(`(?:${START}Z(?:[^Z]*Z){12}|ACU1Z(?:[^Z]*Z){7})[0-9a-f]{${CHECK_LENGTH}}`, 'g');

/**
 * Finds the code in what a person pasted: a link, a mail with words and ">" round it, or the code alone. Everything in a
 * code is a letter or a digit, so whatever else stands in it came from copying. The same code twice counts as one. Null
 * if there is none, or if there are two that differ, or a part of another.
 */
function find(text: string): string | null {
  const letters = text.replace(/[^0-9A-Za-z]/g, '');
  const whole = letters.match(WHOLE) ?? [];
  const begun = letters.match(ANY_START)?.length ?? 0;
  return whole.length === begun && new Set(whole).size === 1 ? whole[0]! : null;
}

/** Reads a code from anywhere, of this version or of 0.4.0. Gives the record it holds, checked field by field, or null. */
export function readCode(text: string): AcuityRecord | null {
  if (text.length > 10 * MOST_CHARACTERS) return null;
  const code = find(text);
  if (code === null || code.length > MOST_CHARACTERS) return null;
  if (check(code.slice(0, -CHECK_LENGTH)) !== code.slice(-CHECK_LENGTH)) return null;
  const opened = open(code);
  // A record has one spelling, and every other way to write it is refused.
  return opened?.written === code ? opened.record : null;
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
