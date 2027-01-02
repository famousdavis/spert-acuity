// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { checkPool, checkTrueValues, toServed, toServedValue } from '../assessment/pool.js';
import { ROUND_SIZE, type FullPool, type FullQuestion, type Pool, type ServedValue } from '../assessment/questions.js';
import { fingerprint, readQuestionFile } from './questionFile.js';
import { writeSetting } from './setting.js';

/** Vercel holds all settings of a project together to this. */
const ROOM = 64 * 1024;

/** The world outside, so that the tests can stand in for it. */
export interface Tools {
  readFile(path: string): Promise<string>;
  copy(text: string): Promise<void>;
  fetch: typeof fetch;
  print(line: string): void;
}

/** The pool in a file, or null after saying why not. */
async function readPool(path: string, { readFile, print }: Tools): Promise<FullPool | null> {
  let text: string;
  try {
    text = await readFile(path);
  } catch {
    print('The file could not be opened.');
    return null;
  }
  const { pool, problems, counts } = readQuestionFile(text);
  print(`In the file: ${Object.entries(counts).map(([status, count]) => `${count} ${status}`).join(', ') || 'nothing'}.`);
  if (!pool) {
    print('The file is refused:');
    problems.forEach((problem) => print(`  ${problem}`));
    return null;
  }
  print(`${pool.invented ? 'Invented' : 'Real'} questions. Fingerprint ${fingerprint(pool)}.`);
  return pool;
}

/** Checks a question file and puts the setting's text on the clipboard. It never shows a question or a true value. */
export async function copySetting(args: string[], tools: Tools): Promise<boolean> {
  const { copy, print } = tools;
  const [path] = args;
  if (!path || args.length !== 1) {
    print('Give the path of the question file.');
    return false;
  }
  const pool = await readPool(path, tools);
  if (!pool) return false;
  const text = writeSetting(pool);
  if (text.length > ROOM) {
    print(`The setting would be ${text.length} characters, and Vercel takes ${ROOM}.`);
    return false;
  }
  try {
    await copy(text);
  } catch {
    print('The clipboard could not be written.');
    return false;
  }
  print(`The setting's text is on the clipboard: ${text.length} characters, with room for ${ROOM}.`);
  return true;
}

/** Everything the server gives: the first call, and the second for 20 ids at a time until every question had its turn. */
async function askAll(address: string, call: typeof fetch): Promise<FullPool | null> {
  const json = async (path: string, request?: RequestInit): Promise<unknown> => {
    const reply = await call(new URL(path, address), request);
    return reply.ok ? reply.json() : null;
  };
  const pool: Pool | null = checkPool(await json('/api/questions'));
  if (!pool) return null;
  const ids = pool.questions.map(({ id }) => id);
  const values = new Map<string, ServedValue>();
  for (let from = 0; from < ids.length; from += ROUND_SIZE) {
    // The last twenty are always full, so they may overlap with the ones before.
    const twenty = ids.slice(Math.min(from, ids.length - ROUND_SIZE)).slice(0, ROUND_SIZE);
    const came = checkTrueValues(await json('/api/true-values', { method: 'POST', body: JSON.stringify(twenty) }), twenty);
    if (!came) return null;
    came.forEach((value) => values.set(value.id, value));
  }
  const questions = pool.questions.map((question): FullQuestion => {
    const { scale, us, metric } = values.get(question.id)!;
    return { ...question, scale, us: { ...question.us, ...us }, metric: { ...question.metric, ...metric } };
  });
  return { invented: pool.invented, questions };
}

/** The names of the fields that differ: "us.trueValue". */
function differences(a: object, b: object, at = ''): string[] {
  return Object.entries(a).flatMap(([name, value]) => {
    const other = (b as Record<string, unknown>)[name];
    if (typeof value === 'object') return differences(value as object, other as object, `${at}${name}.`);
    return value === other ? [] : [`${at}${name}`];
  });
}

/** What is not the same in the file and on the server, by id and field. */
function compare(file: FullPool, served: FullPool): string[] {
  const inFile = new Map(file.questions.map((question) => [question.id, question]));
  const onServer = new Map(served.questions.map((question) => [question.id, question]));
  const flat = (question: FullQuestion) => [toServed(question), toServedValue(question)];
  return [
    ...(file.invented === served.invented ? [] : ['one of them holds invented questions, and the other real ones']),
    ...[...inFile].flatMap(([id, question]) => {
      const other = onServer.get(id);
      if (!other) return [`${id}: in the file, and not served`];
      const fields = new Set(differences(flat(question), flat(other)).map((field) => field.replace(/^\d\./, '')));
      return fields.size > 0 ? [`${id}: differs in ${[...fields].join(', ')}`] : [];
    }),
    ...[...onServer.keys()]
      .filter((id) => !inFile.has(id))
      .map((id) => `${id}: served, and not in the file. Whoever has this question could not open their answers any more`),
  ];
}

/** Asks an address for all it serves, and says whether that is the file. Only ids are sent, and only ids are shown. */
export async function compareServed(args: string[], tools: Tools): Promise<boolean> {
  const { print } = tools;
  const [address, path] = args;
  if (!address || !path || args.length !== 2 || !/^https:\/\/|^http:\/\/localhost[:/]/.test(address)) {
    print('Give the address of the app, which begins with https://, and the path of the question file.');
    return false;
  }
  const file = await readPool(path, tools);
  if (!file) return false;
  const served = await askAll(address, tools.fetch).catch(() => null);
  if (!served) {
    print('The server did not give its questions and true values. The setting may be missing or faulty.');
    return false;
  }
  print(`Served: ${served.questions.length} questions. Fingerprint ${fingerprint(served)}.`);
  const found = compare(file, served);
  found.forEach((line) => print(`  ${line}`));
  print(found.length === 0 ? 'What is served is the file.' : 'What is served is NOT the file.');
  return found.length === 0;
}
