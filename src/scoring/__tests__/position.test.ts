// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, expect, it } from 'vitest';

import { scoreAssessment, type AssessmentResult } from '../assessment';
import { position, type Scale } from '../ranges';

/**
 * Where the truth fell, the widening factor and the worst miss. The expected values come
 * from a separate program that works in 50-digit decimals and exact fractions, measures
 * from the two ends of the range and shares no code with the library.
 * Every value here is invented. None is a question from any bank.
 */

/** Scale, the span's lowest and highest, the true value, the range's lower and upper. */
type Row = [Scale, number, number, number, number, number];

type Expected = Omit<AssessmentResult, 'questionCount' | 'positions'>;

const RANGES: [string, Row, number][] = [
  ['linear, the truth in the middle', ['linear', 0, 100, 15, 10, 20], 0],
  ['linear, the truth on the lower end', ['linear', 0, 100, 10, 10, 20], -1],
  ['linear, the truth on the upper end', ['linear', 0, 100, 20, 10, 20], 1],
  ['linear, a hit above the middle', ['linear', 0, 100, 17, 10, 20], 0.4],
  ['linear, a miss above', ['linear', 0, 100, 30, 10, 20], 3],
  ['linear, a miss below, all below zero', ['linear', -50, 50, -10, -4, -1], -5],
  ['ratio, the truth in the middle', ['ratio', 1, 10000, 100, 10, 1000], 0],
  ['ratio, the truth on the upper end', ['ratio', 100, 1000000, 5000, 200, 5000], 1],
  ['ratio, a hit below the middle', ['ratio', 100, 1000000, 6650, 2000, 40000], -0.19787913979212013],
  ['ratio, a miss above', ['ratio', 100, 1000000, 6650, 100, 2000], 1.8021208602078798],
  ['zero width, exactly right', ['linear', 0, 100, 5, 5, 5], 0],
  ['zero width, wrong', ['ratio', 1, 100, 7, 5, 5], Infinity],
  ['ratio, from zero, a hit', ['ratio', 100, 1000000, 6650, 0, 40000], 0.40106043010393994],
  ['ratio, from below zero, a miss above', ['ratio', 100, 1000000, 6650, -20, 2000], 1.8021208602078798],
  ['ratio, from zero to less than the span', ['ratio', 100, 1000000, 6650, 0, 50], Infinity],
  ['ratio, from zero to a truth at the lowest', ['ratio', 100, 1000000, 100, 0, 100], 0],
];

