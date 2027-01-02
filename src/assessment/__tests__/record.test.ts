// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { carryOnAt, checkRecord, checkTyping, dealKey, fitsPool, today, withAnswer, withFinish } from '../record';
import { pool, recordWith, seeded } from './records';

const random = seeded(7);
const half = recordWith(7, random);
const full = recordWith(20, random);
const copy = (record: unknown) => JSON.parse(JSON.stringify(record));

/** The record with one thing in it changed, as somebody else might have written it. */
function spoiled(record: unknown, path: (string | number)[], value: unknown): unknown {
  const out = copy(record);
  const last = path.at(-1)!;
  const holder = path.slice(0, -1).reduce((at, key) => at[key], out);
  holder[last] = value;
  return out;
}

describe('checking a record', () => {
  it.each([0, 1, 7, 19, 20])('takes one with %i answers as it is', (answered) => {
    const record = recordWith(answered, random);
    expect(checkRecord(copy(record))).toEqual(record);
    expect(fitsPool(record, pool)).toBe(true);
  });

  it('takes one whose last answer is given but whose result is not yet asked for', () => {
    const record = recordWith(20, random, false);
    expect(checkRecord(copy(record))).toEqual(record);
  });

  it('takes one finished on an earlier day than it was started, by flying west', () => {
    expect(checkRecord(spoiled(full, ['baseline', 'finished'], '2027-01-11'))).not.toBeNull();
  });

  const answer = full.baseline.answers[3]!;
  it.each<[string, (string | number)[], unknown]>([
    ['a newer format', ['format'], 2],
    ['the format as text', ['format'], '1'],
    ['no pool name', ['pool'], null],
    ['markup for a pool name', ['pool'], '<b>x</b>'],
    ['no Baseline', ['baseline'], null],
    ['no Mastery', ['mastery'], 'x'],
    ['spare lists that are not a list', ['spare'], { length: 4 }],
    ['a spare list twice', ['spare'], ['t01', 't01']],
    ['endless spare lists', ['spare'], Array.from({ length: 201 }, (_, i) => `s${i}`)],
    ['19 questions', ['mastery', 'questions'], full.mastery.questions.slice(1)],
    ['a question twice', ['mastery', 'questions', 0], full.mastery.questions[1]],
    ['__proto__ for a question', ['mastery', 'questions', 0], '__proto__'],
    ['a capital in an id', ['mastery', 'questions', 0], 'T01A'],
    ['an endless id', ['mastery', 'questions', 0], 'a'.repeat(13)],
    ['answers that are not a list', ['baseline', 'answers'], {}],
    ['an answer that is null', ['baseline', 'answers', 3], null],
    ['an answer to another question', ['baseline', 'answers', 3], { ...answer, question: full.baseline.questions[4] }],
    ['a 21st answer', ['baseline', 'answers', 20], answer],
    ['version 0', ['baseline', 'answers', 3, 'version'], 0],
    ['version 1.5', ['baseline', 'answers', 3, 'version'], 1.5],
    ['version 10000', ['baseline', 'answers', 3, 'version'], 10000],
    ['the version as text', ['baseline', 'answers', 3, 'version'], '1'],
    ['a null for a number', ['baseline', 'answers', 3, 'lower'], null],
    ['text for a number', ['baseline', 'answers', 3, 'lower'], '5'],
    ['a number nobody can type', ['baseline', 'answers', 3, 'upper'], 1e300],
    ['a low above its high', ['baseline', 'answers', 3], { ...answer, lower: 9, upper: 8 }],
    ['a day that does not exist', ['baseline', 'started'], '2027-02-30'],
    ['a month that does not exist', ['baseline', 'started'], '2027-13-01'],
    ['markup for a day', ['baseline', 'finished'], '<img src=x>'],
    ['a number for a day', ['baseline', 'finished'], 20270113],
    ['answers but no start', ['baseline', 'started'], null],
    ['a Mastery already begun', ['mastery', 'started'], '2027-01-20'],
    ['a finish without a start', ['mastery', 'finished'], '2027-01-20'],
  ])('refuses %s', (_, path, value) => {
    expect(checkRecord(spoiled(full, path, value))).toBeNull();
  });

  it('refuses NaN and infinity, which JSON cannot carry but a code could', () => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      const record = copy(full);
      record.baseline.answers[3].upper = bad;
      expect(checkRecord(record)).toBeNull();
    }
  });

  it('refuses a finish with a question open, and a Baseline that never started', () => {
    expect(checkRecord(spoiled(half, ['baseline', 'finished'], '2027-01-13'))).toBeNull();
    expect(checkRecord(spoiled(recordWith(0, random), ['baseline', 'started'], null))).toBeNull();
  });

  it.each([null, undefined, 5, 'text', [], {}])('refuses %j', (value) => {
    expect(checkRecord(value)).toBeNull();
  });

  it('gives a copy with nothing in it that was not checked', () => {
    const extra = { ...copy(full), score: 30, baseline: { ...copy(full.baseline), verdict: 'too narrow' } };
    expect(checkRecord(extra)).toEqual(full);
  });
});

