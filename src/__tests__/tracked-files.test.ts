// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * This repository is public, so a tracked file is a published file. `.gitignore` only
 * hides a file from `git status`; it does nothing once the file has been added.
 */
const ALLOWED_MARKDOWN = ['CHANGELOG.md'];

describe('tracked files', () => {
  const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf-8' })
    .split('\0')
    .filter(Boolean);

  it('can see the tracked files', () => {
    expect(tracked).toContain('LICENSE');
  });

  it('holds no markdown file outside the allowlist', () => {
    expect(tracked.filter((path) => /\.md$/i.test(path))).toEqual(ALLOWED_MARKDOWN);
  });

  it('holds no environment file', () => {
    expect(tracked.filter((path) => basename(path).startsWith('.env'))).toEqual([]);
  });
});
