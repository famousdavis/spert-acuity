// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { areTwentyIds, checkFullPool, checkPool, checkTrueValues, toServed, toServedValue } from '../pool';
import { UNITS, type FullPool, type FullQuestion } from '../questions';
import { inventedPool, inventedSource, pool } from './invented';

const copy = <T>(value: T): T => structuredClone(value);
/** The pool with one fault in it. */
function with_(change: (pool: FullPool) => void): unknown {
  const changed = copy(inventedPool);
  change(changed);
  return changed;
}
/** A change to one question, t07a: a tower, in feet and in meters. */
const tower = (change: (question: FullQuestion) => void) => (from: FullPool) =>
  change(from.questions.find(({ id }) => id === 't07a')!);
const put = (path: string, value: unknown) =>
  tower((question) => {
    const keys = path.split('.');
    const last = keys.pop()!;
    (keys.reduce((at, key) => (at as never)[key], question as unknown) as Record<string, unknown>)[last] = value;
  });

describe('the invented pool', () => {
  it('is a good one, with every unit the real questions use, in both systems', () => {
    expect(checkFullPool(inventedPool)).toEqual({ pool: inventedPool, problems: [] });
    const units = (system: 'us' | 'metric') => [...new Set(inventedPool.questions.map((question) => question[system].unitBeside))];
    expect(units('us')).toEqual(expect.arrayContaining([
      'miles', 'feet', 'inches', 'degrees Fahrenheit', 'million people', 'million passengers', 'million visitors', 'year',
      'years of age', 'calories', 'minutes', 'US dollars',
    ]));
    expect(units('metric')).toEqual(expect.arrayContaining([
      'kilometers', 'meters', 'millimeters', 'centimeters', 'degrees Celsius', 'million people', 'year', 'US dollars',
    ]));
  });

  it('has true values with two decimals, retired questions, and one that is below zero in metric units alone', () => {
    const { questions } = inventedPool;
    expect(questions.filter(({ us }) => /\.\d\d$/.test(String(us.trueValue))).length).toBeGreaterThan(3);
    expect(questions.filter(({ retired }) => retired).map(({ id }) => id)).toEqual(['t26c', 't32a', 't32b']);
    const marks = questions.filter(({ us, metric }) => us.belowZero !== metric.belowZero && us.aboveZero !== metric.aboveZero);
    expect(marks.map(({ id }) => id)).toEqual(['t31a', 't31b']);
  });
});

describe('a faulty pool', () => {
  it.each<[string, (pool: FullPool) => void, string]>([
    ['no word on whether it is invented', (p) => delete (p as Partial<FullPool>).invented, 'invented'],
    ['no questions', (p) => (p.questions = []), 'questions'],
    ['questions that are not a list', (p) => (p.questions = {} as never), 'questions'],
    ['too many questions', (p) => (p.questions = Array(401).fill(p.questions[0])), 'questions'],
    ['a question that is null', (p) => (p.questions[3] = null as never), 'question 4: id'],
    ['an id of another form', (p) => (p.questions[3]!.id = 'x1'), 'question 4: id'],
    ['a real id among invented ones', (p) => (p.questions[3]!.id = 'r001'), 'r001: the id is not of this kind of pool'],
    ['invented ids in a real pool', (p) => (p.invented = false), 't07a: the id is not of this kind of pool'],
    ['version 0', put('version', 0), 't07a: version'],
    ['version 1.5', put('version', 1.5), 't07a: version'],
    ['version 10000', put('version', 10000), 't07a: version'],
    ['a topic of another form', put('topic', 'towers'), 't07a: topic'],
    ['no words', put('words', ''), 't07a: words'],
    ['words with a space after them', put('words', 'How tall? '), 't07a: words'],
    ['retired as text', put('retired', 'no'), 't07a: retired'],
    ['no word on separators', put('separators', undefined), 't07a: separators'],
    ['a misspelt scale', put('scale', 'ration'), 't07a: scale'],
    ['a unit system missing', put('metric', undefined), 't07a: metric.trueValue'],
    ['no unit beside', put('us.unitBeside', ''), 't07a: us.unitBeside'],
    ['no unit after a number', put('us.unitAfter', null), 't07a: us.unitAfter'],
    ['a true value as text', put('us.trueValue', '612'), 't07a: us.trueValue'],
    ['a true value that is no number', put('us.trueValue', NaN), 't07a: us.trueValue'],
    ['a true value nobody can type', put('us.trueValue', 612.1234567), 't07a: us.trueValue'],
    ['no span', put('metric.spanLowest', null), 't07a: metric.spanLowest'],
    ['a true value outside the span, in one system', put('metric.trueValue', 9999), 't07a: metric: the true value, span and scale do not go together'],
    ['a span upside down', put('us.spanHighest', 1), 't07a: us: the true value, span and scale do not go together'],
    ['a ratio from zero', put('us.spanLowest', 0), 't07a: us: the true value, span and scale do not go together'],
    ['both marks at once', put('us.belowZero', true), 't07a: us: aboveZero and belowZero are both true'],
    ['a true value with decimals that nobody is told of', put('us.trueValue', 612.5), 't07a: us: the true value has decimals, but decimals is false'],
    ['above zero, with a span from zero', (p) => (p.questions[0]!.us.spanLowest = 0), 't01a: us: aboveZero, but the span reaches zero'],
    ['below zero, without the mark', (p) => (p.questions.find(({ id }) => id === 't18a')!.metric.belowZero = false), 't18a: metric: the span goes below zero, but belowZero is false'],
    ['one unit with two numbers', (p) => (p.questions[0]!.us.trueValue += 1), 't01a: the unit is the same in us and metric, but something else is not'],
    ['an id twice', (p) => (p.questions[1]!.id = 't01a'), 't01a: the id is used twice'],
    ['the same words twice', (p) => (p.questions[1]!.words = p.questions[0]!.words), 't01b: the words are used twice'],
    ['a topic with one question in use', put('retired', true), 't07: 1 questions are in use, and a topic needs two or none'],
    ['a topic with three', (p) => (p.questions.find(({ id }) => id === 't26c')!.retired = false), 't26: 3 questions are in use, and a topic needs two or none'],
    ['19 topics', (p) => p.questions.forEach((q) => (q.retired = Number(q.topic.slice(1)) > 19)), '19 topics have two questions in use, and 20 are needed'],
  ])('%s: is refused whole, and says where', (_, change, problem) => {
    const { pool: taken, problems } = checkFullPool(with_(change));
    expect(taken).toBeNull();
    expect(problems).toContain(problem);
  });

  it('with 20 topics in use is enough', () => {
    const twenty = with_((p) => p.questions.forEach((q) => (q.retired ||= Number(q.topic.slice(1)) > 20)));
    expect(checkFullPool(twenty).problems).toEqual([]);
  });

  it.each([null, undefined, 5, 'text', [], {}])('%j is no pool', (value) => {
    expect(checkFullPool(value).pool).toBeNull();
    expect(checkPool(value)).toBeNull();
  });

  it('is never quoted: a message holds no word and no number of a question', () => {
    const planted = 987654.25;
    const messages = [
      with_(put('us.trueValue', planted)),
      with_(put('words', `${planted} `)),
      with_(put('id', String(planted))),
      with_(put('topic', String(planted))),
      with_(put('scale', planted)),
      with_(put('us.unitBeside', planted)),
    ].map((faulty) => checkFullPool(faulty).problems.join('\n'));
    expect(messages.every((message) => message.length > 0)).toBe(true);
    expect(messages.filter((message) => message.includes('987654'))).toEqual([]);
  });
});

