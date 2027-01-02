// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { vi } from 'vitest';

import App from '../../../App';
import { inventedSource } from '../../../assessment/inventedPool';
import type { QuestionSource, TrueValue } from '../../../assessment/questions';
import type { AcuityRecord } from '../../../assessment/record';
import { RECORD_KEY } from '../../../assessment/store';

export const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
export const main = () => screen.getByRole('main');
export const heading = () => text(screen.getByRole('heading', { level: 1 }));
export const paragraphs = (el: Element = main()) => [...el.querySelectorAll('p')].map(text);
export const box = (name: 'Low' | 'High') => screen.getByRole<HTMLInputElement>('textbox', { name: new RegExp(`^${name} `) });
export const stored = () => JSON.parse(localStorage.getItem(RECORD_KEY) ?? 'null') as AcuityRecord;

/** The invented questions, counting both calls. */
export function counted(base: QuestionSource = inventedSource) {
  return { invented: base.invented, questions: vi.fn(base.questions), trueValues: vi.fn(base.trueValues) };
}

/** Waits for what the source answers, which the invented one does at once. */
export const settle = () => act(async () => {});

export async function open(source: QuestionSource = inventedSource): Promise<void> {
  render(<App source={source} />);
  await settle();
}

export async function press(name: string): Promise<void> {
  fireEvent.click(within(main()).getByRole('button', { name }));
  await settle();
}

export function type(name: 'Low' | 'High', value: string | number): void {
  fireEvent.change(box(name), { target: { value: String(value) } });
}

export async function begin(): Promise<void> {
  await press('Start the Baseline');
  await press('Begin');
}

/** Types one range and presses Next. */
export async function answer(low: string | number, high: string | number): Promise<void> {
  type('Low', low);
  type('High', high);
  await press('Next');
}

export type Plan = (value: TrueValue, index: number) => [low: string | number, high: string | number];

/** Answers every open question through the boxes, from the home screen to "That was the last question". */
export async function sit(plan: Plan, source: QuestionSource = inventedSource): Promise<void> {
  await begin();
  const ids = stored().baseline.questions;
  const values = await source.trueValues(ids);
  for (const [index, value] of values.entries()) {
    await answer(...plan(value, index));
    // A range that is refused would leave the next one typed into the same question.
    if (stored().baseline.answers.length !== index + 1) throw new Error(`Question ${index + 1} was not answered.`);
  }
}