const SITTINGS: [string, Row[], Expected][] = [
  [
    'nine ranges three times too wide and one tiny, 10 answers',
    [
      ['linear', 0, 1000, 411, 327.623, 567.623],
      ['ratio', 100, 1000000, 43691, 10443, 95240],
      ['linear', 0, 1000, 692, 578.398, 818.398],
      ['ratio', 100, 1000000, 15647, 3679.6, 33558],
      ['linear', 0, 1000, 558, 419.496, 659.496],
      ['ratio', 100, 1000000, 46950, 19499, 177830],
      ['linear', 0, 1000, 622, 531.167, 771.167],
      ['ratio', 100, 1000000, 5244, 1562, 14245],
      ['linear', 0, 1000, 581, 466.04, 706.04],
      ['ratio', 100, 1000000, 10301, 21482, 21562],
    ],
    { hits: 9, openRanges: 0, score: 80, verdict: 'no verdict', wideningFactor: 0.3051916666666667, worstMiss: 396.4525191208626 },
  ],
  [
    'sixteen wide and four tiny, 20 answers',
    [
      ['linear', 0, 1000, 617, 443.933, 843.933],
      ['ratio', 100, 1000000, 37549, 4751.3, 189150],
      ['linear', 0, 1000, 539, 257.834, 657.834],
      ['ratio', 100, 1000000, 9296, 1015.7, 40434],
      ['linear', 0, 1000, 644, 390.6, 790.6],
      ['ratio', 100, 1000000, 34128, 3121.1, 124250],
      ['linear', 0, 1000, 394, 208.392, 608.392],
      ['ratio', 100, 1000000, 14542, 1349.7, 53732],
      ['linear', 0, 1000, 449, 173.839, 573.839],
      ['ratio', 100, 1000000, 16992, 5736.4, 228370],
      ['linear', 0, 1000, 549, 254.051, 654.051],
      ['ratio', 100, 1000000, 23851, 5544.1, 220720],
      ['linear', 0, 1000, 421, 276.645, 676.645],
      ['ratio', 100, 1000000, 41927, 3084.7, 122800],
      ['linear', 0, 1000, 522, 359.09, 759.09],
      ['ratio', 100, 1000000, 32734, 2799.8, 111460],
      ['linear', 0, 1000, 311, 268.146, 268.546],
      ['ratio', 100, 1000000, 17248, 7788.3, 7817.1],
      ['linear', 0, 1000, 318, 248.218, 248.618],
      ['ratio', 100, 1000000, 33913, 79208, 79501],
    ],
    { hits: 16, openRanges: 0, score: 100, verdict: 'no verdict', wideningFactor: 0.474745, worstMiss: 460.48580256428136 },
  ],
  [
    'fifteen hits and five zero-width misses',
    [
      ['linear', 0, 1000, 363, 351.108, 471.108],
      ['ratio', 100, 1000000, 36998, 14024, 42351],
      ['linear', 0, 1000, 533, 519.296, 639.296],
      ['ratio', 100, 1000000, 27149, 18157, 54834],
      ['linear', 0, 1000, 327, 296.165, 416.165],
      ['ratio', 100, 1000000, 41008, 35343, 106730],
      ['linear', 0, 1000, 665, 557.992, 677.992],
      ['ratio', 100, 1000000, 7958, 5612.9, 16951],
      ['linear', 0, 1000, 655, 558.574, 678.574],
      ['ratio', 100, 1000000, 13350, 6572.2, 19848],
      ['linear', 0, 1000, 691, 659.885, 779.885],
      ['ratio', 100, 1000000, 8469, 4221.5, 12749],
      ['linear', 0, 1000, 379, 275.216, 395.216],
      ['ratio', 100, 1000000, 47645, 19775, 59719],
      ['linear', 0, 1000, 597, 553.4, 673.4],
      ['linear', 0, 1000, 412, 400, 400],
      ['linear', 0, 1000, 413, 401, 401],
      ['linear', 0, 1000, 414, 402, 402],
      ['linear', 0, 1000, 415, 403, 403],
      ['linear', 0, 1000, 416, 404, 404],
    ],
    { hits: 15, openRanges: 0, score: 90, verdict: 'no verdict', wideningFactor: Infinity, worstMiss: Infinity },
  ],
  [
    'eleven hits, ranges too narrow',
    [
      ['linear', 0, 1000, 397, 348.905, 428.905],
      ['ratio', 100, 1000000, 37825, 22334, 46663],
      ['linear', 0, 1000, 387, 367.15, 447.15],
      ['ratio', 100, 1000000, 38364, 20694, 43236],
      ['linear', 0, 1000, 407, 390.578, 470.578],
      ['ratio', 100, 1000000, 28972, 21526, 44973],
      ['linear', 0, 1000, 698, 645.973, 725.973],
      ['ratio', 100, 1000000, 45077, 24290, 50750],
      ['linear', 0, 1000, 398, 335.122, 415.122],
      ['ratio', 100, 1000000, 28134, 14021, 29294],
      ['linear', 0, 1000, 315, 244.309, 324.309],
      ['ratio', 100, 1000000, 5234, 13116, 27403],
      ['linear', 0, 1000, 527, 398.629, 478.629],
      ['ratio', 100, 1000000, 41582, 11085, 23160],
      ['linear', 0, 1000, 536, 400.153, 480.153],
      ['ratio', 100, 1000000, 16427, 4255.2, 8890.3],
      ['linear', 0, 1000, 432, 180.369, 260.369],
      ['ratio', 100, 1000000, 4047, 869.4, 1816.4],
      ['linear', 0, 1000, 605, 764.425, 844.425],
      ['ratio', 100, 1000000, 24708, 5521.7, 11537],
    ],
    { hits: 11, openRanges: 0, score: 50, verdict: 'too narrow', wideningFactor: 3.067024634673207, worstMiss: 5.290775 },
  ],
  [
    'twenty hits, ranges too wide',
    [
      ['linear', 0, 1000, 524, 350.803, 650.803],
      ['ratio', 100, 1000000, 6778, 1654, 26214],
      ['linear', 0, 1000, 591, 397.974, 697.974],
      ['ratio', 100, 1000000, 37578, 17435, 276330],
      ['linear', 0, 1000, 318, 172.778, 472.778],
      ['ratio', 100, 1000000, 41063, 8246.8, 130700],
      ['linear', 0, 1000, 624, 484.085, 784.085],
      ['ratio', 100, 1000000, 27747, 4819.2, 76378],
      ['linear', 0, 1000, 398, 232.076, 532.076],
      ['ratio', 100, 1000000, 29324, 8895.9, 140990],
      ['linear', 0, 1000, 326, 200.845, 500.845],
      ['ratio', 100, 1000000, 6341, 892.47, 14145],
      ['linear', 0, 1000, 419, 310.403, 610.403],
      ['ratio', 100, 1000000, 13925, 2121, 33615],
      ['linear', 0, 1000, 368, 279.437, 579.437],
      ['ratio', 100, 1000000, 47283, 9002, 142670],
      ['linear', 0, 1000, 343, 149.955, 449.955],
      ['ratio', 100, 1000000, 37360, 11887, 188390],
      ['linear', 0, 1000, 573, 476.954, 776.954],
      ['ratio', 100, 1000000, 46375, 14849, 235340],
    ],
    { hits: 20, openRanges: 0, score: 60, verdict: 'too wide', wideningFactor: 0.3596933333333333, worstMiss: 0.44414996814561375 },
  ],
];

function item([scale, spanLowest, spanHighest, trueValue, lower, upper]: Row) {
  return { question: { scale, spanLowest, spanHighest, trueValue }, range: { lower, upper } };
}

/** Equal to 12 figures, or both infinite. A margin around infinity would let anything through. */
function expectSame(actual: number, expected: number) {
  const margin = Number.isFinite(expected) ? 1e-12 * Math.max(1, Math.abs(expected)) : 0;
  const same = actual === expected || Math.abs(actual - expected) <= margin;
  expect(same, `expected ${expected}, got ${actual}`).toBe(true);
}

describe('position, widening factor and worst miss', () => {
  it('holds 16 ranges and 5 sittings', () => {
    expect([RANGES.length, SITTINGS.length]).toEqual([16, 5]);
  });

  it.each(RANGES)('position: %s', (_name, row, expected) => {
    const { question, range } = item(row);
    expectSame(position(question, range), expected);
  });

  it.each(SITTINGS)('sitting: %s', (_name, rows, expected) => {
    const { wideningFactor, worstMiss, questionCount, positions, ...rest } = scoreAssessment(rows.map(item));
    const { wideningFactor: factor, worstMiss: worst, ...others } = expected;
    expect(rest).toEqual(others);
    expect([questionCount, positions.length]).toEqual([rows.length, rows.length]);
    expectSame(wideningFactor, factor);
    expectSame(worstMiss, worst);
  });
});
