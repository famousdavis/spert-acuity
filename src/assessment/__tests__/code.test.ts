// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { afterEach, describe, expect, it } from 'vitest';

import { linkTo, readCode, takeCodeFromAddress, writeCode } from '../code';
import { recordWith, seeded } from './records';

const random = seeded(99);
const full = recordWith(20, random);
const code = writeCode(full);

/** CRC-32 by its published definition, written apart from the app's, so that a hostile code can be given a good check. */
function crc(text: string): string {
  let bits = [...text].flatMap((ch) => Array.from({ length: 8 }, (_, i) => (ch.charCodeAt(0) >> i) & 1));
  bits = [...bits, ...Array<number>(32).fill(0)].map((bit, i) => (i < 32 ? bit ^ 1 : bit));
  let rest = 0n;
  for (const bit of bits) {
    rest = (rest << 1n) | BigInt(bit);
    if (rest >> 32n) rest ^= 0x104c11db7n;
  }
  const reversed = [...rest.toString(2).padStart(32, '0')].reverse().join('');
  return ((BigInt(`0b${reversed}`) ^ 0xffffffffn) & 0xffffffffn).toString(16).padStart(8, '0');
}

/** The code with its body changed and its check made good again. */
function forged(change: (parts: string[]) => void): string {
  const parts = code.slice(0, -8).split('Z');
  change(parts);
  const body = parts.join('Z');
  return body + crc(body);
}

describe('writing and reading a code', () => {
  it('gives back the same record, for 1,000 of them', () => {
    const records = Array.from({ length: 1000 }, (_, i) => recordWith(i % 21, random, i % 21 === 20 && i % 2 === 0));
    expect(records.filter((record) => JSON.stringify(readCode(writeCode(record))) !== JSON.stringify(record))).toEqual([]);
  });

  it('is letters and digits only, and about 500 characters for a full Baseline', () => {
    expect(code).toMatch(/^ACU1[0-9A-Za-z]+$/);
    expect(code.length).toBeGreaterThan(400);
    expect(code.length).toBeLessThan(700);
  });

  it('ends in the check of everything before it, as published for CRC-32', () => {
    expect(crc('123456789')).toBe('cbf43926');
    expect(code.slice(-8)).toBe(crc(code.slice(0, -8)));
  });

  it('ignores what copying adds', () => {
    const wrapped = `\ufeff  ${code.replace(/.{60}/g, '$&\r\n')}\u200b\u00ad \n`;
    expect(readCode(wrapped)).toEqual(full);
  });

  const link = linkTo(code, { origin: 'https://example.test', pathname: '/' });
  it.each([
    ['words before it', `Here is my code: ${code}`],
    ['words after it', `${code} Thanks, and see you on the 8th`],
    ['a full stop after it', `${code}.`],
    ['quotation marks', `\u201c${code}\u201d`],
    ['brackets', `<${code}>`],
    ['a link and words', `Open ${link} to carry on. Zoe`],
    ['mail quoting', `On Friday Zack wrote:\n> ${code.replace(/.{70}/g, '$&\n> ')}\n> Thanks`],
  ])('finds it among other text: %s', (_, text) => {
    expect(readCode(text)).toEqual(full);
  });

  it('does not choose between two codes', () => {
    const other = writeCode(recordWith(20, random));
    for (const text of [`${code}\n${other}`, `Mine: ${code}, and the old one: ${other}`, `${code} ${other.replace('ACU1', 'ACU2')}`]) {
      expect(readCode(text)).toBeNull();
    }
  });

  it('can be read from a whole link', () => {
    const link = linkTo(code, { origin: 'https://example.test', pathname: '/' });
    expect(link).toBe(`https://example.test/#code=${code}`);
    expect(readCode(link)).toEqual(full);
  });
});

describe('a damaged code', () => {
  const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_. ';
  const codes = Array.from({ length: 10 }, () => writeCode(recordWith(20, random)));

  it.each(codes.map((one, i) => [i + 1, one] as const))('is refused, whatever the damage: code %i', (_, one) => {
    expect(readCode(one)).not.toBeNull();
    const accepted: string[] = [];
    const attempt = (damaged: string) => damaged !== one && readCode(damaged) && accepted.push(damaged);
    for (let i = 0; i < one.length; i += 1) {
      const [before, here, after] = [one.slice(0, i), one[i]!, one.slice(i + 1)];
      for (const other of ALPHABET) attempt(before + other + after);
      attempt(before);
      attempt(before + after);
      attempt(one.slice(0, i) + after.slice(0, 1) + here + after.slice(1));
    }
    expect(accepted).toEqual([]);
  }, 60_000);

  it('is refused with words around it too', () => {
    const one = codes[0]!;
    const accepted: string[] = [];
    for (let i = 0; i < one.length; i += 1) {
      const [before, here, after] = [one.slice(0, i), one[i]!, one.slice(i + 1)];
      const damaged = [...ALPHABET].filter((other) => other !== here).map((other) => before + other + after);
      // What is cut off is followed by a word that cannot be taken for the lost end.
      for (const bad of [...damaged, before, before + after]) {
        if (readCode(`My code: ${bad} . Yours`)) accepted.push(bad);
      }
    }
    expect(accepted).toEqual([]);
  }, 60_000);
});

