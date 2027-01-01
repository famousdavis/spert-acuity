// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

describe('the files served as they are', () => {
  const sources = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', 'src', 'index.html'], { encoding: 'utf-8' })
    .split('\0')
    .filter((path) => path && !path.includes('__tests__'));
  const asked = new Set(
    sources.flatMap((path) =>
      [...readFileSync(path, 'utf-8').matchAll(/["'(]\/([\w.-]+\.(?:png|js|svg|ico|pdf|txt))["')]/g)].map((m) => m[1]!),
    ),
  );

  it('are all asked for, and everything asked for is there', () => {
    // Everything in public/ is published, so a file nobody asks for is a mistake too.
    expect([...asked].sort()).toEqual(readdirSync('public').sort());
  });
});
