// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// @vitest-environment node

import { gzipSync } from 'node:zlib';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import questions from '../../../api/questions';
import trueValues from '../../../api/true-values';
import { checkFullPool, checkTrueValues } from '../../assessment/pool';
import { inventedPool, pool } from '../../assessment/__tests__/invented';
import { readSetting, SETTING, writeSetting } from '../setting';

const text = writeSetting(inventedPool);
const ids = pool.questions.slice(0, 20).map(({ id }) => id);
const HERE = 'https://acuity.example';
const first = (init: RequestInit = {}) => questions.fetch(new Request(`${HERE}/api/questions`, init));
const second = (body: unknown, init: RequestInit = {}) =>
  trueValues.fetch(new Request(`${HERE}/api/true-values`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), ...init }));

const METHODS = ['log', 'info', 'warn', 'error', 'debug', 'trace'] as const;
let said: unknown[][];
beforeEach(() => {
  vi.stubEnv(SETTING, text);
  said = [];
  for (const method of METHODS) vi.spyOn(console, method).mockImplementation((...args) => void said.push(args));
  for (const stream of [process.stdout, process.stderr]) vi.spyOn(stream, 'write').mockImplementation((...args) => said.push(args) > 0);
});
afterEach(() => {
  const heard = said;
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  // Whatever a test here does, the functions write nothing to a log.
  expect(heard).toEqual([]);
});

/** Everything of a reply that a person could tell it by. */
const all = async (reply: Response) => [reply.status, await reply.text(), [...reply.headers].sort()];

describe('the first call', () => {
  it('gives every question, retired ones too, and no true value, span, scale or source', async () => {
    const reply = await first();
    expect([reply.status, reply.headers.get('content-type')]).toEqual([200, 'application/json']);
    const body = await reply.text();
    expect(JSON.parse(body)).toEqual(pool);
    expect(body).not.toMatch(/"(trueValue|spanLowest|spanHighest|scale|sources|subject|status|asOf)"/);
    // A number of a question may stand in another's words by chance, so each is looked for in its own entry.
    const entries = new Map((JSON.parse(body) as typeof pool).questions.map((entry) => [entry.id, JSON.stringify({ ...entry, id: '', topic: '', version: '' })]));
    const numbers = (value: number) => new RegExp(`(?<![\\d.])${String(value).replace('.', '\\.')}(?![\\d.])`);
    const shown = inventedPool.questions.filter(({ id, us, metric }) => [us, metric].some((side) => numbers(side.trueValue).test(entries.get(id)!)));
    expect(shown).toEqual([]);
    expect(numbers(1934).test(entries.get('t11a')!)).toBe(true);
  });

  it.each(['POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD'])('refuses %s', async (method) => {
    expect(await all(await first({ method }))).toEqual(await all(await second('no')));
  });
});

describe('the second call', () => {
  it('gives the true values of 20 questions, in both systems, and of no other', async () => {
    const reply = await second([...ids].reverse());
    expect(reply.status).toBe(200);
    const values = checkTrueValues(await reply.json(), ids)!;
    expect(values.map(({ id }) => id).sort()).toEqual([...ids].sort());
    const tower = inventedPool.questions.find(({ id }) => id === 't07a')!;
    expect(values.find(({ id }) => id === 't07a')).toEqual({
      id: 't07a',
      scale: 'ratio',
      us: { trueValue: 612, spanLowest: 50, spanHighest: 3000 },
      metric: { trueValue: tower.metric.trueValue, spanLowest: 15, spanHighest: 914 },
    });
  });

  it('gives those of a retired question to whoever has it', async () => {
    expect((await second([...ids.slice(3), 't26c', 't32a', 't32b'])).status).toBe(200);
  });

  const endless = () => {
    let sent = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(to) {
        sent += 1;
        to.enqueue(new Uint8Array(500).fill(32));
      },
    });
    return { body, chunks: () => sent };
  };

  it.each<[string, () => Promise<Response>]>([
    ['19 ids', () => second(ids.slice(1))],
    ['21 ids', () => second([...ids, 't11a'])],
    ['21 ids with one twice', () => second([...ids, ids[1]])],
    ['one id twice', () => second([...ids.slice(1), ids[1]])],
    ['an unknown id', () => second([...ids.slice(1), 't99a'])],
    ['a real id', () => second([...ids.slice(1), 'r001'])],
    ['numbers', () => second(ids.map((_, i) => i))],
    ['nulls', () => second(ids.map(() => null))],
    ['lists in the list', () => second(ids.map((id) => [id]))],
    ['the ids under a name', () => second({ ids })],
    ['the ids with something more', () => second([...ids.slice(0, 19), { id: ids[19], range: [1, 2] }])],
    ['text', () => second(JSON.stringify(ids.join()))],
    ['nothing', () => second('')],
    ['no body at all', () => second('', { body: null })],
    ['broken JSON', () => second(JSON.stringify(ids).slice(0, -1))],
    ['__proto__', () => second([...ids.slice(1), '__proto__'])],
    ['an object with __proto__', () => second('{"__proto__":["t01a"]}')],
    ['constructor', () => second([...ids.slice(1), 'constructor'])],
    ['a huge body', () => second(' '.repeat(5_000_000) + JSON.stringify(ids))],
    ['bytes that are no text', () => second('', { body: new Uint8Array([0xff, 0xfe, 0]) })],
    ['a body that breaks off', () => second('', { body: new ReadableStream({ start: (to) => to.error(new Error('gone')) }), duplex: 'half' } as RequestInit)],
    ['GET', () => second('', { method: 'GET', body: null })],
    ['PUT', () => second(ids, { method: 'PUT' })],
    ['DELETE', () => second(ids, { method: 'DELETE' })],
    ['a page of another site', () => second(ids, { headers: { 'sec-fetch-site': 'cross-site' } })],
    ['a page of a neighbouring site', () => second(ids, { headers: { 'sec-fetch-site': 'same-site' } })],
  ])('refuses %s with one and the same dull reply', async (_, ask) => {
    expect(await all(await ask())).toEqual([400, '', [['cache-control', 'no-store'], ['cross-origin-resource-policy', 'same-origin']]]);
  });

  it('stops reading a body that does not end', async () => {
    const { body, chunks } = endless();
    expect((await second('', { body, duplex: 'half' } as RequestInit)).status).toBe(400);
    expect(chunks()).toBeLessThan(10);
  });
});

