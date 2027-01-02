// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Range } from '../scoring/ranges';
import { fromDigits, MOST_DECIMALS } from './digits';

export interface NumberFormat {
  /** Reads what a person typed, or gives null if it is not plainly one number. `decimals`: see `strayDecimal`. */
  read(text: string, decimals?: boolean): number | null;
  /** Shows a number in full: a browser left to itself would round 0.0004 to 0. */
  show(value: number, separators: boolean): string;
  /** Shows a number with exactly one decimal. */
  showTenths(value: number): string;
}

/** Marks without a shape of their own. An Arabic or Hebrew format puts one before a minus. */
const UNSEEN = /[\u200e\u200f\u061c]/g;

/** One spelling for characters that look alike: what a keyboard types is often not what a format writes. */
const plain = (text: string) =>
  text
    .replace(UNSEEN, '')
    .trim()
    .replace(/[\u00a0\u2009\u202f]/g, ' ')
    .replace(/\u2019/g, "'")
    .replace('\u2212', '-');

/**
 * The other region's decimal mark, on a question whose answers need decimals: a phone set to English and bought in
 * Germany has a comma on its number pad and no point. It counts only where it can be read one way: one mark in the
 * whole text, with one or two digits after it, or any digits if only a zero stands before it.
 */
function strayDecimal(text: string, mark: string): RegExpExecArray | null {
  const other = mark === ',' ? '\\.' : ',';
  return new RegExp(`^(\\d*)${other}(\\d{1,2})$`).exec(text) ?? new RegExp(`^(0)${other}(\\d+)$`).exec(text);
}

/**
 * Reads and shows numbers as one region writes them, with its separators and no others, always with the digits 0 to 9.
 * Without a name it is the format of the person's own device.
 */
export function numberFormat(locale?: string): NumberFormat {
  const make = (options: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(locale, { numberingSystem: 'latn', maximumFractionDigits: MOST_DECIMALS, ...options });
  const grouped = make({});
  const ungrouped = make({ useGrouping: false });
  const tenths = make({ minimumFractionDigits: 1, maximumFractionDigits: 1 });
  // Spain and others write 1234 but 12.345. Both 1234 and 1.234 are read there, so this one always groups.
  const always = make({ useGrouping: true });
  const parts = always.formatToParts(1234567.5);
  // Between two letters, because a space alone would be trimmed away.
  const mark = (type: 'group' | 'decimal') =>
    plain(`x${parts.filter((part) => part.type === type).map(({ value }) => value).slice(0, 1).join('')}x`).slice(1, -1);
  const group = mark('group');
  const decimal = mark('decimal');

  /** The digits before the decimal mark. Separators count only where this region puts them: "1,5" is not fifteen. */
  function wholeDigits(text: string): string | null {
    if (/^\d*$/.test(text)) return text;
    const digits = text.replaceAll(group, '');
    return /^\d{1,15}$/.test(digits) && plain(always.format(Number(digits))) === text ? digits : null;
  }

  return {
    read(text, decimals = false) {
      const typed = plain(text);
      const negative = typed.startsWith('-');
      const size = negative ? typed.slice(1) : typed;
      const stray = decimals ? strayDecimal(size, decimal) : null;
      if (stray) return fromDigits(stray[1]!, stray[2]!, negative);
      const [before = '', after = '', ...more] = size.split(decimal);
      const whole = wholeDigits(before);
      return whole === null || more.length > 0 || !/^\d*$/.test(after) ? null : fromDigits(whole, after, negative);
    },
    show: (value, separators) => (separators ? grouped : ungrouped).format(value),
    showTenths: (value) => tenths.format(value),
  };
}

/** The format of the device the app runs on. */
export const device = numberFormat();

interface Shown {
  unitAfter: string;
  separators: boolean;
}

export function showValue(value: number, { unitAfter, separators }: Shown, format = device): string {
  return `${format.show(value, separators)} ${unitAfter}`.trim();
}

export function showRange({ lower, upper }: Range, shown: Shown, format = device): string {
  return `${format.show(lower, shown.separators)} to ${showValue(upper, shown, format)}`;
}

export type Problem = 'empty' | 'not a number' | 'wrong order' | 'not above zero';

export type Checked =
  | { range: Range; problem: null }
  /** `low` and `high` say which boxes the problem is in. */
  | { range: null; problem: Problem; low: boolean; high: boolean };

interface Asked {
  aboveZero: boolean;
  decimals: boolean;
}

/** Checks the two boxes. Equal numbers are a range: a person may be sure of a year. */
export function checkBoxes(lowText: string, highText: string, asked: Asked, format = device): Checked {
  const fault = (problem: Problem, low: boolean, high: boolean): Checked => ({ range: null, problem, low, high });
  const noLow = lowText.trim() === '';
  const noHigh = highText.trim() === '';
  if (noLow || noHigh) return fault('empty', noLow, noHigh);
  const lower = format.read(lowText, asked.decimals);
  const upper = format.read(highText, asked.decimals);
  if (lower === null || upper === null) return fault('not a number', lower === null, upper === null);
  if (lower > upper) return fault('wrong order', true, true);
  if (asked.aboveZero && lower <= 0) return fault('not above zero', true, false);
  return { range: { lower, upper }, problem: null };
}
