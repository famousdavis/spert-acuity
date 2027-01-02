// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { readFileSync } from 'node:fs';

import { readQuestionFile } from '../../server/questionFile';
import { toServed, toServedValue } from '../pool';
import { trueValueIn, type Pool, type QuestionSource, type TrueValue, type Units } from '../questions';

/**
 * Made-up questions. Every place, person and number in them is invented, and none of it comes from the questions a
 * person will be asked. The first 48 are those of 0.4.0, whose codes and records must stay readable.
 */
export const INVENTED_PATH = 'src/assessment/__tests__/invented-questions.jsonl';
export const inventedFile = readFileSync(INVENTED_PATH, 'utf8');
export const inventedPool = readQuestionFile(inventedFile).pool!;
export const pool: Pool = { invented: true, questions: inventedPool.questions.map(toServed) };

const byId = new Map(inventedPool.questions.map((question) => [question.id, question]));

/** Answers both calls at once, without the server. What the server itself does is tested in src/server. */
export const inventedSource: QuestionSource = {
  questions: async () => pool,
  trueValues: async (ids) => ids.map((id) => toServedValue(byId.get(id)!)),
};

/** The same questions, said to be real. */
export const realSource: QuestionSource = { ...inventedSource, questions: async () => ({ ...pool, invented: false }) };

export async function trueValuesIn(units: Units, ids: readonly string[], source = inventedSource): Promise<TrueValue[]> {
  return (await source.trueValues(ids)).map((value) => trueValueIn(units, value));
}
