// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { trueValuesReply, questionsReply } from '../../../server/replies';
import { SETTING, writeSetting } from '../../../server/setting';
import { writeCode } from '../../../assessment/code';
import { questionIn, type Pool, type Units } from '../../../assessment/questions';
import { serverSource } from '../../../assessment/serverSource';
import { RECORD_KEY } from '../../../assessment/store';
import { inventedPool, inventedSource, pool } from '../../../assessment/__tests__/invented';
import { recordWith, seeded } from '../../../assessment/__tests__/records';
import { answer, begin, box, choose, heading, main, open, press, settle, sit, stored, text, UNITS_WORDS } from './sitting';

const radio = (units: Units) => within(main()).getByRole<HTMLInputElement>('radio', { name: UNITS_WORDS[units] });
const alerts = () => within(main()).getAllByRole('alert').map(text).join('');
const home = () => fireEvent.click(screen.getByRole('link', { name: 'SPERT® Acuity' }));
const asked = (units: Units) => questionIn(units, pool.questions.find(({ id }) => id === stored().baseline.questions[0])!);

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('the choice of units', () => {
  it('is not made for anyone, and nothing is dealt without it', async () => {
    const source = { ...inventedSource, questions: vi.fn(inventedSource.questions) };
    await open(source);
    await press('Start the Baseline');
    expect([radio('metric').checked, radio('us').checked]).toEqual([false, false]);
    expect(alerts()).toBe('');
    for (let times = 0; times < 2; times += 1) {
      await press('Begin');
      expect(alerts()).toBe('Choose your units first.');
      expect(screen.getByRole('group').getAttribute('aria-describedby')).toBe('units-note units-problem');
      expect(heading()).toBe('Before you start');
      expect(localStorage).toHaveLength(0);
    }
    choose('us');
    expect(alerts()).toBe('');
    expect(screen.getByRole('group').getAttribute('aria-describedby')).toBe('units-note');
    await press('Begin');
    expect(heading()).toBe('Question 1 of 20');
  });

  it.each(['metric', 'us'] as const)('%s: is in the record before the first answer, and decides what the boxes say', async (units) => {
    await open();
    await begin(units);
    expect(stored()).toMatchObject({ format: 2, units, baseline: { answers: [] } });
    expect(box('Low').getAttribute('aria-labelledby')).toBe('low-name low-unit');
    expect(text(document.getElementById('low-unit'))).toBe(asked(units).unitBeside);
  });

  it('can be changed until Begin, and the last one counts', async () => {
    await open();
    await press('Start the Baseline');
    choose('us');
    choose('metric');
    expect([radio('metric').checked, radio('us').checked]).toEqual([true, false]);
    await press('Begin');
    expect(stored().units).toBe('metric');
  });

  it('is not offered again once the Baseline has begun', async () => {
    await open();
    await begin('metric');
    await answer(1, 2);
    home();
    await settle();
    expect(within(main()).queryByRole('button', { name: 'Start the Baseline' })).toBeNull();
    await press('Continue the Baseline');
    expect(screen.queryAllByRole('radio')).toEqual([]);
    expect(stored().units).toBe('metric');
  });

  it('stands still while the questions load, so that what is chosen is what is dealt', async () => {
    let arrive = () => {};
    await open({ ...inventedSource, questions: () => new Promise<Pool>((ready) => (arrive = () => ready(pool))) });
    await begin('us');
    expect(text(within(main()).getByRole('status'))).toBe('Loading…');
    expect(screen.getByRole<HTMLFieldSetElement>('group').disabled).toBe(true);
    await act(async () => arrive());
    expect(stored().units).toBe('us');
  });

  it('of another tab holds, if that tab began first', async () => {
    await open();
    await press('Start the Baseline');
    choose('metric');
    const theirs = recordWith(3, seeded(41));
    localStorage.setItem(RECORD_KEY, JSON.stringify(theirs));
    await press('Begin');
    expect(stored()).toEqual(theirs);
    expect(heading()).toBe('Question 4 of 20');
    expect(text(document.getElementById('low-unit'))).toBe(questionIn('us', pool.questions.find(({ id }) => id === theirs.baseline.questions[3])!).unitBeside);
  });

  it('of a record that is brought back comes with it, and no tab goes on in the old units', async () => {
    await open();
    await begin('us');
    const mine = stored();
    act(() => {
      localStorage.setItem(RECORD_KEY, JSON.stringify({ ...mine, units: 'metric' }));
      window.dispatchEvent(new StorageEvent('storage'));
    });
    // The same deal in other units is another record: this tab leaves the question it was on.
    expect(heading()).toBe('Your assessment');
    await press('Restore your answers');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: writeCode(recordWith(20, seeded(42), true, 'metric')) } });
    await press('Restore');
    expect(stored().units).toBe('metric');
  });
});

describe('a temperature that can be below zero in °C and not in °F', () => {
  /** A Baseline that opens on it. */
  const opening = (units: Units) => {
    for (let seed = 0; ; seed += 1) {
      const record = recordWith(0, seeded(seed), false, units);
      if (record.baseline.questions[0] === 't31a') return record;
    }
  };

  it.each([
    ['metric', 'text', 'Question 2 of 20', ''],
    ['us', 'decimal', 'Question 1 of 20', 'Your low number must be above zero.'],
  ] as const)('%s: has the keyboard and the limit of its own units', async (units, keyboard, then, problem) => {
    localStorage.setItem(RECORD_KEY, JSON.stringify(opening(units)));
    await open();
    await press('Continue the Baseline');
    expect(box('Low').inputMode).toBe(keyboard);
    await answer(-5, 20);
    expect(heading()).toBe(then);
    expect(alerts()).toBe(problem);
  });
});

describe('the whole way, through the functions themselves', () => {
  it.each(['metric', 'us'] as const)('a sitting in %s units sends 20 ids once, and nothing else ever', async (units) => {
    vi.stubEnv(SETTING, writeSetting(inventedPool));
    const sent: [string, string, string | null][] = [];
    vi.stubGlobal('fetch', async (path: string, { method, body }: RequestInit) => {
      sent.push([method!, path, (body as string) ?? null]);
      const request = { method, headers: new Headers(), body: body ? [new TextEncoder().encode(body as string)] : null } as unknown as Request;
      return path === '/api/questions' ? questionsReply(request) : trueValuesReply(request);
    });
    await open(serverSource);
    expect(text(document.querySelector('[data-sf="notices"]'))).toBe('These are test questions. Their true values are made up.');
    const side = (id: string) => inventedPool.questions.find((one) => one.id === id)![units];
    await sit((_, i) => {
      const { trueValue } = side(stored().baseline.questions[i]!);
      return [trueValue, trueValue];
    }, inventedSource, units);
    expect(sent).toEqual([['GET', '/api/questions', null]]);
    await press('See my result');
    expect(sent.slice(1)).toEqual([['POST', '/api/true-values', JSON.stringify([...stored().baseline.questions].sort())]]);
    expect(text(main())).toContain('20 of your 20 ranges held the true value.');
  });
});
