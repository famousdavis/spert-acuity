// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from 'vitest';

import questions from '../../../api/questions';
import trueValues from '../../../api/true-values';
import type { FullPool, FullQuestion } from '../../assessment/questions';
import { inventedFile, inventedPool } from '../../assessment/__tests__/invented';
import { compareServed, copySetting, type Tools } from '../commands';
import { fingerprint, readQuestionFile } from '../questionFile';
import { readSetting, SETTING, writeSetting } from '../setting';

type Line = Record<string, unknown> & { id: string; status: string; words: string; us: Record<string, unknown>; metric: Record<string, unknown> };
const lines = inventedFile.trim().split('\n').map((line) => JSON.parse(line) as Line);
const fileOf = (from: unknown[]) => from.map((line) => JSON.stringify(line)).join('\n');
/** The file with a change to one line. */
const changed = (id: string, change: (line: Line) => void) => {
  const copy = structuredClone(lines);
  change(copy.find((line) => line.id === id)!);
  return fileOf(copy);
};
/** The same questions as a file of real ones: other ids, and no mark. */
const realLines = structuredClone(lines).map(({ invented: _, ...line }, i) => ({ ...line, id: `r${String(i + 1).padStart(3, '0')}` })) as Line[];
for (const line of realLines) for (const side of [line.us, line.metric]) side.trueValue = Number((side.trueValue as number).toFixed(2));

/** JavaScript's own message about this line quotes it, number and all. */
const QUOTED = '[987654.25,x]';

let said: string[];
let copied: string[];
const files: Record<string, string> = {};
const serve = (input: string | URL | Request, init?: RequestInit) => {
  const request = new Request(input, init);
  return Promise.resolve((request.url.endsWith('/api/questions') ? questions : trueValues).fetch(request));
};
const tools: Tools = {
  readFile: async (path) => files[path] ?? Promise.reject(new Error(`ENOENT ${path} 987654.25`)),
  copy: async (text) => void copied.push(text),
  fetch: serve as typeof fetch,
  print: (line) => void said.push(line),
};

/** What a question's entry holds that the owner must not be shown. */
const secrets = lines.flatMap(({ words, us, metric }) => [words, ...[us, metric].map(({ trueValue }) => String(trueValue))]).filter((one) => one.length > 3);
const leaks = (output: string[]) => secrets.filter((secret) => output.join('\n').includes(secret));

beforeEach(() => {
  said = [];
  copied = [];
  files.good = inventedFile;
  vi.stubEnv(SETTING, writeSetting(inventedPool));
});

describe('the question file', () => {
  it('gives the questions that are approved or retired, and nothing of what the server does not need', () => {
    const { pool, problems, counts } = readQuestionFile(inventedFile);
    expect([problems, counts]).toEqual([[], { approved: 62, retired: 3, rejected: 1 }]);
    expect(pool!.questions).toHaveLength(65);
    expect(JSON.stringify(pool)).not.toMatch(/almanac|sources|asOf|subject|status/i);
    expect(inventedFile).toMatch(/almanac/i);
  });

  it('may hold real questions, which carry no mark', () => {
    const { pool, problems } = readQuestionFile(fileOf(realLines));
    expect([problems, pool?.invented]).toEqual([[], false]);
  });

  it.each<[string, string, string]>([
    ['a line that is no JSON', `${inventedFile}${QUOTED}\n`, 'line 67: not one JSON object'],
    ['a line that is a list', `[987654.25]\n${inventedFile}`, 'line 1: not one JSON object'],
    ['a misspelt status', changed('t07a', (line) => (line.status = 'retierd')), 'question 13: status'],
    ['no status', changed('t07a', (line) => delete (line as Partial<Line>).status), 'question 13: status'],
    ['a mark on some lines only', changed('t07a', (line) => delete line.invented), 'invented: every line has it and says true, or none has it'],
    ['a mark that says something else', fileOf(lines.map((line) => ({ ...line, invented: 'yes' }))), 'invented: every line has it and says true, or none has it'],
    ['a field missing', changed('t07a', (line) => delete line.us.spanLowest), 't07a: us.spanLowest'],
    ['the two systems exchanged', changed('t07a', (line) => ([line.us, line.metric] = [line.metric, line.us])), 't07a: this pair of units is not known to the script'],
    ['the two true values exchanged', changed('t08a', (line) => ([line.us.trueValue, line.metric.trueValue] = [line.metric.trueValue, line.us.trueValue])), 't08a: the true values in us and metric are not the same quantity'],
    ['true values more than 1% apart', changed('t08a', (line) => (line.metric.trueValue = 566)), 't08a: the true values in us and metric are not the same quantity'],
    ['temperatures a degree apart', changed('t31a', (line) => (line.metric.trueValue = -3.5)), 't31a: the true values in us and metric are not the same quantity'],
    ['three decimals in a real true value', fileOf(realLines.map((line) => (line.id === 'r022' ? { ...line, us: { ...line.us, trueValue: 126.125 } } : line))), 'r022: us.trueValue has more than two decimals'],
    ['three decimals in the metric one', fileOf(realLines.map((line) => (line.id === 'r022' ? { ...line, metric: { ...line.metric, trueValue: 202.805 } } : line))), 'r022: metric.trueValue has more than two decimals'],
    ['nothing', '\n', 'questions'],
  ])('%s: is refused, and says where', (_, text, problem) => {
    const { pool, problems } = readQuestionFile(text);
    expect(pool).toBeNull();
    expect(problems).toContain(problem);
    expect(problems.join()).not.toContain('987654');
  });

  it('was given a line there that an error would have quoted', () => {
    expect(() => JSON.parse(QUOTED)).toThrow(/987654\.25/);
  });

  it('has a fingerprint that knows every field, and not the order of the questions', () => {
    const backwards = { ...inventedPool, questions: [...inventedPool.questions].reverse() };
    expect(fingerprint(backwards)).toBe(fingerprint(inventedPool));
    expect(fingerprint(inventedPool)).toMatch(/^[0-9a-f]{12}$/);
    const other = (change: (question: FullQuestion) => void): FullPool => {
      const copy = structuredClone(inventedPool);
      change(copy.questions[3]!);
      return copy;
    };
    const all = [other((q) => (q.words += '?')), other((q) => (q.us.trueValue += 1)), other((q) => (q.metric.unitAfter = 'x')), other((q) => (q.retired = true)), { ...inventedPool, invented: false }];
    expect(new Set([inventedPool, ...all].map(fingerprint)).size).toBe(6);
  });
});

