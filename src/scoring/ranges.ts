// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/** How a question's values are compared: by difference (years) or by ratio (populations). */
export type Scale = 'linear' | 'ratio';

/** The lowest and highest values a sensible person could give, and the scale they sit on. */
export interface Span {
  scale: Scale;
  spanLowest: number;
  spanHighest: number;
}

export interface Question extends Span {
  trueValue: number;
}

/** A person's answer to one question. */
export interface Range {
  lower: number;
  upper: number;
}

/**
 * An open range covers all but the first and last 2.5% of the span. The extra billionth
 * is for rounding: 0.1 into a span of 4 is 2.5%, but a computer makes it slightly more.
 */
const OPEN_MARGIN = 0.025 + 1e-9;

export function isValidRange({ lower, upper }: Range): boolean {
  return Number.isFinite(lower) && Number.isFinite(upper) && lower <= upper;
}

/**
 * The truth must lie inside the span, and a ratio scale has no place for zero or less.
 * Types are checked too, because questions are loaded from a file: a missing true value
 * would otherwise be read as 0, and a misspelt scale as a ratio.
 */
export function isValidQuestion({ scale, spanLowest, spanHighest, trueValue }: Question): boolean {
  return (
    isValidRange({ lower: spanLowest, upper: spanHighest }) &&
    Number.isFinite(trueValue) &&
    spanLowest < spanHighest &&
    spanLowest <= trueValue &&
    trueValue <= spanHighest &&
    (scale === 'linear' || (scale === 'ratio' && spanLowest > 0))
  );
}

/** Both ends count as inside. */
export function isHit({ lower, upper }: Range, trueValue: number): boolean {
  return lower <= trueValue && trueValue <= upper;
}

/**
 * A value's place on the question's scale. People do answer "0 to 40,000" on a ratio
 * question, where zero has no place. It is read as "from the bottom", so a value at or
 * below zero counts as the span's lowest.
 */
function onScale({ scale, spanLowest }: Span, value: number): number {
  if (scale === 'linear') return value;
  return Math.log(value > 0 ? value : spanLowest);
}

/** Whether a range covers nearly the whole span, and so says nothing. */
export function isOpen(span: Span, { lower, upper }: Range): boolean {
  const bottom = onScale(span, span.spanLowest);
  const top = onScale(span, span.spanHighest);
  const margin = OPEN_MARGIN * (top - bottom);
  return onScale(span, lower) - bottom <= margin && top - onScale(span, upper) <= margin;
}

/**
 * Where the true value fell, measured from the middle of the range in half-widths: 0 is
 * the middle, 1 the upper end, -1 the lower end, and 3 is two half-widths above the top.
 * A range of no width gives 0 if it is exactly right and is infinitely far off if not.
 * Expects a valid question and a valid range.
 */
export function position(question: Question, range: Range): number {
  const { trueValue } = question;
  const hit = isHit(range, trueValue);
  const side = trueValue > range.upper ? 1 : -1;
  const low = onScale(question, range.lower);
  const high = onScale(question, range.upper);
  const half = (high - low) / 2;
  // Below zero only when a range from zero ends under the span, which leaves nothing of it.
  if (half <= 0) return hit ? 0 : side * Infinity;

  const t = (onScale(question, trueValue) - (low + high) / 2) / half;
  // Rounding can put a truth on the very end at 1.0000000000000002. The plain comparison
  // above decides what is a hit, and the position is held to the same side of 1.
  if (hit) return Math.max(-1, Math.min(1, t));
  return side * Math.max(Math.abs(t), 1 + Number.EPSILON);
}
