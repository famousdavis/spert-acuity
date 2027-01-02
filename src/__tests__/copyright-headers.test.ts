// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Every source file carries the SPERT® Suite copyright header. `LICENSE` adds terms
 * under GPL v3 Section 7, which requires a source file to state them or say where they
 * are. The header's third line is that notice.
 *
 * This repository's own files say 2027. The suite's shared files keep their own year.
 */

/** Files the suite shares byte for byte. Named one by one, never by pattern. */
const SHARED = new Map<string, string>([
  ['scripts/shipgate.mjs', 'the ship gate, identical in every suite repository'],
  ['scripts/verify-sync.mjs', 'the post-merge check, identical in every suite repository'],
  ['scripts/measure-complexity.mjs', 'the complexity tool, identical wherever the rule is used'],
  ['.github/workflows/shipgate.yml', 'the gate workflow, identical in every suite repository'],
  ['scripts/release-notes.mjs', 'the release notes script, identical in every suite repository'],
  ['.github/workflows/release.yml', 'the release workflow, identical in every suite repository'],
  ['src/styles/spert-frame.css', "the suite's frame, identical in every app that has it"],
]);

/** Floor, so that an empty list cannot pass: about 90% of the 110 files in scope. */
const MIN_FILES = 99;

/** The parts of the repository that hold source files today. */
const CLAUSES = ['api', 'index.html', 'public', 'root-config', 'scripts', 'src-code', 'src-css', 'workflows'];

const CODE_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);

const LINE_1_OWN = 'Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.';
const LINE_1_SHARED = /^Copyright \(C\) \d{4} William W\. Davis, MSPM, PMP\. All rights reserved\.$/;
const LINE_2 = 'Licensed under the GNU General Public License v3.0.';
const LINE_3 = 'See LICENSE file in the project root for full license text.';

/** Which part of the repository a path belongs to, or null if it is out of scope. */
function clauseOf(path: string): string | null {
  const ext = extname(path);
  if (path === 'index.html') return 'index.html';
  if (/^\.github\/workflows\/[^/]+\.ya?ml$/.test(path)) return 'workflows';
  if (path.startsWith('src/') && ext === '.css') return 'src-css';
  if (!CODE_EXT.has(ext)) return null;
  if (path.startsWith('src/')) return 'src-code';
  if (path.startsWith('api/')) return 'api';
  if (path.startsWith('public/')) return 'public';
  if (path.startsWith('scripts/')) return 'scripts';
  return path.includes('/') ? null : 'root-config';
}

/** Strip comment framing, so that one comparison covers every accepted form. */
function strip(line: string): string {
  return line
    .replace(/^\s*(\/\/|\/\*|<!--|\*|#)\s?/, '')
    .replace(/\s*(\*\/|-->)\s*$/, '')
    .trim();
}

/** The framing must suit the file type, and a block comment must close. */
function framingProblem(path: string, header: string[], next: string): string | null {
  const [first = '', , third = ''] = header;
  const ext = extname(path);
  if (ext === '.html') {
    return first.startsWith('<!--') && third.trimEnd().endsWith('-->') ? null : 'expected <!-- -->';
  }
  if (ext === '.css') {
    const closes = third.trimEnd().endsWith('*/') || next.trim() === '*/';
    return /^\/\*(?!\*)/.test(first) && closes ? null : 'expected /* */, closed, and not /**';
  }
  const mark = CODE_EXT.has(ext) ? '//' : '#';
  return header.every((line) => line.startsWith(mark)) ? null : `expected ${mark} on all three lines`;
}

/** null if the file is fine, otherwise the reason it is not. */
function headerProblem(path: string): string | null {
  const lines = readFileSync(path, 'utf-8').split('\n');
  const start = lines[0]?.startsWith('#!') ? 1 : 0;
  const header = lines.slice(start, start + 3);
  const [first = '', second = '', third = ''] = header.map(strip);

  if (!LINE_1_SHARED.test(first)) return 'no copyright header';
  if (!SHARED.has(path) && first !== LINE_1_OWN) {
    return 'the year is not 2027, and this file is not on the shared list';
  }
  if (second !== LINE_2) return 'header line 2 does not match';
  if (third !== LINE_3) return 'header line 3 does not match';
  return framingProblem(path, header, lines[start + 3] ?? '');
}

describe('copyright headers', () => {
  // Untracked files count too, so that a new file cannot pass here and fail in CI.
  // A file deleted but still in the index is left to the shared-file check.
  const list = (...args: string[]) =>
    execFileSync('git', ['ls-files', '-z', ...args], { encoding: 'utf-8' }).split('\0').filter(Boolean);
  const deleted = new Set(list('--deleted'));
  const files = list('--cached', '--others', '--exclude-standard').filter((path) => !deleted.has(path));
  const inScope = files.filter((path) => clauseOf(path) !== null);

  it('finds files to check, in every part of the repository that holds source', () => {
    expect(inScope.length).toBeGreaterThanOrEqual(MIN_FILES);
    expect([...new Set(inScope.map(clauseOf))].sort()).toEqual(CLAUSES);
  });

  it('names only shared files that exist', () => {
    expect([...SHARED.keys()].filter((path) => !inScope.includes(path))).toEqual([]);
  });

  it('finds the header on every file', () => {
    const problems = inScope.map((file) => ({ file, problem: headerProblem(file) }));
    expect(problems.filter(({ problem }) => problem !== null)).toEqual([]);
  });
});
