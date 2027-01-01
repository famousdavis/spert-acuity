// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

/**
 * The title is a gradient in the app's rose, and every point of it must be readable on the page. Its ends come from
 * #e11d74 by the suite's method: the lightness and chroma steps of the suite's first gradient, on the favicon's own
 * hue, with both ends moved together until the weakest point passes. So each ramp passes by very little.
 *
 * The bar is 3 : 1 because the title is large text: bold, and above 18.66 px at every width
 * (frame-stylesheet.test.ts holds the narrow size).
 *
 * jsdom does not paint. The colours are read from the two stylesheets and the contrast is worked out here.
 */
const BAR = 3;
const SAMPLES = 41;

type Triple = [number, number, number];

const toLinear = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
const fromLinear = (v: number) =>
  Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));
const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as Triple;
const mix = (a: Triple, b: Triple, t: number) => a.map((v, i) => v + (b[i]! - v) * t) as Triple;

function luminance(color: Triple): number {
  const [r, g, b] = color.map(toLinear) as Triple;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Triple, b: Triple): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function toOklab(color: Triple): Triple {
  const [r, g, b] = color.map(toLinear) as Triple;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([lightness, a, b]: Triple): Triple {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map(fromLinear) as Triple;
}

/** The weakest contrast along a ramp. Browsers draw it in Oklab; sRGB is checked too, in case that ever changes. */
function weakest([from, to]: [string, string], ground: string, space: 'oklab' | 'srgb'): number {
  const at = (t: number) =>
    space === 'oklab'
      ? fromOklab(mix(toOklab(rgb(from)), toOklab(rgb(to)), t))
      : (mix(rgb(from), rgb(to), t).map(Math.round) as Triple);
  return Math.min(...Array.from({ length: SAMPLES }, (_, i) => contrast(at(i / (SAMPLES - 1)), rgb(ground))));
}

const appCss = readFileSync('src/index.css', 'utf-8');
const frameCss = readFileSync('src/styles/spert-frame.css', 'utf-8');

function only(css: string, pattern: RegExp): RegExpMatchArray {
  const found = [...css.matchAll(pattern)];
  if (found.length !== 1) throw new Error(`${pattern} found ${found.length} times, expected once`);
  return found[0]!;
}

const HEX = '(#[0-9a-f]{6})';
const ramp = (theme: string) => {
  const m = only(appCss, new RegExp(`--app-grad-${theme}: linear-gradient\\(to right in oklab, ${HEX}, ${HEX}\\);`, 'g'));
  return [m[1]!, m[2]!] as [string, string];
};
const grounds = [...frameCss.matchAll(new RegExp(`--sf-page: ${HEX};`, 'g'))].map((m) => m[1]!);

describe('the title', () => {
  it('the contrast sum and the sampler are right, and can fail', () => {
    expect(contrast(rgb('#767676'), rgb('#ffffff'))).toBeCloseTo(4.54, 2);
    // The suite's first gradient, which was replaced because it fell just short.
    expect(weakest(['#0099ff', '#0051cc'], '#ffffff', 'oklab')).toBeCloseTo(2.9998, 4);
  });

  it('stands on the page grounds the ramps were measured on', () => {
    expect(grounds).toEqual(['#ffffff', '#101828']);
  });

  it.each(
    (['light', 'dark'] as const).flatMap((theme) => (['oklab', 'srgb'] as const).map((space) => [theme, space] as const)),
  )('is at least 3 : 1 at every point: %s, in %s', (theme, space) => {
    expect(weakest(ramp(theme), grounds[theme === 'light' ? 0 : 1]!, space)).toBeGreaterThanOrEqual(BAR);
  });

  it('is drawn on its two words and nowhere else', () => {
    const files = ['AppHeader', 'AppMenu', 'AppFooter', 'HomePage', 'AboutPage', 'ChangelogPage', 'CrashScreen'];
    const words = files.flatMap((name) =>
      [...readFileSync(`src/components/shell/${name}.tsx`, 'utf-8').matchAll(/sf-grad">([^<]*)</g)].map((m) => [name, m[1]]),
    );
    expect(words).toEqual([
      ['AppHeader', 'SPERT'],
      ['AppHeader', 'Acuity'],
    ]);
    expect(appCss.replace(/\/\*[\s\S]*?\*\//g, '').match(/#[0-9a-f]{3,8}\b/gi)).toHaveLength(4);
  });
});