describe('the first script', () => {
  it('puts the setting on the clipboard, and shows counts and a fingerprint only', async () => {
    expect(await copySetting(['good'], tools)).toBe(true);
    expect(copied).toHaveLength(1);
    expect(readSetting(copied[0])).toEqual(inventedPool);
    expect(said).toEqual([
      'In the file: 62 approved, 3 retired, 1 rejected.',
      `Invented questions. Fingerprint ${fingerprint(inventedPool)}.`,
      `The setting's text is on the clipboard: ${copied[0]!.length} characters, with room for 65536.`,
    ]);
    expect(leaks(said)).toEqual([]);
  });

  it.each<[string, string[], string]>([
    ['no path', [], 'Give the path of the question file.'],
    ['two paths', ['good', 'good'], 'Give the path of the question file.'],
    ['a path to nothing', ['nowhere'], 'The file could not be opened.'],
  ])('with %s: copies nothing', async (_, args, line) => {
    expect(await copySetting(args, tools)).toBe(false);
    expect([copied, said]).toEqual([[], [line]]);
  });

  it('refuses a file with one wrong field without showing what stands in any', async () => {
    const wrong: ((line: Line) => void)[] = [
      (line) => (line.us.trueValue = 999999),
      (line) => (line.us.trueValue = '612'),
      (line) => (line.words = ''),
      (line) => (line.scale = 'log'),
      (line) => (line.metric.trueValue = 190.5),
      (line) => (line.id = line.words),
    ];
    for (const change of wrong) {
      files.bad = changed('t07a', change);
      expect(await copySetting(['bad'], tools)).toBe(false);
    }
    expect(copied).toEqual([]);
    expect(said.filter((line) => line === 'The file is refused:')).toHaveLength(6);
    expect(leaks(said)).toEqual([]);
    expect(said.join()).not.toContain('999999');
    // The search can find: the same words, in the file.
    expect(leaks([files.bad!]).length).toBeGreaterThan(50);
  });

  it('says so when the file is empty', async () => {
    files.empty = '';
    expect(await copySetting(['empty'], tools)).toBe(false);
    expect(said).toEqual(['In the file: nothing.', 'The file is refused:', '  questions']);
  });

  it('says so when the clipboard refuses or the pool is too large', async () => {
    expect(await copySetting(['good'], { ...tools, copy: () => Promise.reject(new Error('987654.25')) })).toBe(false);
    expect(said.at(-1)).toBe('The clipboard could not be written.');
    const noise = (seed: number) => Array.from({ length: 200 }, (_, i) => String.fromCharCode(0x4e00 + ((seed * 7919 + i * i * 104729) % 20000))).join('');
    files.large = fileOf(lines.map((line, i) => ({ ...line, words: Array.from({ length: 8 }, (_, n) => noise(i * 8 + n)).join('') })));
    expect(await copySetting(['large'], tools)).toBe(false);
    expect(said.at(-1)).toMatch(/^The setting would be \d+ characters, and Vercel takes 65536\.$/);
  });
});

