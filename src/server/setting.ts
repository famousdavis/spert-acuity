// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { gunzipSync, gzipSync } from 'node:zlib';

import { checkFullPool } from '../assessment/pool.js';
import type { FullPool } from '../assessment/questions.js';

/** The private setting of the app's Vercel project that holds the whole pool. */
export const SETTING = 'SPERTACUITY_POOL';

/** Far more than a pool takes. It keeps a damaged text from filling the memory. */
const MOST_BYTES = 2_000_000;

/**
 * Writes a pool as one line of letters, digits, "-" and "_". The owner pastes it, and takes the assessments too, so the
 * questions and true values cannot be read in it at a glance. It is a screen and not a protection: anyone who has the
 * text can turn it back. What protects the pool is that the setting is private.
 */
export function writeSetting(pool: FullPool): string {
  return gzipSync(JSON.stringify(pool), { level: 9 }).toString('base64url');
}

/**
 * Reads the setting, whole or not at all. Nothing is thrown and nothing is logged: an error from JSON.parse quotes the
 * text it failed on, and a true value does not belong in a log.
 */
export function readSetting(text: string | undefined): FullPool | null {
  try {
    const packed = (text ?? '').replace(/\s/g, '');
    if (!/^[\w-]+$/.test(packed)) return null;
    const json = gunzipSync(Buffer.from(packed, 'base64url'), { maxOutputLength: MOST_BYTES }).toString('utf8');
    return checkFullPool(JSON.parse(json)).pool;
  } catch {
    return null;
  }
}
