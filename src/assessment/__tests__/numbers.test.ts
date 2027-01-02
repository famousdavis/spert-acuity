// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { isTypable } from '../digits';
import { checkBoxes, device, numberFormat, showRange, showValue } from '../numbers';

// The tests run in the American format. Every other region is named.
const readNumber = (text: string) => device.read(text);
const showNumber = (value: number, separators: boolean) => device.show(value, separators);
const above = { aboveZero: true, decimals: false };
const anywhere = { aboveZero: false, decimals: false };

describe('reading a number', () => {
  it.each([
    ['1200', 1200],
    ['1,200', 1200],
    ['1,234,567', 1234567],
    ['12,345.67', 12345.67],
    ['3.5', 3.5],
    ['.5', 0.5],
    ['5.', 5],
    ['  42 ', 42],
    ['\u00a042\n', 42],
    ['-5', -5],
    ['\u22125', -5],
    ['-.5', -0.5],
    ['-1,200', -1200],
    ['0', 0],
    ['-0', 0],
    ['007', 7],
    ['2.50', 2.5],
    ['0.000001', 0.000001],
    ['1.0000000', 1],
    ['123456789012345', 123456789012345],
    ['123456789.123456', 123456789.123456],
  ])('takes %j as %d', (text, value) => {
    expect(readNumber(text)).toBe(value);
  });

  it.each([
    '', ' ', '-', '.', '-.', '1,5', '1,50', '0,500', '1,2345', '12,34,567', '1234,567', ',5', '1,', '1.2.3', '1.200,5',
    ',500', '1,500,00', ',', '1e5', '12abc', 'abc', '1 200', '- 5', '--5', '+5', '5-', '$5', '5%', 'NaN', 'Infinity', '0x10', '½', '٣',
    '1234567890123456', '0.0000001', '1234567890.123456',
  ])('refuses %j', (text) => {
    expect(readNumber(text)).toBeNull();
  });
});

describe('showing a number', () => {
  it.each([
    [1200, true, '1,200'],
    [1850, false, '1850'],
    [0.0004, true, '0.0004'],
    [0.000001, true, '0.000001'],
    [-1234.5, true, '-1,234.5'],
    [0, true, '0'],
  ])('%d, separators %s, is %s', (value, separators, text) => {
    expect(showNumber(value, separators)).toBe(text);
  });

  it('shows every number so that it reads back as itself', () => {
    for (const value of [123456789012345, 123456789.123456, -0.000001, 0.1, 99999.999999, 2.45]) {
      expect(readNumber(showNumber(value, true))).toBe(value);
      expect(isTypable(value)).toBe(true);
    }
  });

  it('puts the unit after the second number, or nothing after a year', () => {
    const miles = { unitAfter: 'miles', separators: true };
    const year = { unitAfter: '', separators: false };
    expect(showRange({ lower: 1200, upper: 4500 }, miles)).toBe('1,200 to 4,500 miles');
    expect(showValue(3100, miles)).toBe('3,100 miles');
    expect(showRange({ lower: 1850, upper: 1900 }, year)).toBe('1850 to 1900');
    expect(showValue(1863, year)).toBe('1863');
  });
});

it.each([NaN, Infinity, -Infinity, -0, 1e15, 1e-7, 0.1 + 0.2, '5', null, undefined, [5]])(
  'does not let %s pass for a typed number',
  (value) => {
    expect(isTypable(value)).toBe(false);
  },
);

describe('checking the two boxes', () => {
  it.each([
    ['', '', 'empty', true, true],
    ['', '5', 'empty', true, false],
    ['5', ' ', 'empty', false, true],
    ['x', '', 'empty', false, true],
    ['1,5', '9', 'not a number', true, false],
    ['1', '9x', 'not a number', false, true],
    ['a', 'b', 'not a number', true, true],
    ['9', '1', 'wrong order', true, true],
    ['0', '5', 'not above zero', true, false],
    ['-3', '5', 'not above zero', true, false],
  ])('%j and %j: %s', (low, high, problem, inLow, inHigh) => {
    expect(checkBoxes(low, high, above)).toEqual({ range: null, problem, low: inLow, high: inHigh });
  });

  it('allows zero and less where they make sense, and equal numbers', () => {
    expect(checkBoxes('-20', '0', anywhere)).toEqual({ range: { lower: -20, upper: 0 }, problem: null });
    expect(checkBoxes('1969', '1969', above)).toEqual({ range: { lower: 1969, upper: 1969 }, problem: null });
  });
});

