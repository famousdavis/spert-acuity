// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// @vitest-environment node

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import ts from 'typescript';
import { afterAll, describe, expect, it } from 'vitest';

import { inventedPool, pool } from '../../assessment/__tests__/invented';
import { SETTING, writeSetting } from '../setting';

/**
 * Vercel compiles each file by itself and runs the result in plain Node, which finds no import without its ".js". Vite
 * and the typecheck do not mind, so only this test would tell.
 */
const functions = readdirSync('api');
const out = mkdtempSync(join(tmpdir(), 'acuity-functions-'));
afterAll(() => rmSync(out, { recursive: true, force: true }));

/** Compiles a file and everything it imports. Gives the files it took. */
function compile(path: string, done = new Set<string>()): Set<string> {
  if (done.has(path)) return done;
  done.add(path);
  const compilerOptions = { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 };
  const { outputText } = ts.transpileModule(readFileSync(path, 'utf8'), { fileName: path, compilerOptions });
  const to = join(out, path.replace(/ts$/, 'js'));
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, outputText);
  for (const [, from] of outputText.matchAll(/from '(\.[^']+)'/g)) {
    compile(join(dirname(path), from!.replace(/(\.js)?$/, '.ts')), done);
  }
  return done;
}

describe('the functions, as Vercel runs them', () => {
  const files = [...functions.reduce((done, name) => compile(join('api', name), done), new Set<string>())].sort();

  it('are two, made of these files and no test or question', () => {
    expect(functions.sort()).toEqual(['questions.ts', 'true-values.ts']);
    expect(files).toEqual([
      'api/questions.ts', 'api/true-values.ts', 'src/assessment/digits.ts', 'src/assessment/pool.ts',
      'src/assessment/questions.ts', 'src/scoring/ranges.ts', 'src/server/replies.ts', 'src/server/setting.ts',
    ]);
    const source = files.map((path) => readFileSync(path, 'utf8')).join('\n');
    expect(pool.questions.filter(({ words }) => source.includes(words))).toEqual([]);
  });

  it('load in plain Node and answer', () => {
    writeFileSync(join(out, 'package.json'), '{"type":"module"}');
    writeFileSync(join(out, 'ask.js'), `
      import questions from './api/questions.js';
      import values from './api/true-values.js';
      const all = await (await questions.fetch(new Request('https://x.example/api/questions'))).json();
      const body = JSON.stringify(all.questions.slice(0, 20).map(({ id }) => id));
      const twenty = await (await values.fetch(new Request('https://x.example/api/true-values', { method: 'POST', body }))).json();
      console.log(all.questions.length, twenty.length);
    `);
    const env = { ...process.env, [SETTING]: writeSetting(inventedPool) };
    expect(execFileSync(process.execPath, [join(out, 'ask.js')], { env, encoding: 'utf8' }).trim()).toBe('65 20');
  });
});
