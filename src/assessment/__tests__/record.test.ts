// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { carryOnAt, checkRecord, checkTyping, dealKey, fitsPool, today, withAnswer, withFinish } from '../record';
import type { AcuityRecord } from '../record';
import { pool } from './invented';
import { laterRecord, recordWith, seeded, topicOf } from './records';

const random = seeded(7);
const half = recordWith(7, random);
const full = recordWith(20, random);
const later = laterRecord(random, 'metric');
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
    ['a newer format', ['format'], 3],
    ['the format as text', ['format'], '2'],
    ['no units', ['units'], undefined],
    ['other units', ['units'], 'imperial'],
    ['the name of something every object has for units', ['units'], 'toString'],
    ['no Awareness', ['awareness'], null],
    ['a guess of 21', ['awareness', 'guess'], 21],
    ['a guess of -1', ['awareness', 'guess'], -1],
    ['half a guess', ['awareness', 'guess'], 9.5],
    ['a guess as text', ['awareness', 'guess'], '9'],
    ['looks that are not a list', ['awareness', 'looks'], {}],
    ['no Baseline', ['baseline'], null],
    ['no Mastery', ['mastery'], 'x'],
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

  it('takes what a later version adds, and gives it back unchanged', () => {
    for (const answers of [0, 7, 20]) {
      const record = laterRecord(random, 'metric', answers);
      expect(checkRecord(copy(record))).toEqual(record);
      expect(fitsPool(record, pool)).toBe(true);
    }
    for (const awareness of [{ guess: 0, looks: [], finished: null }, { ...later.awareness, finished: null }]) {
      expect(checkRecord({ ...copy(later), awareness })?.awareness).toEqual(awareness);
    }
  });

  const [look, ...others] = later.awareness.looks as [(typeof later.awareness.looks)[0], ...typeof later.awareness.looks];
  it.each<[string, (string | number)[], unknown]>([
    ['two looks', ['awareness', 'looks'], others],
    ['four looks', ['awareness', 'looks'], [look, ...others, { question: later.baseline.questions[9], sure: 1 }]],
    ['one question looked at twice', ['awareness', 'looks', 1], look],
    ['a look at a question of Mastery', ['awareness', 'looks', 0, 'question'], later.mastery.questions[0]],
    ['a look at nothing', ['awareness', 'looks', 0], null],
    ['an answer of 0', ['awareness', 'looks', 0, 'sure'], 0],
    ['an answer of 9', ['awareness', 'looks', 0, 'sure'], 9],
    ['an answer as text', ['awareness', 'looks', 0, 'sure'], '5'],
    ['looks without a guess', ['awareness', 'guess'], null],
    ['Awareness finished without looks', ['awareness', 'looks'], []],
    ['Awareness finished on no day', ['awareness', 'finished'], '2027-02-30'],
    ['Awareness finished with a yes', ['awareness', 'finished'], true],
    ['Mastery finished with a question open', ['mastery', 'answers'], later.mastery.answers.slice(1)],
  ])('refuses %s', (_, path, value) => {
    expect(checkRecord(copy(later))).not.toBeNull();
    expect(checkRecord(spoiled(later, path, value))).toBeNull();
  });

  it('refuses a guess or a Mastery before the Baseline is finished', () => {
    expect(checkRecord({ ...copy(half), awareness: { guess: 5, looks: [], finished: null } })).toBeNull();
    expect(checkRecord({ ...copy(half), mastery: { ...copy(half.mastery), started: '2027-01-20' } })).toBeNull();
  });

  it('gives a copy with nothing in it that was not checked', () => {
    const extra = { ...copy(full), score: 30, baseline: { ...copy(full.baseline), verdict: 'too narrow' } };
    expect(checkRecord(extra)).toEqual(full);
  });
});