describe('a code somebody made', () => {
  const first = full.baseline.questions[0]!;
  const edit = (part: number, from: string | RegExp, to: string) => (parts: string[]) => {
    parts[part] = parts[part]!.replace(from, to);
  };

  it('is read if nothing in it is wrong, so these are refused for what was changed', () => {
    expect(readCode(forged(() => {}))).toEqual(full);
    expect(readCode(forged(edit(7, /^\d+V[^V]+V[^X]+/, '1V5V6')))?.baseline.answers[0]).toMatchObject({ lower: 5, upper: 6 });
  });

  it.each<[string, (parts: string[]) => void]>([
    ['from a newer version of the app', edit(0, 'ACU1', 'ACU2')],
    ['with no version', edit(0, 'ACU1', 'ACU')],
    ['with two answers to one question', edit(4, full.baseline.questions[1]!, first)],
    ['with a question in both rounds twice', edit(5, full.mastery.questions[1]!, full.mastery.questions[0]!)],
    ['with NaN', edit(7, /V[^V]+V/, 'VNaNV')],
    ['with infinity', edit(7, /V[^V]+V/, 'VInfinityV')],
    ['with a minus infinity', edit(7, /V[^V]+V/, 'VmInfinityV')],
    ['with an exponent', edit(7, /^\d+V[^V]+V[^X]+/, '1V1V1e5')],
    ['with an empty number', edit(7, /V[^V]+V/, 'VV')],
    ['with a low above its high', edit(7, /^\d+V[^V]+V[^X]+/, '1V9V8')],
    ['with a number written another way', edit(7, /^\d+V[^V]+V[^X]+/, '1V5p0V6')],
    ['with a part too many in an answer', edit(7, /^\d+V[^V]+V[^X]+/, '1V5V6V7')],
    ['with a part too few in an answer', edit(7, /^\d+V[^V]+V[^X]+/, '1V5')],
    ['with an answer missing but a finish date', edit(7, /^[^X]+X/, '')],
    ['with 21 answers', edit(7, /$/, 'X1V5V6')],
    ['with a day that does not exist', edit(2, /.+/, '20270230')],
    ['with a day written another way', edit(2, /.+/, '2027-1-12')],
    ['with __proto__ for a pool', edit(1, /.+/, '__proto__')],
    ['with __proto__ for a question', edit(4, first, '__proto__')],
    ['with a section too many', (parts) => parts.push('')],
    ['with a section missing', (parts) => parts.splice(6, 1)],
    ...[1, 2, 3, 4, 5, 6, 7].map((part): [string, (parts: string[]) => void] => [
      `with markup in part ${part}`,
      edit(part, /^[^XV]+/, '<imgonerror=alert(1)>'),
    ]),
  ])('%s is refused', (_, change) => {
    expect(readCode(forged(change))).toBeNull();
  });

  it.each(['', ' ', 'ACU1', 'hello', '#code=', '__proto__', '{"format":1}', code.toUpperCase(), code.toLowerCase(), code + code])(
    'is not %j',
    (text) => {
      expect(readCode(text)).toBeNull();
    },
  );

  it('is refused for its length before anything else is done with it', () => {
    expect(readCode('ACU1Z' + 'x'.repeat(4000))).toBeNull();
    expect(readCode('ACU1Z' + ' '.repeat(50_000) + code)).toBeNull();
  });
});

describe('a code in the address', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('is taken out of it, and nothing else is', () => {
    window.history.replaceState(null, '', `/?a=1#code=${code}`);
    expect(takeCodeFromAddress()).toBe(code);
    expect(window.location.href).not.toContain('code');
    expect(window.location.search).toBe('?a=1');
    expect(takeCodeFromAddress()).toBeNull();
  });

  it("is not seen in the skip link's address", () => {
    window.history.replaceState(null, '', '/#main');
    expect(takeCodeFromAddress()).toBeNull();
    expect(window.location.hash).toBe('#main');
  });
});