describe('a number in the format of each region', () => {
  /** What people there type, and what it must be read as. Null: refused. */
  const TYPED: Record<string, [text: string, value: number | null][]> = {
    'en-US': [['1,200', 1200], ['3.5', 3.5], ['1.200', 1.2], ['1,5', null], ['1 200', null], ["1'200", null]],
    'de-DE': [['1.200', 1200], ['3,5', 3.5], ['1,200', 1.2], ['1.5', null], ['1.234.567,25', 1234567.25], ['0.500', null], ['1,234,5', null]],
    'fr-FR': [['1 200', 1200], ['1\u202f200', 1200], ['1\u00a0200,5', 1200.5], ['3,5', 3.5], ['1.5', null], ['1.200', null], ['12 00', null]],
    'de-CH': [["1'200", 1200], ['1\u2019200', 1200], ['3.5', 3.5], ['1,5', null], ['1,200', null]],
    'en-IN': [['1,200', 1200], ['12,34,567', 1234567], ['3.5', 3.5], ['1,5', null]],
    'pt-BR': [['1.200', 1200], ['3,5', 3.5], ['1.5', null], ['-1.200', -1200]],
    'ar-EG': [['1,200', 1200], ['3.5', 3.5], ['-1.5', -1.5], ['\u200e-1.5', -1.5], ['1,5', null]],
    // Four digits are shown without a separator there, and are read with one too.
    'es-ES': [['1.200', 1200], ['1200', 1200], ['12.000', 12000], ['1.5', null]],
    'sv-SE': [['1 200', 1200], ['\u22123,5', -3.5], ['-3,5', -3.5]],
  };

  it.each(Object.keys(TYPED))('%s: is read as people there write it', (locale) => {
    const format = numberFormat(locale);
    expect(TYPED[locale]!.map(([text]) => [text, format.read(text)])).toEqual(TYPED[locale]);
  });

  it.each(Object.keys(TYPED))('%s: 1,000 numbers are shown so that they read back as themselves, on either kind of question', (locale) => {
    const format = numberFormat(locale);
    const numbers = Array.from({ length: 1000 }, (_, i) => Number(((((i * 7919) % 1997) - 600) * 10 ** ((i % 10) - 4)).toFixed(i % 7)) || 0);
    const wrong = numbers.filter((n) =>
      [true, false].some((separators) => [true, false].some((decimals) => format.read(format.show(n, separators), decimals) !== n)),
    );
    expect(wrong).toEqual([]);
    expect(new Set(numbers).size).toBeGreaterThan(700);
    expect(numbers.map((n) => format.show(n, true)).join('')).toMatch(/^[0-9]|[0-9]/);
    expect(numbers.map((n) => format.show(n, true)).join('')).not.toMatch(/[\u0660-\u0669]/);
  });

  it.each([
    ['en-US', '1,200 3.5 2.0'],
    ['de-DE', '1.200 3,5 2,0'],
    ['en-IN', '1,200 3.5 2.0'],
    ['ar-EG', '1,200 3.5 2.0'],
  ])('%s: is shown as %s', (locale, shown) => {
    const format = numberFormat(locale);
    expect([format.show(1200, true), format.show(3.5, true), format.showTenths(2)].join(' ')).toBe(shown);
  });
});

describe("the other region's decimal mark", () => {
  /** On a phone set to English and bought in Germany, and the other way round. */
  const CASES: [locale: string, text: string, asDecimal: number | null, otherwise: number | null][] = [
    ['en-US', '0,7', 0.7, null],
    ['en-US', '1,5', 1.5, null],
    ['en-US', '12,00', 12, null],
    ['en-US', ',5', 0.5, null],
    ['en-US', '-1,5', -1.5, null],
    ['en-US', '0,731', 0.731, null],
    ['en-US', '0,500', 0.5, null],
    ['en-US', '1,500', 1500, 1500],
    ['en-US', '1,5000', null, null],
    ['en-US', ',500', null, null],
    ['en-US', '1,5,5', null, null],
    ['en-US', '1,234,5', null, null],
    ['en-US', '1,5.5', null, null],
    ['en-US', '1,200.5', 1200.5, 1200.5],
    ['de-DE', '0.7', 0.7, null],
    ['de-DE', '1.5', 1.5, null],
    ['de-DE', '12.00', 12, null],
    ['de-DE', '0.731', 0.731, null],
    ['de-DE', '1.500', 1500, 1500],
    ['de-DE', '1.200,5', 1200.5, 1200.5],
    ['de-DE', '1.5,5', null, null],
    ['fr-FR', '1.5', 1.5, null],
    ['fr-FR', '1.500', null, null],
    ['de-CH', '1,5', 1.5, null],
    ['de-CH', '1,500', null, null],
  ];

  it.each(CASES)('%s: %j is %s where answers need decimals, and %s elsewhere', (locale, text, asDecimal, otherwise) => {
    const format = numberFormat(locale);
    expect([format.read(text, true), format.read(text, false)]).toEqual([asDecimal, otherwise]);
  });

  it('counts in the boxes of such a question only', () => {
    expect(checkBoxes('0,7', '1,5', { aboveZero: true, decimals: true }).range).toEqual({ lower: 0.7, upper: 1.5 });
    expect(checkBoxes('0,7', '1,5', above).problem).toBe('not a number');
  });
});
