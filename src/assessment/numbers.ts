// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Range } from '../scoring/ranges';

/** More digits than this and a computer may not hold the number exactly. */
const MOST_DIGITS = 15;
const MOST_DECIMALS = 6;

/** A comma counts only where it separates thousands. "1,5" and "0,500" are somebody's decimals, and are refused. */
const NUMBER = /^(-?)(\d+|[1-9]\d{0,2}(?:,\d{3})+)?(?:\.(\d*))?$/;

/** Reads what a person typed, or gives null if it is not plainly one number. */
export function readNumber(text: string): number | null {
  const [, sign, whole = '', decimals = ''] = NUMBER.exec(text.trim().replace('\u2212', '-')) ?? [];
  const left = whole.replaceAll(',', '').replace(/^0+/, '');
  const right = decimals.replace(/0+$/, '');
  if (whole + decimals === '' || right.length > MOST_DECIMALS || left.length + right.length > MOST_DIGITS) return null;
  const size = Number(`${left || '0'}.${right || '0'}`);
  // Never minus zero, which would be shown as "-0".
  return sign && size > 0 ? -size : size;
}

/** Whether a number is one that `readNumber` can give, so that nothing else gets in through a code. */
export function isTypable(value: unknown): value is number {
  return typeof value === 'number' && !Object.is(value, -0) && readNumber(String(value)) === value;
}

/** Shows a number in full: the browser's own default would round 0.0004 to 0. */
export function showNumber(value: number, separators: boolean): string {
  return value.toLocaleString('en-US', { useGrouping: separators, maximumFractionDigits: MOST_DECIMALS });
}

interface Shown {
  unitAfter: string;
  separators: boolean;
}

export function showValue(value: number, { unitAfter, separators }: Shown): string {
  return `${showNumber(value, separators)} ${unitAfter}`.trim();
}

export function showRange({ lower, upper }: Range, shown: Shown): string {
  return `${showNumber(lower, shown.separators)} to ${showValue(upper, shown)}`;
}

export type Problem = 'empty' | 'not a number' | 'wrong order' | 'not above zero';

export type Checked =
  | { range: Range; problem: null }
  /** `low` and `high` say which boxes the problem is in. */
  | { range: null; problem: Problem; low: boolean; high: boolean };

/** Checks the two boxes. Equal numbers are a range: a person may be sure of a year. */
export function checkBoxes(lowText: string, highText: string, aboveZero: boolean): Checked {
  const fault = (problem: Problem, low: boolean, high: boolean): Checked => ({ range: null, problem, low, high });
  const noLow = lowText.trim() === '';
  const noHigh = highText.trim() === '';
  if (noLow || noHigh) return fault('empty', noLow, noHigh);
  const lower = readNumber(lowText);
  const upper = readNumber(highText);
  if (lower === null || upper === null) return fault('not a number', lower === null, upper === null);
  if (lower > upper) return fault('wrong order', true, true);
  if (aboveZero && lower <= 0) return fault('not above zero', true, false);
  return { range: { lower, upper }, problem: null };
}
