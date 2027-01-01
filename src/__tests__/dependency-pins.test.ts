// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

interface Manifest {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
}

/** These hold the direct pins only. The age of the whole lockfile is checked by hand after an install. */
describe('dependency pins', () => {
  it('gives every direct dependency one exact version', () => {
    const manifest = JSON.parse(readFileSync('package.json', 'utf-8')) as Manifest;
    const pins = Object.entries({ ...manifest.dependencies, ...manifest.devDependencies });
    expect(pins.length).toBeGreaterThan(0);
    expect(pins.filter(([, version]) => !/^\d+\.\d+\.\d+$/.test(version))).toEqual([]);
  });

  it('keeps the npm settings that refuse a version younger than 60 days and save exact pins', () => {
    const settings = readFileSync('.npmrc', 'utf-8').split('\n');
    expect(settings).toContain('min-release-age=60');
    expect(settings).toContain('save-exact=true');
  });
});
