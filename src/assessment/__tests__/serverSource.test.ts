// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// @vitest-environment node

import { afterEach, describe, expect, it, vi } from 'vitest';

import { serverSource } from '../serverSource';
import { inventedSource, pool } from './invented';

const ids = pool.questions.slice(0, 20).map(({ id }) => id);
const replies = (body: unknown, init?: ResponseInit) => {
  const call = vi.fn<typeof fetch>(async () => (typeof body === 'string' ? new Response(body, init) : Response.json(body, init)));
  vi.stubGlobal('fetch', call);
  return call;
};
afterEach(() => vi.unstubAllGlobals());

describe('asking the server', () => {
  const PRIVATE = { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: expect.any(AbortSignal) as AbortSignal };

  it('for the questions: with no input', async () => {
    const call = replies(pool);
    expect(await serverSource.questions()).toEqual(pool);
    expect(call.mock.calls).toEqual([['/api/questions', { ...PRIVATE, method: 'GET' }]]);
  });

  it('for true values: with the 20 ids and nothing else, in an order that says nothing', async () => {
    const values = await inventedSource.trueValues(ids);
    const call = replies(values);
    const asked = [...ids].reverse();
    expect(await serverSource.trueValues(asked)).toEqual(values);
    expect(asked[0]).toBe(ids[19]);
    expect(call.mock.calls).toEqual([['/api/true-values', { ...PRIVATE, method: 'POST', body: JSON.stringify(ids) }]]);
  });

  it.each<[string, unknown, ResponseInit?]>([
    ['a refusal', '', { status: 400 }],
    ['a setting that is missing', '', { status: 503 }],
    ['a good body with a bad status', pool, { status: 500 }],
    ['the page of the app', '<!doctype html><title>x</title>'],
    ['something that is not a pool', { questions: [] }],
    ['half a pool', { ...pool, questions: pool.questions.slice(0, 33) }],
    ['true values of other questions', [{ id: 't99a' }]],
  ])('takes %s for no reply', async (_, body, init) => {
    replies(body, init);
    await expect(serverSource.questions()).rejects.toThrow();
    await expect(serverSource.trueValues(ids)).rejects.toThrow();
  });

  it('gives up after 20 seconds', async () => {
    const limit = vi.spyOn(AbortSignal, 'timeout');
    replies(pool);
    await serverSource.questions();
    expect(limit).toHaveBeenCalledWith(20_000);
    limit.mockRestore();
  });
});
