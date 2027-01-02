// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { RECORD_KEY } from '../../../assessment/store';
import { recordWith, seeded } from '../../../assessment/__tests__/records';
import { answer, begin, choose, heading, main, open, paragraphs, press, sit, text } from './sitting';

/**
 * The words the owner approved for taking an assessment, typed here in full, on the screen each belongs to. Those of the
 * result are in result.test.tsx, and those for mistakes and failures in flow.test.tsx. If one of these fails, the
 * screen is wrong, not the test: change a word only with his approval.
 */
const buttons = () => [...main().querySelectorAll('button')].map(text);
const progress = () => text(main().querySelector('.home-progress'));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('the home screen', () => {
  const random = seeded(1);
  const openWith = async (answered: number, finished: string | null) => {
    const record = recordWith(answered, random);
    record.baseline.finished = finished;
    localStorage.setItem(RECORD_KEY, JSON.stringify(record));
    await open();
  };

  it('with the Baseline partly done', async () => {
    await openWith(7, null);
    expect(progress()).toBe('Baseline: 7 of 20 answered.Continue the Baseline');
    expect(buttons()).toEqual(['Continue the Baseline', 'Restore your answers']);
  });

  it('with the Baseline finished', async () => {
    await openWith(20, '2027-01-12');
    expect(progress()).toBe(
      'Baseline: finished January 12, 2027.See your resultAwareness is not ready yet. Mastery is not ready yet.',
    );
    expect(buttons()).toEqual(['See your result', 'Restore your answers']);
  });

  it('with every question answered and the result not yet asked for', async () => {
    await openWith(20, null);
    expect(progress()).toBe('Baseline: 20 of 20 answered.Continue the Baseline');
    await press('Continue the Baseline');
    expect(heading()).toBe('That was the last question');
  });
});

it('the instructions', async () => {
  await open();
  await press('Start the Baseline');
  expect(heading()).toBe('Before you start');
  expect(paragraphs()).toEqual([
    'You will see 20 questions. For each one, give a low number and a high number that you are 80% sure the true value lies between.',
    'You are not expected to know the answers. Where you know little, give a wide range. Where you know more, give a narrower one.',
    'Aim to be right about 16 times in 20, not every time. A range that could never be wrong says nothing.',
    "Please don't look anything up. This is about how well you judge what you don't know, so a looked-up answer spoils your own result.",
    'You can stop at any time and come back. Your answers are kept in this browser.',
    "You can't change this after you begin.",
  ]);
  const choices = screen.getByRole('group', { name: 'Which units do you use?' });
  expect([...choices.querySelectorAll('label')].map(text)).toEqual(['Kilometers, meters and °C', 'Miles, feet and °F']);
  expect(buttons()).toEqual(['Begin']);
  await press('Begin');
  expect(text(screen.getByRole('alert'))).toBe('Choose your units first.');
  choose('metric');
  expect(text(screen.getByRole('alert'))).toBe('');
});

it('a question', async () => {
  await open();
  await begin();
  expect(heading()).toBe('Question 1 of 20');
  expect(text(main().querySelector('legend'))).toBe('I am 80% sure the true value is between:');
  expect([...main().querySelectorAll('label')].map(text)).toEqual(['Low', 'High']);
  expect(buttons()).toEqual(['Next']);
  await answer(1, 2);
  expect(heading()).toBe('Question 2 of 20');
  expect(buttons()).toEqual(['Back', 'Next']);
});

it('the end of the questions, and the code under the result', async () => {
  await open();
  await sit(() => [1, 2]);
  expect(heading()).toBe('That was the last question');
  expect(paragraphs()).toEqual([
    'You can still go back and change a range. Once you see your result, your answers are final.',
  ]);
  expect(buttons()).toEqual(['Go back', 'See my result']);

  await press('See my result');
  const code = main().querySelector('.code')!;
  expect(text(code.querySelector('h2'))).toBe('Save your code');
  expect(paragraphs(code)).toEqual([
    "Your code holds your answers. Save it now, even if you plan to come back on this device: some browsers delete a site's data after about a week without a visit. With the code, you can carry on here or in any other browser.",
    'Your name is not in it. Anyone you give it to can see your answers.',
  ]);
  expect(buttons()).toEqual(['Copy the code', 'Save as a file', 'Copy as a link']);
  // The verdict comes first, then the code, then the list.
  const order = ['[data-acuity="verdict"]', '.code', '.rows'].map((part) => main().querySelector(part)!);
  expect(order[0]!.compareDocumentPosition(order[1]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(order[1]!.compareDocumentPosition(order[2]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it('restoring', async () => {
  await open();
  await press('Restore your answers');
  expect(heading()).toBe('Restore your answers');
  expect(text(main().querySelector('label'))).toBe('Paste your code');
  expect(buttons()).toEqual(['Restore', 'Choose a file']);
});

it('every screen has one h1 and one main, and nothing that waits for a later release', async () => {
  const check = () => {
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/Baseline is not ready|Settings|Sign in|better than|grade/);
  };
  await open();
  check();
  await press('Restore your answers');
  check();
  fireEvent.click(screen.getByRole('link', { name: 'SPERT® Acuity' }));
  await press('Start the Baseline');
  check();
  fireEvent.click(screen.getByRole('link', { name: 'SPERT® Acuity' }));
  await sit(() => {
    check();
    return [1, 2];
  });
  check();
  await press('See my result');
  check();
});
