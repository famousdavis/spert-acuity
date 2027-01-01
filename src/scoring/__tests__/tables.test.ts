// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, expect, it } from 'vitest';

import { acuityScore, verdict } from '../assessment';
import { changeBetween } from '../change';

const scored = (hits: number) => ({ questionCount: 20, hits, score: acuityScore(hits, 20) });

/** The verdict in whole numbers only: at 80%, the weight of i hits is C(n, i) x 4^i, out of 5^n. */
function exactVerdict(hits: number, n: number) {
  let weight = 1n;
  let atMost = 0n;
  let atLeast = 0n;
  for (let i = 0; i <= n; i += 1) {
    if (i <= hits) atMost += weight;
    if (i >= hits) atLeast += weight;
    weight = (weight * BigInt(n - i) * 4n) / BigInt(i + 1);
  }
  const total = 5n ** BigInt(n);
  if (atMost * 20n <= total) return 'too narrow';
  return atLeast * 20n <= total ? 'too wide' : 'no verdict';
}

describe('whole tables', () => {
  it('gives the score and verdict for every possible count at 20 questions', () => {
    const scores = [0, 0, 0, 0, 0, 0, 0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 90, 80, 70, 60];
    expect(scores).toHaveLength(21);
    scores.forEach((score, hits) => {
      const expected = hits <= 12 ? 'too narrow' : hits === 20 ? 'too wide' : 'no verdict';
      expect([hits, acuityScore(hits, 20), verdict(hits, 20)]).toEqual([hits, score, expected]);
    });
  });

  it('rounds the score to the nearest whole number, and a half upward', () => {
    // 2.5 (which plain decimals make slightly less), 73.33 and 88.57.
    expect([acuityScore(5, 16), acuityScore(2, 3), acuityScore(6, 7)]).toEqual([3, 73, 89]);
  });

  it('agrees with whole-number arithmetic on every verdict from 1 to 100 questions', () => {
    const seen: Record<string, number> = { 'too narrow': 0, 'too wide': 0, 'no verdict': 0 };
    for (let n = 1; n <= 100; n += 1) {
      for (let hits = 0; hits <= n; hits += 1) {
        const expected = exactVerdict(hits, n);
        expect(verdict(hits, n), `${hits} of ${n}`).toBe(expected);
        seen[expected] = (seen[expected] ?? 0) + 1;
      }
    }
    expect(Object.values(seen).reduce((a, b) => a + b)).toBe(5150);
    expect(Math.min(...Object.values(seen))).toBeGreaterThan(0);
  });

  it('agrees with whole-number arithmetic on every verdict at 400 questions, the most it accepts', () => {
    const counts = Array.from({ length: 401 }, (_, hits) => hits);
    expect(counts.map((hits) => verdict(hits, 400))).toEqual(counts.map((hits) => exactVerdict(hits, 400)));
  });

  it('gives the change for all 441 pairs of counts at 20 questions', () => {
    let pairs = 0;
    for (let before = 0; before <= 20; before += 1) {
      for (let after = 0; after <= 20; after += 1) {
        // Positive when the count ends nearer 16 than it began.
        const gain = (before - 16) ** 2 - (after - 16) ** 2;
        const clear = Math.abs(after - before) >= 6 && gain !== 0;
        const expected = !clear ? 'no clear change' : gain > 0 ? 'improved' : 'slipped';
        expect(changeBetween(scored(before), scored(after)), `${before} then ${after}`).toBe(expected);
        pairs += 1;
      }
    }
    expect(pairs).toBe(441);
  });

  it('calls 0 to 6 improved and 6 to 0 slipped, although both score 0', () => {
    expect([acuityScore(0, 20), acuityScore(6, 20)]).toEqual([0, 0]);
    expect(changeBetween(scored(0), scored(6))).toBe('improved');
    expect(changeBetween(scored(6), scored(0))).toBe('slipped');
  });
});