describe('the second script', () => {
  const ADDRESS = 'https://acuity.example';
  const compare = (path = 'good') => compareServed([ADDRESS, path], tools);
  const serves = (change: (pool: FullPool) => void) => {
    const copy = structuredClone(inventedPool);
    change(copy);
    vi.stubEnv(SETTING, writeSetting(copy));
  };
  const find = (pool: FullPool, id: string) => pool.questions.find((question) => question.id === id)!;

  it('says when what is served is the file, having asked for everything and sent ids only', async () => {
    const calls: [string, unknown][] = [];
    const spy = ((input: URL, init?: RequestInit) => {
      calls.push([input.pathname, init?.body ? JSON.parse(init.body as string) : null]);
      return serve(input, init);
    }) as typeof fetch;
    expect(await compareServed([ADDRESS, 'good'], { ...tools, fetch: spy })).toBe(true);
    expect(said.at(-1)).toBe('What is served is the file.');
    expect(said).toContain(`Served: 65 questions. Fingerprint ${fingerprint(inventedPool)}.`);
    expect(calls.map(([path]) => path)).toEqual(['/api/questions', ...Array(4).fill('/api/true-values')]);
    expect(new Set(calls.flatMap(([, ids]) => ids ?? [])).size).toBe(65);
    expect(calls.slice(1).every(([, ids]) => (ids as string[]).every((id) => /^t\d\d[a-z]$/.test(id)))).toBe(true);
  });

  it.each<[string, (pool: FullPool) => void, string]>([
    ['one true value', (p) => (find(p, 't08a').us.trueValue = 348), '  t08a: differs in us.trueValue'],
    ['one word', (p) => (find(p, 't08a').words = 'How long is the River Snorkle?'), '  t08a: differs in words'],
    ['one span and the scale', (p) => Object.assign(find(p, 't01a'), { scale: 'ratio' }), '  t01a: differs in scale'],
    ['one retired', (p) => (find(p, 't26c').version = 2), '  t26c: differs in version'],
  ])('tells %s apart from the file, by id and field', async (_, change, line) => {
    serves(change);
    expect(await compare()).toBe(false);
    expect(said.filter((one) => one.startsWith('  '))).toEqual([line]);
    expect(said.at(-1)).toBe('What is served is NOT the file.');
    expect(leaks(said)).toEqual([]);
  });

  it('tells a question missing on the server, and one that only the server has', async () => {
    serves((p) => (p.questions = p.questions.filter(({ id }) => id !== 't26c')));
    expect(await compare()).toBe(false);
    expect(said.filter((one) => one.startsWith('  '))).toEqual(['  t26c: in the file, and not served']);
    said = [];
    vi.stubEnv(SETTING, writeSetting(inventedPool));
    files.less = fileOf(lines.filter(({ id }) => id !== 't26c'));
    expect(await compare('less')).toBe(false);
    expect(said.filter((one) => one.startsWith('  '))).toEqual([
      '  t26c: served, and not in the file. Whoever has this question could not open their answers any more',
    ]);
  });

  it('tells invented questions from real ones', async () => {
    files.real = fileOf(realLines);
    expect(await compare('real')).toBe(false);
    expect(said).toContain('  one of them holds invented questions, and the other real ones');
  });

  it('stops at a file it would refuse, and at a server that gives nothing', async () => {
    files.bad = changed('t07a', (line) => (line.scale = 'log'));
    expect(await compare('bad')).toBe(false);
    expect(said.join()).not.toContain('Served');
    const nothing: [string, typeof fetch][] = [
      ['no setting', serve as typeof fetch],
      ['offline', () => Promise.reject(new Error('987654.25'))],
      ['a page', async () => new Response('<!doctype html>')],
      ['questions and no true values', (async (input: URL, init?: RequestInit) => (input.pathname.endsWith('values') ? new Response(null, { status: 400 }) : serve(input, init))) as typeof fetch],
    ];
    for (const [name, call] of nothing) {
      vi.stubEnv(SETTING, name === 'no setting' ? '' : writeSetting(inventedPool));
      expect(await compareServed([ADDRESS, 'good'], { ...tools, fetch: call })).toBe(false);
      expect(said.at(-1)).toBe('The server did not give its questions and true values. The setting may be missing or faulty.');
    }
    expect(said.join()).not.toContain('987654');
  });

  it.each([[[]], [['good']], [['http://acuity.example', 'good']], [['acuity.example', 'good']], [[ADDRESS, 'good', 'more']]])('wants an address and a path: %j', async (args) => {
    expect(await compareServed(args, tools)).toBe(false);
    expect(said).toEqual(['Give the address of the app, which begins with https://, and the path of the question file.']);
  });
});
