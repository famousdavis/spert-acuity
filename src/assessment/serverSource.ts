// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { checkPool, checkTrueValues } from './pool';
import type { QuestionSource } from './questions';

/** A call that takes longer than this has failed. */
const MOST_MS = 20_000;

/** Nothing goes with a request but what is given here: no cookie, and not the address the person is at. */
async function ask(address: string, request: RequestInit): Promise<unknown> {
  const reply = await fetch(address, {
    ...request,
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(MOST_MS),
  });
  if (!reply.ok) throw new Error('The server refused.');
  return reply.json();
}

/** A reply that is not what was asked for counts as no reply. */
function whole<T>(checked: T | null): T {
  if (checked === null) throw new Error('The reply is not what was asked for.');
  return checked;
}

/** The app's own server. The ids go sorted, so that not even the order in which they were asked is told. */
export const serverSource: QuestionSource = {
  questions: async () => whole(checkPool(await ask('/api/questions', { method: 'GET' }))),
  trueValues: async (ids) => {
    const body = JSON.stringify([...ids].sort());
    return whole(checkTrueValues(await ask('/api/true-values', { method: 'POST', body }), ids));
  },
};
