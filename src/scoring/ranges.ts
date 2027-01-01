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

export function isValidRange(_range: Range): boolean {
  throw new Error('not built');
}

export function isValidQuestion(_question: Question): boolean {
  throw new Error('not built');
}

export function isHit(_range: Range, _trueValue: number): boolean {
  throw new Error('not built');
}

export function isOpen(_span: Span, _range: Range): boolean {
  throw new Error('not built');
}

export function position(_question: Question, _range: Range): number {
  throw new Error('not built');
}
