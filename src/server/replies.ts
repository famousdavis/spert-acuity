// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { areTwentyIds, toServed, toServedValue } from '../assessment/pool.js';
import type { FullPool } from '../assessment/questions.js';
import { readSetting, SETTING } from './setting.js';

/** Twenty ids take less than 300 bytes. */
const MOST_BYTES = 1000;

const HEADERS = { 'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'same-origin' };

/** Every refusal is the same, and says nothing of what was wrong or of what the server holds. */
const refused = () => new Response(null, { status: 400, headers: HEADERS });
/** The setting is missing or faulty. */
const unavailable = () => new Response(null, { status: 503, headers: HEADERS });
const reply = (value: unknown) => Response.json(value, { headers: HEADERS });

/** A browser says when a request comes from another site's page. Anything that is not a browser says nothing. */
const fromHere = (request: Request) => ['same-origin', null].includes(request.headers.get('sec-fetch-site'));

/** Reads the body up to the limit, or gives null. What is announced is not believed, so the bytes are counted. */
async function readShort(request: Request): Promise<string | null> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.length;
    if (size > MOST_BYTES) return null;
    chunks.push(chunk);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/** The last setting read, and its pool, so that it is unpacked once and not for every request. */
let last: { text: string | undefined; pool: FullPool | null } | null = null;

function pool(): FullPool | null {
  const text = process.env[SETTING];
  if (!last || last.text !== text) last = { text, pool: readSetting(text) };
  return last.pool;
}

/** The first call: every question, without its true value, spans and scale. It takes no input. */
export function questionsReply(request: Request): Response {
  if (request.method !== 'GET' || !fromHere(request)) return refused();
  const full = pool();
  return full ? reply({ invented: full.invented, questions: full.questions.map(toServed) }) : unavailable();
}

/**
 * The second call: exactly 20 different known ids in, their true values, spans and scales out, in both unit systems.
 * Anyone can ask for all of them, 20 at a time. This keeps a score honest, and the pool no secret.
 */
export async function trueValuesReply(request: Request): Promise<Response> {
  if (request.method !== 'POST' || !fromHere(request)) return refused();
  try {
    const ids: unknown = JSON.parse((await readShort(request)) ?? '');
    if (!areTwentyIds(ids)) return refused();
    const full = pool();
    if (!full) return unavailable();
    const asked = full.questions.filter(({ id }) => ids.includes(id));
    return asked.length === ids.length ? reply(asked.map(toServedValue)) : refused();
  } catch {
    return refused();
  }
}
