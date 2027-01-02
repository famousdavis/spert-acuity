// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// @vitest-environment node
// Loading vite.config.ts loads esbuild, which refuses jsdom.

import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import vercel from '../../vercel.json';
import viteConfig from '../../vite.config';

const HEADERS = {
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  // The app is being built: no search engine lists it until the first class.
  'X-Robots-Tag': 'noindex, nofollow',
  'Content-Security-Policy': expect.any(String) as string,
};

/** The app loads its own files, and asks its own server for questions. Loosening one of these is a decision, never a fix. */
const POLICY = {
  'default-src': ["'none'"],
  'script-src': ["'self'"],
  'style-src': ["'self'"],
  'img-src': ["'self'"],
  'connect-src': ["'self'"],
  'worker-src': ["'none'"],
  'object-src': ["'none'"],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
  'frame-ancestors': ["'none'"],
};

const sent = vercel.headers.flatMap(({ headers }) => headers);
const policy = (sent.find(({ key }) => key === 'Content-Security-Policy')?.value ?? '')
  .split(';')
  .map((directive) => directive.trim().split(/\s+/));

describe('the security headers', () => {
  it('go out with every response', () => {
    expect(vercel.headers.map(({ source }) => source)).toEqual(['/(.*)']);
  });

  it('are these seven, each once, with these values', () => {
    expect(sent).toHaveLength(Object.keys(HEADERS).length);
    expect(Object.fromEntries(sent.map(({ key, value }) => [key, value]))).toEqual(HEADERS);
  });

  it('hold the policy to these ten directives, each once, with these values', () => {
    expect(policy).toHaveLength(Object.keys(POLICY).length);
    expect(Object.fromEntries(policy.map(([name, ...sources]) => [name, sources]))).toEqual(POLICY);
  });

  it('are what `vite preview` sends, read from vercel.json and written nowhere else', () => {
    expect(viteConfig.preview?.headers).toEqual(Object.fromEntries(sent.map(({ key, value }) => [key, value])));
    const source = readFileSync('vite.config.ts', 'utf-8');
    expect(source).toContain("import vercel from './vercel.json'");
    expect(source).not.toMatch(/-src '|nosniff|max-age/);
  });

  it('are not broken by the build: no preload polyfill, which the bundle has no use for', () => {
    expect(viteConfig.build?.modulePreload).toEqual({ polyfill: false });
  });

  it('leave nothing in index.html for the policy to refuse', () => {
    const html = readFileSync('index.html', 'utf-8');
    expect(html).not.toMatch(/<style|\sstyle=|\son[a-z]+=/i);
    const scripts = [...html.matchAll(/<script\b([^>]*)>([^<]*)<\/script>/g)];
    expect(scripts).toHaveLength(2);
    expect(scripts.filter(([, attributes, body]) => !/\ssrc="\//.test(attributes!) || body!.trim())).toEqual([]);
  });
});