describe('fitting the pool', () => {
  const swap = (path: (string | number)[], value: unknown) => fitsPool(spoiled(full, path, value) as typeof full, pool);
  const { baseline, mastery, spare } = full;

  it('refuses another pool, an unknown question and an unknown or missing list', () => {
    expect(swap(['pool'], 'other1')).toBe(false);
    expect(swap(['mastery', 'questions', 0], 't99a')).toBe(false);
    expect(swap(['spare', 0], 't99')).toBe(false);
    expect(swap(['spare'], spare.slice(1))).toBe(false);
  });

  it('refuses a list in both rounds', () => {
    const [one, two] = [baseline.questions, [...mastery.questions]];
    const at = two.findIndex((id, i) => i > 0 && id.slice(0, 3) !== one[0]!.slice(0, 3));
    two[at] = one.find((id) => !two.includes(id))!;
    expect(swap(['mastery', 'questions'], two)).toBe(false);
  });

  it('refuses a round that is not ten whole lists', () => {
    // Two lists are halved: each round gets one question of both, and every question still has one place.
    const [one, two] = [[...baseline.questions], [...mastery.questions]];
    const nowhereNear = (ids: string[], at: number, id: string) =>
      [ids[at - 1], ids[at + 1]].every((other) => other?.slice(0, 3) !== id.slice(0, 3));
    const pair = one.flatMap((a, i) => two.map((b, j) => [i, j, a, b] as const))
      .find(([i, j, a, b]) => nowhereNear(one, i, b) && nowhereNear(two, j, a))!;
    [one[pair[0]], two[pair[1]]] = [pair[3], pair[2]];
    expect(new Set([...one, ...two]).size).toBe(40);
    const halved = { ...full, baseline: { ...baseline, questions: one }, mastery: { ...mastery, questions: two } };
    expect(fitsPool(halved, pool)).toBe(false);
    // And the same inside one round, where no list is in both: a spare list takes the place of two halves.
    const [x, y] = [baseline.questions[0]!.slice(0, 3), baseline.questions.find((id) => !id.startsWith(baseline.questions[0]!.slice(0, 3)))!.slice(0, 3)];
    expect(x).not.toBe(y);
    const halves = baseline.questions.map((id) => (id === `${x}a` ? `${spare[0]}a` : id === `${y}a` ? `${spare[1]}a` : id));
    const inside = { ...full, baseline: { ...baseline, questions: halves }, spare: spare.slice(2) };
    expect(new Set(halves).size).toBe(20);
    expect(fitsPool(inside, pool)).toBe(false);
  });

  it('refuses neighbours from one list', () => {
    const sorted = [...mastery.questions].sort();
    expect(swap(['mastery', 'questions'], sorted)).toBe(false);
  });
});

describe('changing a record', () => {
  const answer = (at: number) => ({ question: half.baseline.questions[at]!, version: 1, lower: 1, upper: 2 });

  it('adds the next answer, and changes an earlier one', () => {
    expect(withAnswer(half, answer(7))?.baseline.answers).toEqual([...half.baseline.answers, answer(7)]);
    const changed = withAnswer(half, answer(2))?.baseline.answers;
    expect(changed).toHaveLength(7);
    expect(changed?.[2]).toEqual(answer(2));
    expect(half.baseline.answers).toHaveLength(7);
  });

  it('refuses an answer past the next one, to another question, or after the end', () => {
    expect(withAnswer(half, answer(8))).toBeNull();
    expect(withAnswer(half, { ...answer(0), question: half.mastery.questions[0]! })).toBeNull();
    expect(withAnswer(full, { ...answer(0), question: full.baseline.questions[0]! })).toBeNull();
  });

  it('is finished once, with every question answered', () => {
    const open = recordWith(20, random, false);
    expect(withFinish(open, '2027-02-01')?.baseline.finished).toBe('2027-02-01');
    expect(withFinish(full, '2027-02-01')).toBeNull();
    expect(withFinish(recordWith(19, random), '2027-02-01')).toBeNull();
  });
});

describe('carrying on', () => {
  const id = (at: number) => half.baseline.questions[at]!;

  it('goes to the first question without an answer', () => {
    expect(carryOnAt(half, {})).toBe(7);
    expect(carryOnAt(recordWith(0, random), {})).toBe(0);
    expect(carryOnAt(recordWith(20, random, false), {})).toBe(20);
  });

  it('goes first to an answered question with something typed over it', () => {
    expect(carryOnAt(half, { [id(3)]: ['5', ''], [id(7)]: ['', '9'] })).toBe(3);
  });

  it('keeps only typing that is two texts under an id', () => {
    const good = { t01a: ['1', ''], t02b: ['<b>', 'x'] };
    expect(checkTyping({ ...good, t03a: ['1'], t04a: [1, 2], t05a: 'no', 'NOT AN ID': ['1', '2'] })).toEqual(good);
    expect(checkTyping(JSON.parse('{"__proto__":["1","2"]}'))).toEqual({});
    expect(checkTyping(null)).toEqual({});
  });
});

it('tells one deal from another, whatever was answered', () => {
  expect(dealKey(withAnswer(half, { question: half.baseline.questions[0]!, version: 1, lower: 1, upper: 2 })!)).toBe(dealKey(half));
  expect(dealKey(full)).not.toBe(dealKey(half));
});

it("writes today in the person's own calendar", () => {
  expect(today(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
  expect(today()).toMatch(/^\d{4}-\d\d-\d\d$/);
});
