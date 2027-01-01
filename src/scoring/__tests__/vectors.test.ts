// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, expect, it } from 'vitest';

import { acuityScore, tails, verdict } from '../assessment';
import { changeBetween } from '../change';
import { isHit, isOpen, type Scale } from '../ranges';
import vectors from './vectors.json';

/**
 * These vectors were computed two ways, by two programs that share no code, before
 * this library existed. If one fails, the library is wrong, not the vector.
 */
const scored = (hits: number) => ({ questionCount: 20, hits, score: acuityScore(hits, 20) });

describe('reference vectors', () => {
  it('holds 15 counts, 6 answers, 6 open ranges and 9 changes', () => {
    const sizes = Object.entries(vectors).map(([group, list]) => [group, list.length]);
    expect(sizes).toEqual([
      ['counts', 15],
      ['answers', 6],
      ['open', 6],
      ['change', 9],
    ]);
  });

  it.each(vectors.counts)('counts: $hits hits of $n score $score, $verdict', (v) => {
    const { atMost, atLeast } = tails(v.hits, v.n);
    expect(acuityScore(v.hits, v.n)).toBe(v.score);
    expect(verdict(v.hits, v.n)).toBe(v.verdict);
    expect(atMost.toFixed(6)).toBe(v.p_at_most.toFixed(6));
    expect(atLeast.toFixed(6)).toBe(v.p_at_least.toFixed(6));
  });

  it.each(vectors.answers)('answers: $truth in $lo to $hi is a hit: $hit', (v) => {
    expect(isHit({ lower: v.lo, upper: v.hi }, v.truth)).toBe(v.hit);
  });

  it.each(vectors.open)('open: $lo to $hi, $scale span $span_lo to $span_hi: $open', (v) => {
    const span = { scale: v.scale as Scale, spanLowest: v.span_lo, spanHighest: v.span_hi };
    expect(isOpen(span, { lower: v.lo, upper: v.hi })).toBe(v.open);
  });

  it.each(vectors.change)('change: $baseline then $mastery hits is $result', (v) => {
    expect(changeBetween(scored(v.baseline), scored(v.mastery))).toBe(v.result);
  });
});
