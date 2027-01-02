// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { checkBoxes, isTypable, readNumber, showNumber, showRange, showValue } from '../numbers';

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
    '1e5', '12abc', 'abc', '1 200', '- 5', '--5', '+5', '5-', '$5', '5%', 'NaN', 'Infinity', '0x10', '½', '٣',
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
    expect(checkBoxes(low, high, true)).toEqual({ range: null, problem, low: inLow, high: inHigh });
  });

  it('allows zero and less where they make sense, and equal numbers', () => {
    expect(checkBoxes('-20', '0', false)).toEqual({ range: { lower: -20, upper: 0 }, problem: null });
    expect(checkBoxes('1969', '1969', true)).toEqual({ range: { lower: 1969, upper: 1969 }, problem: null });
  });
});
