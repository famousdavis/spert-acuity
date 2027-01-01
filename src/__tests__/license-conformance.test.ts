// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

/**
 * `LICENSE` is one file shared across the SPERT® Suite. The canonical copy lives in
 * the landing-page repository, and only line 4, the repository URL, differs.
 *
 * If this fails, do not edit LICENSE to satisfy it. Copy the canonical file again and
 * set line 4. Change the hash only when the canonical file itself changed on purpose.
 */
const SUITE_LICENSE_BODY_SHA256 =
  '1e6f03b041f4a5f42a3d50b554657371742c9ffca7608028129621130222effe';

const REPO_URL = 'https://github.com/spert-suite/spert-acuity';

describe('LICENSE conformance with the canonical SPERT® Suite licence', () => {
  const lines = readFileSync('LICENSE', 'utf-8').split('\n');

  it('names this repository on line 4', () => {
    expect(lines[3]).toBe(`Project repository: ${REPO_URL}`);
  });

  it('is byte-identical to the canonical licence apart from that line', () => {
    const normalised = [...lines.slice(0, 3), 'Project repository: <REPO-URL>', ...lines.slice(4)].join('\n');
    const actual = createHash('sha256').update(normalised).digest('hex');
    expect(actual, 'LICENSE has drifted from the canonical SPERT® Suite licence').toBe(
      SUITE_LICENSE_BODY_SHA256,
    );
  });
});