describe('both calls', () => {
  it('answer a page of this site, and are kept by nobody on the way', async () => {
    const headers = { 'sec-fetch-site': 'same-origin' };
    for (const reply of [await first({ headers }), await second(ids, { headers })]) {
      expect(reply.status).toBe(200);
      expect(reply.headers.get('cache-control')).toBe('no-store');
      expect(reply.headers.get('cross-origin-resource-policy')).toBe('same-origin');
      expect([...reply.headers.keys()].filter((name) => name.startsWith('access-control'))).toEqual([]);
    }
    expect((await first({ headers: { 'sec-fetch-site': 'cross-site' } })).status).toBe(400);
  });

  const damaged = inventedPool.questions.map((question, i) => (i === 7 ? { ...question, us: { ...question.us, trueValue: '987654.25' } } : question));
  /** JavaScript's own message about this quotes it, number and all. */
  const QUOTED = '[987654.25,x]';
  const pack = (value: string) => gzipSync(value).toString('base64url');
  const FAULTY: [string, string | undefined][] = [
    ['missing', undefined],
    ['empty', ''],
    ['not packed', JSON.stringify(inventedPool)],
    ['cut short', text.slice(0, -20)],
    ['with a letter changed', `${text.slice(0, 900)}${text[900] === 'A' ? 'B' : 'A'}${text.slice(901)}`],
    ['not JSON inside, next to a true value', pack(QUOTED)],
    ['a pool with one fault', pack(JSON.stringify({ ...inventedPool, questions: damaged }))],
    ['far too large', pack(' '.repeat(3_000_000))],
  ];

  it.each(FAULTY)('with a setting that is %s: give nothing, say nothing, and work again once it is good', async (_, faulty) => {
    vi.stubEnv(SETTING, faulty);
    const nothing = [503, '', [['cache-control', 'no-store'], ['cross-origin-resource-policy', 'same-origin']]];
    expect(await all(await first())).toEqual(nothing);
    expect(await all(await second(ids))).toEqual(nothing);
    vi.stubEnv(SETTING, text);
    expect((await first()).status).toBe(200);
    expect((await second(ids)).status).toBe(200);
  });

  it('were given a planted value in those settings, which reading them shows', () => {
    expect(checkFullPool({ ...inventedPool, questions: damaged }).problems).toEqual(['t04b: us.trueValue']);
    expect(() => JSON.parse(QUOTED)).toThrow(/987654\.25/);
  });
});

describe('the setting', () => {
  it('holds the whole pool, in letters nobody reads at a glance, and may be wrapped by pasting', () => {
    expect(text).toMatch(/^[\w-]+$/);
    expect(text).not.toMatch(/Flimsia|trueValue|612/);
    expect(readSetting(text)).toEqual(inventedPool);
    expect(readSetting(` ${text.replace(/.{80}/g, '$&\n')}\n`)).toEqual(inventedPool);
  });

  it('holds 50 long questions in two units, with room to spare', () => {
    const long = Array.from({ length: 50 }, (_, i) => {
      const from = inventedPool.questions[i]!;
      const words = Array.from({ length: 4 }, (_, n) => inventedPool.questions[(i * 7 + n * 13) % 65]!.words).join(' ').slice(0, 210);
      return { ...from, words };
    });
    expect(writeSetting({ invented: true, questions: long }).length).toBeLessThan(32_768);
  });
});
