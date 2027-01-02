// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

/**
 * The suite's frame, version 6, copied byte for byte. If the suite's own copy has changed, copy it again and change
 * this md5 in the same commit. Never edit the copy to make this pass.
 */
const FRAME_MD5 = '5e1df0cf9cabc3494f80bef76188c4f1';
/** The frame is the suite's from this width up, in CSS px. */
const FRAME_FROM = 853;

const frame = readFileSync('src/styles/spert-frame.css');
const css = readFileSync('src/index.css', 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');

/** The text between the braces that open at or after `from`. */
function block(from: number): { body: string; end: number } {
  const open = css.indexOf('{', from);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) return { body: css.slice(open + 1, i), end: i + 1 };
  }
  throw new Error('a block in index.css does not close');
}

const start = css.indexOf('@media');
const narrow = block(start);
const outside = css.slice(0, start) + css.slice(narrow.end);

describe("the suite's frame", () => {
  it('is the exact file', () => {
    expect(createHash('md5').update(frame).digest('hex')).toBe(FRAME_MD5);
  });

  it('is imported once, in no layer, so that no utility can beat it', () => {
    expect(css.match(/@import[^;]*spert-frame[^;]*;/g)).toEqual(['@import "./styles/spert-frame.css";']);
  });
});

describe('the narrow layout', () => {
  it('is one media query, after the import, that stops short of the frame', () => {
    expect(start).toBeGreaterThan(css.indexOf('spert-frame.css'));
    expect(outside).not.toContain('@media');
    const limit = /^@media \(max-width: ([\d.]+)px\) \{/.exec(css.slice(start))?.[1];
    expect(Number(limit)).toBeLessThan(FRAME_FROM);
    // And it leaves no gap below it, at the 768 to 852 px of a tablet or a zoomed window.
    expect(Number(limit)).toBeGreaterThan(FRAME_FROM - 1);
  });

  it('is the only place that overrides the frame, apart from the two title ramps and the ring of a heading', () => {
    expect(narrow.body).toContain('.sf-tagline');
    const selectors = [...outside.matchAll(/([^{};]+)\{/g)].map((m) => m[1]!.trim());
    expect(selectors.length).toBeGreaterThan(5);
    expect(selectors.filter((selector) => selector.includes('sf-'))).toEqual(['.sf-heading:focus-visible']);
    expect(outside).toContain('.sf-heading:focus-visible { outline: none; }');
    expect(outside.match(/--[\w-]+(?=\s*:)/g)).toEqual(['--app-grad-light', '--app-grad-dark']);
  });

  it('keeps the title bold and large enough for its 3 : 1 to count', () => {
    const sizes = [...css.matchAll(/\.sf-title \{[^}]*font-size: ([\d.]+)px/g)].map((m) => Number(m[1]));
    expect(sizes).toEqual([20]);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(18.66);
    expect([...css.matchAll(/\.sf-title \{([^}]*)\}/g)].every(([, body]) => !/font-weight|font:/.test(body!))).toBe(true);
  });
});