describe('fitting the pool', () => {
  const swap = (path: (string | number)[], value: unknown) => fitsPool(spoiled(full, path, value) as typeof full, pool);
  const { baseline, mastery } = full;
  const dealt = new Set([...baseline.questions, ...mastery.questions]);
  const withRounds = (one: string[], two: string[]): AcuityRecord =>
    ({ ...full, baseline: { ...baseline, questions: one }, mastery: { ...mastery, questions: two } });

  it('refuses an unknown question, and two that stand apart', () => {
    expect(swap(['mastery', 'questions', 0], 't99a')).toBe(false);
    const topic = topicOf.get(mastery.questions[0]!);
    const unknown = mastery.questions.map((id) => (topicOf.get(id) === topic ? id.replace(/^t../, 't99') : id));
    expect(fitsPool(withRounds(baseline.questions, unknown), pool)).toBe(false);
  });

  it('refuses a topic in both rounds', () => {
    // Each round keeps ten whole topics, and one of them is the same.
    const [from, to] = [topicOf.get(mastery.questions[0]!), topicOf.get(baseline.questions[0]!)];
    const same = baseline.questions.filter((id) => topicOf.get(id) === to);
    const two = mastery.questions.map((id) => (topicOf.get(id) === from ? same.shift()! : id));
    expect(new Set(two).size).toBe(20);
    expect(fitsPool(withRounds(baseline.questions, two), pool)).toBe(false);
  });

  it('refuses a round that is not ten whole topics', () => {
    const free = [...new Set(topicOf.values())].filter((topic) => pool.questions.every((q) => q.topic !== topic || !dealt.has(q.id)));
    // Two halves of free topics take the place of two halves, which makes twelve topics.
    const [x, y] = [...new Set(baseline.questions.map((id) => topicOf.get(id)!))];
    const halves = baseline.questions.map((id) => (id === `${x}a` ? `${free[0]}a` : id === `${y}a` ? `${free[1]}a` : id));
    expect(new Set(halves).size).toBe(20);
    expect(fitsPool(withRounds(halves, mastery.questions), pool)).toBe(false);
    // Three questions of one topic and one of another still make ten.
    const third = pool.questions.map((q) => (q.id === `${y}a` ? { ...q, topic: x! } : q));
    const apart = [`${x}a`, 'gap', `${x}b`, 'gap', `${y}a`, 'gap', `${y}b`];
    const rest = baseline.questions.filter((id) => ![x, y].includes(topicOf.get(id)));
    const order = [...apart.map((id) => (id === 'gap' ? rest.shift()! : id)), ...rest];
    const spread = { ...pool, questions: third };
    const neighbourless = [...order.slice(0, 7), ...order.slice(7).sort((a, b) => a.slice(3).localeCompare(b.slice(3)))];
    expect(new Set(neighbourless).size).toBe(20);
    expect(fitsPool(withRounds(neighbourless, mastery.questions), spread)).toBe(false);
  });

  it('takes a record dealt before a question was retired, one was corrected and topics were added', () => {
    const [gone] = mastery.questions as [string];
    const then = { ...pool, questions: pool.questions.filter(({ id }) => dealt.has(id)) };
    expect(fitsPool(full, then)).toBe(true);
    const now = pool.questions.map((q) => (q.id === gone ? { ...q, retired: true } : { ...q, version: q.version + 1 }));
    const replacement = { ...pool.questions.find(({ id }) => id === gone)!, id: `${topicOf.get(gone)}z`, words: 'New?' };
    expect(fitsPool(full, { ...pool, questions: [...now, replacement] })).toBe(true);
  });

  it('refuses neighbours from one topic', () => {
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

it('tells one deal from another, and one choice of units, whatever was answered', () => {
  expect(dealKey({ ...half, units: 'metric' })).not.toBe(dealKey(half));
  expect(dealKey(withAnswer(half, { question: half.baseline.questions[0]!, version: 1, lower: 1, upper: 2 })!)).toBe(dealKey(half));
  expect(dealKey(full)).not.toBe(dealKey(half));
});

it("writes today in the person's own calendar", () => {
  expect(today(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
  expect(today()).toMatch(/^\d{4}-\d\d-\d\d$/);
});