describe('what the browser is given', () => {
  const figures = ['trueValue', 'spanLowest', 'spanHighest', 'scale', 'sources', 'asOf', 'subject', 'status'];
  const keys = (value: unknown): string[] =>
    value && typeof value === 'object' ? Object.entries(value).flatMap(([key, inner]) => [key, ...keys(inner)]) : [];

  it('first has no true value, span or scale, and then nothing but those', () => {
    const [question] = inventedPool.questions as [FullQuestion];
    const extra = { ...question, sources: ['secret'], subject: 'secret' };
    expect(keys(toServed(extra)).filter((key) => figures.includes(key))).toEqual([]);
    expect(keys(extra).filter((key) => figures.includes(key))).not.toEqual([]);
    expect([...new Set(keys(toServedValue(extra)))].sort()).toEqual(['id', 'metric', 'scale', 'spanHighest', 'spanLowest', 'trueValue', 'us']);
  });

  it('is checked there too: the questions', () => {
    expect(checkPool(copy(pool))).toEqual(pool);
    const damaged = [
      { ...pool, questions: pool.questions.slice(1) },
      { ...pool, questions: pool.questions.slice(0, 30) },
      { ...pool, questions: pool.questions.map((question, i) => (i === 5 ? { ...question, us: undefined } : question)) },
      { questions: pool.questions },
      '<!doctype html>',
    ];
    expect(damaged.filter((one) => checkPool(one) !== null)).toEqual([]);
  });

  it('is checked there too: the true values', async () => {
    const ids = pool.questions.slice(0, 20).map(({ id }) => id);
    const values = await inventedSource.trueValues(ids);
    expect(checkTrueValues(copy(values), [...ids].reverse())).toEqual(values);
    const [first, second, ...rest] = values as [typeof values[0], typeof values[0], ...typeof values];
    const damaged = [
      values.slice(1),
      [...values, first],
      [first, first, ...rest],
      [{ ...first, id: 't33a' }, second, ...rest],
      [{ ...first, scale: 'log' }, second, ...rest],
      [{ ...first, us: { ...first.us, trueValue: 5 } }, second, ...rest],
      [{ ...first, metric: { ...first.metric, trueValue: 5 } }, second, ...rest],
      [null, second, ...rest],
      { ...values },
      null,
    ];
    expect(damaged.filter((one) => checkTrueValues(one, ids) !== null)).toEqual([]);
  });

  it('is the same in both systems for a question whose unit is the same', () => {
    const same = inventedPool.questions.filter(({ us, metric }) => us.unitBeside === metric.unitBeside);
    expect(same.length).toBeGreaterThan(20);
    expect(same.filter(({ us, metric }) => JSON.stringify(us) !== JSON.stringify(metric))).toEqual([]);
    expect(UNITS).toEqual(['metric', 'us']);
  });
});

it.each([
  ['twenty', (ids: string[]) => ids, true],
  ['19', (ids: string[]) => ids.slice(1), false],
  ['21', (ids: string[]) => [...ids, 't11a'], false],
  ['one twice', (ids: string[]) => [...ids.slice(1), ids[1]], false],
  ['21, with one twice', (ids: string[]) => [...ids, ids[1]], false],
  ['a number among them', (ids: string[]) => [...ids.slice(1), 5], false],
  ['something like a list', (ids: string[]) => ({ ...ids, length: 20 }), false],
])('%s: 20 different ids are %s', (_, change, good) => {
  expect(areTwentyIds(change(pool.questions.slice(0, 20).map(({ id }) => id)))).toBe(good);
});
