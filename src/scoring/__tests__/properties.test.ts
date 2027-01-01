// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, expect, it } from 'vitest';

import { scoreAssessment } from '../assessment';
import { isHit, position, type Question, type Range } from '../ranges';

/** A fixed-seed generator (mulberry32), so that every run tests the same cases. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

interface Item {
  question: Question;
  range: Range;
}

const middle = (a: number, b: number) => (a + b) / 2;

/** A valid question, and a range of some width with both ends above zero on a ratio scale. */
function makeItem(random: () => number): Item {
  const ratio = random() < 0.5;
  const unit = 10 ** Math.floor(random() * 7 - 1);
  const between = (a: number, b: number) => a + random() * (b - a);
  if (ratio) {
    const [low, high] = [Math.log(unit), Math.log(unit) + between(1, 10)];
    const centre = between(low, high);
    const half = between(0.01, 3);
    return {
      question: {
        scale: 'ratio',
        spanLowest: unit,
        spanHighest: Math.exp(high),
        trueValue: Math.exp(between(low + 0.001, high - 0.001)),
      },
      range: { lower: Math.exp(centre - half), upper: Math.exp(centre + half) },
    };
  }
  const low = between(-10, 10) * unit;
  const width = between(1, 10) * unit;
  const centre = between(low, low + width);
  const half = between(0.005, 0.5) * width;
  return {
    question: { scale: 'linear', spanLowest: low, spanHighest: low + width, trueValue: between(low, low + width) },
    range: { lower: centre - half, upper: centre + half },
  };
}

/** The same, but one range in ten has no width and one in ten starts at or below zero. */
function makeAnyItem(random: () => number): Item {
  const made = makeItem(random);
  const { question, range } = made;
  const kind = random();
  if (kind < 0.05) return { question, range: { lower: question.trueValue, upper: question.trueValue } };
  if (kind < 0.1) return { question, range: { lower: range.upper, upper: range.upper } };
  if (kind < 0.2 && range.upper > 0) return { question, range: { lower: -range.upper * (kind < 0.15 ? 0 : 1), upper: range.upper } };
  return made;
}

function makeSitting(random: () => number, make = makeAnyItem): Item[] {
  return Array.from({ length: 5 + Math.floor(random() * 26) }, () => make(random));
}

/** The next number a computer can hold, up or down. */
function neighbour(value: number, direction: 1 | -1) {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  view.setBigInt64(0, view.getBigInt64(0) + BigInt(value > 0 ? direction : -direction));
  return view.getFloat64(0);
}

describe('properties, over generated cases', () => {
  it('puts the truth within 1 of the middle if and only if the range is a hit', () => {
    const random = seeded(1);
    const seen = { hit: 0, miss: 0 };
    for (let i = 0; i < 20000; i += 1) {
      const { question, range } = makeAnyItem(random);
      const hit = isHit(range, question.trueValue);
      expect(Math.abs(position(question, range)) <= 1, JSON.stringify({ question, range })).toBe(hit);
      seen[hit ? 'hit' : 'miss'] += 1;
    }
    expect(Math.min(seen.hit, seen.miss)).toBeGreaterThan(5000);
  });

  it('keeps that true when the truth is on an end, or one step outside it', () => {
    const random = seeded(2);
    for (let i = 0; i < 20000; i += 1) {
      const { question } = makeItem(random);
      const truth = question.trueValue;
      const width = Math.abs(truth) * (0.001 + random());
      const above = { lower: truth, upper: truth + width };
      const below = { lower: question.scale === 'ratio' ? truth / 2 : truth - width, upper: truth };
      for (const on of [above, below]) expect(Math.abs(position(question, on))).toBeLessThanOrEqual(1);
      expect(position(question, { ...above, lower: neighbour(truth, 1) })).toBeLessThan(-1);
      expect(position(question, { ...below, upper: neighbour(truth, -1) })).toBeGreaterThan(1);
    }
  });

  it('agrees with a formula that measures from the two ends', () => {
    const random = seeded(3);
    const seen = { linear: 0, ratio: 0 };
    for (let i = 0; i < 20000; i += 1) {
      const { question, range } = makeItem(random);
      const { scale, trueValue } = question;
      const gap = (from: number, to: number) => (scale === 'ratio' ? Math.log(to / from) : to - from);
      const expected =
        (gap(range.lower, trueValue) - gap(trueValue, range.upper)) / gap(range.lower, range.upper);
      const error = Math.abs(position(question, range) - expected) / Math.max(1, Math.abs(expected));
      expect(error, JSON.stringify({ question, range })).toBeLessThan(1e-9);
      seen[scale] += 1;
    }
    expect(Math.min(seen.linear, seen.ratio)).toBeGreaterThan(5000);
  });

  it('has a widening factor of 1 or less if and only if enough ranges were hits', () => {
    const random = seeded(4);
    const seen = { enough: 0, tooFew: 0 };
    for (let i = 0; i < 4000; i += 1) {
      const items = makeSitting(random);
      // Half the sittings are made mostly of hits, or hardly any would have enough.
      if (i % 2 === 0) {
        items.forEach(({ question, range }) => {
          if (random() < 0.8) Object.assign(range, { lower: question.spanLowest, upper: question.spanHighest });
        });
      }
      const result = scoreAssessment(items);
      const enough = 5 * result.hits >= 4 * items.length;
      expect(result.wideningFactor <= 1).toBe(enough);
      seen[enough ? 'enough' : 'tooFew'] += 1;
    }
    expect(Math.min(seen.enough, seen.tooFew)).toBeGreaterThan(500);
  });

  it('divides the widening factor by f when every range is widened by f about its middle', () => {
    const random = seeded(5);
    for (let i = 0; i < 2000; i += 1) {
      const items = makeSitting(random, makeItem);
      const f = 0.25 + random() * 4;
      const widened = items.map(({ question, range }) => {
        const ratio = question.scale === 'ratio';
        const [low, high] = ratio ? [Math.log(range.lower), Math.log(range.upper)] : [range.lower, range.upper];
        const half = ((high - low) / 2) * f;
        const ends = [middle(low, high) - half, middle(low, high) + half].map((v) => (ratio ? Math.exp(v) : v));
        return { question, range: { lower: ends[0] as number, upper: ends[1] as number } };
      });
      const before = scoreAssessment(items).wideningFactor;
      const after = scoreAssessment(widened).wideningFactor;
      expect(Math.abs((after * f) / before - 1)).toBeLessThan(1e-7);
    }
  });

  it('gives the same result whatever the order of the answers', () => {
    const random = seeded(6);
    for (let i = 0; i < 2000; i += 1) {
      const items = makeSitting(random);
      const shuffled = items.map((item) => ({ item, key: random() })).sort((a, b) => a.key - b.key);
      const { positions, ...rest } = scoreAssessment(items);
      const { positions: others, ...same } = scoreAssessment(shuffled.map(({ item }) => item));
      expect(same).toEqual(rest);
      expect([...others].sort()).toEqual([...positions].sort());
    }
  });
});
