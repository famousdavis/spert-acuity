// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/** More digits than this and a computer may not hold the number exactly. */
const MOST_DIGITS = 15;
export const MOST_DECIMALS = 6;

/** The number with these digits before and after its decimal point, or null if it has none or too many. */
export function fromDigits(whole: string, decimals: string, negative: boolean): number | null {
  const left = whole.replace(/^0+/, '');
  const right = decimals.replace(/0+$/, '');
  if (whole + decimals === '' || right.length > MOST_DECIMALS || left.length + right.length > MOST_DIGITS) return null;
  const size = Number(`${left || '0'}.${right || '0'}`);
  // Never minus zero, which would be shown as "-0".
  return negative && size > 0 ? -size : size;
}

/** Whether a number is one that a person could type, so that nothing else gets in through a code or a question file. */
export function isTypable(value: unknown): value is number {
  if (typeof value !== 'number' || Object.is(value, -0)) return false;
  const [, sign, whole = '', decimals = ''] = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(value)) ?? [];
  return fromDigits(whole, decimals, sign === '-') === value;
}
