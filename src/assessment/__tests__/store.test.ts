// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { dealKey, type AcuityRecord } from '../record';
import { ASIDE_KEY, createStore, RECORD_KEY, TYPING_KEY, type Store } from '../store';
import { recordWith, seeded } from './records';

const random = seeded(11);
const stored = () => JSON.parse(localStorage.getItem(RECORD_KEY) ?? 'null') as AcuityRecord | null;
const answer = (record: AcuityRecord, at: number, lower = 1) => ({
  question: record.baseline.questions[at]!,
  version: 1,
  lower,
  upper: 1000,
});

const unsubscribe: (() => void)[] = [];
/** A tab: a store that somebody is looking at, so that it hears of changes made elsewhere. */
function tab(): Store {
  const store = createStore();
  unsubscribe.push(store.subscribe(() => {}));
  return store;
}
/** jsdom has one window, so the event that a browser sends to the other tabs is sent here by hand. */
const tellOtherTabs = () => window.dispatchEvent(new StorageEvent('storage'));

function refuseWrites(on: (key: string) => boolean = () => true) {
  const real = Storage.prototype.setItem;
  return vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, text) {
    if (on(key)) throw new DOMException('full', 'QuotaExceededError');
    real.call(this, key, text);
  });
}

let record: AcuityRecord;
let key: string;
beforeEach(() => {
  localStorage.clear();
  record = recordWith(0, random);
  key = dealKey(record);
});
afterEach(() => {
  unsubscribe.splice(0).forEach((stop) => stop());
  vi.restoreAllMocks();
});

describe('keeping', () => {
  it('starts with nothing, and leaves nothing behind by looking', () => {
    expect(tab().get()).toEqual({ record: null, typing: {}, refused: false, unreadable: false });
    expect(localStorage).toHaveLength(0);
  });

  it('has every change in storage as soon as it is made', () => {
    const store = tab();
    store.begin(record);
    expect(stored()).toEqual(record);
    store.type(key, record.baseline.questions[0]!, '12', '');
    expect(createStore().get().typing).toEqual({ [record.baseline.questions[0]!]: ['12', ''] });
    expect(store.answer(key, answer(record, 0))).toBe(true);
    expect(stored()?.baseline.answers).toEqual([answer(record, 0)]);
    expect(createStore().get()).toEqual(store.get());
    expect(store.get().typing).toEqual({});
  });

  it('removes the typing of the answered question only', () => {
    const store = tab();
    const [one, two] = record.baseline.questions as [string, string];
    store.begin(record);
    store.type(key, one, '1', '2');
    store.type(key, two, '3', '4');
    store.answer(key, answer(record, 0));
    expect(createStore().get().typing).toEqual({ [two]: ['3', '4'] });
  });

  it('writes the answer before it removes the typing, so a page that closes in between loses nothing', () => {
    const store = tab();
    store.begin(record);
    const write = vi.spyOn(Storage.prototype, 'setItem');
    store.type(key, record.baseline.questions[0]!, '1', '1000');
    store.answer(key, answer(record, 0));
    expect(write.mock.calls.map(([name]) => name)).toEqual([TYPING_KEY, RECORD_KEY, TYPING_KEY]);
  });

  it('tells its listeners of a change, and only of a change', () => {
    const store = tab();
    const heard = vi.fn();
    unsubscribe.push(store.subscribe(heard));
    store.begin(record);
    expect(heard).toHaveBeenCalledTimes(1);
    store.refresh();
    tellOtherTabs();
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('puts a restored record in the place of what is there, with its typing', () => {
    const store = tab();
    store.begin(record);
    store.type(key, record.baseline.questions[0]!, '1', '');
    const other = recordWith(20, random);
    store.replace(other);
    expect(createStore().get()).toEqual({ record: other, typing: {}, refused: false, unreadable: false });
  });
});

describe('two tabs', () => {
  it('lose no answer, in whatever turn they answer, even before a tab has heard of the other', () => {
    const [a, b] = [tab(), tab()];
    a.begin(record);
    for (let at = 0; at < 20; at += 1) expect((at % 2 ? a : b).answer(key, answer(record, at, at))).toBe(true);
    expect(stored()?.baseline.answers.map(({ lower }) => lower)).toEqual(Array.from({ length: 20 }, (_, i) => i));
    tellOtherTabs();
    expect(a.get()).toEqual(b.get());
  });

  it('deal once: the second to begin takes up the deal of the first', () => {
    const [a, b] = [tab(), tab()];
    a.begin(record);
    b.begin(recordWith(0, random));
    expect(stored()).toEqual(record);
    expect(b.get().record).toEqual(record);
  });

  it('keep what is typed in both', () => {
    const [a, b] = [tab(), tab()];
    const [one, two] = record.baseline.questions as [string, string];
    a.begin(record);
    a.type(key, one, '5', '');
    b.type(key, two, '', '7');
    expect(createStore().get().typing).toEqual({ [one]: ['5', ''], [two]: ['', '7'] });
  });

  it('leave final answers alone once either has finished', () => {
    const [a, b] = [tab(), tab()];
    const open = recordWith(20, random, false);
    const last = open.baseline.questions[19]!;
    a.begin(open);
    b.type(dealKey(open), last, '7', '');
    expect(a.finish(dealKey(open), '2027-01-14')).toBe(true);
    const final = localStorage.getItem(RECORD_KEY);
    b.type(dealKey(open), last, '77', '');
    expect(b.answer(dealKey(open), { question: last, version: 1, lower: 7, upper: 8 })).toBe(false);
    expect(b.finish(dealKey(open), '2027-02-14')).toBe(false);
    expect(localStorage.getItem(RECORD_KEY)).toBe(final);
    expect(b.get().typing).toEqual({});
    expect(b.get().record?.baseline.finished).toBe('2027-01-14');
  });

  it('do not mix two deals after one of them restored another record', () => {
    const [a, b] = [tab(), tab()];
    a.begin(record);
    const other = recordWith(3, random);
    b.replace(other);
    expect(a.answer(key, answer(record, 0))).toBe(false);
    a.type(key, record.baseline.questions[0]!, '1', '');
    expect(stored()).toEqual(other);
    expect(a.get()).toEqual({ record: other, typing: {}, refused: false, unreadable: false });
  });

  it('both start over when the data is cleared, and neither writes it back', () => {
    const [a, b] = [tab(), tab()];
    a.begin(record);
    tellOtherTabs();
    localStorage.clear();
    a.type(key, record.baseline.questions[0]!, '1', '');
    expect(a.get().record).toBeNull();
    expect(b.get().record).toEqual(record);
    tellOtherTabs();
    expect(b.get().record).toBeNull();
    expect(localStorage).toHaveLength(0);
  });

  it('look again when a sleeping tab is shown', () => {
    const [a, b] = [tab(), tab()];
    a.begin(record);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(b.get().record).toEqual(record);
  });

  it('stop listening when nobody looks', () => {
    const store = createStore();
    store.subscribe(() => {})();
    localStorage.setItem(RECORD_KEY, JSON.stringify(record));
    tellOtherTabs();
    expect(store.get().record).toBeNull();
  });
});

describe('a browser that refuses', () => {
  it('is known from the start, and every answer is held until the page closes', () => {
    refuseWrites();
    const store = tab();
    expect(store.get().refused).toBe(true);
    store.begin(record);
    for (let at = 0; at < 20; at += 1) {
      store.type(key, record.baseline.questions[at]!, '1', '');
      expect(store.answer(key, answer(record, at, at))).toBe(true);
      tellOtherTabs();
    }
    expect(store.finish(key, '2027-01-14')).toBe(true);
    expect(store.get().record?.baseline.answers.map(({ lower }) => lower)).toEqual(Array.from({ length: 20 }, (_, i) => i));
    expect(store.get().refused).toBe(true);
  });

  it('may begin to refuse halfway, and may stop refusing: nothing is lost in between', () => {
    const store = tab();
    store.begin(record);
    store.answer(key, answer(record, 0));
    const refusal = refuseWrites();
    store.answer(key, answer(record, 1));
    store.type(key, record.baseline.questions[2]!, '5', '');
    expect(store.get()).toMatchObject({ refused: true, record: { baseline: { answers: [{}, {}] } } });
    refusal.mockRestore();
    store.type(key, record.baseline.questions[2]!, '55', '');
    expect(store.get().refused).toBe(false);
    expect(createStore().get()).toEqual(store.get());
    expect(stored()?.baseline.answers).toHaveLength(2);
  });

  it('may refuse even to be looked at', () => {
    for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new DOMException('blocked', 'SecurityError');
      });
    }
    const store = tab();
    store.begin(record);
    expect(store.answer(key, answer(record, 0))).toBe(true);
    expect(store.get()).toMatchObject({ refused: true, record: { baseline: { answers: [{}] } } });
  });

  it('may take the test and then refuse to let go of it', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(tab().get().refused).toBe(false);
  });
});

describe('a tab that was refused, when another tab has stored something since', () => {
  /** Two tabs at question 6. The first is refused, and answers three more in memory. Then there is room again. */
  function behind() {
    const [a, b] = [tab(), tab()];
    a.begin(record);
    for (let at = 0; at < 5; at += 1) a.answer(key, answer(record, at, at));
    b.refresh();
    const refusal = refuseWrites();
    for (let at = 5; at < 8; at += 1) a.answer(key, answer(record, at, 100 + at));
    refusal.mockRestore();
    expect(a.get()).toMatchObject({ refused: true, record: { baseline: { answers: { length: 8 } } } });
    expect(stored()?.baseline.answers).toHaveLength(5);
    return [a, b] as const;
  }
  const lows = (from: AcuityRecord | null) => from?.baseline.answers.map(({ lower }) => lower);

  it('takes up a finished record as it is, and cannot open it again', () => {
    const [a, b] = behind();
    for (let at = 5; at < 20; at += 1) b.answer(key, answer(record, at, at));
    b.finish(key, '2027-01-14');
    const final = stored();
    expect(a.answer(key, answer(record, 8, 108))).toBe(false);
    expect(stored()).toEqual(final);
    expect(a.get()).toEqual({ record: final, typing: {}, refused: false, unreadable: false });
  });

  it('adds its answers where the stored record has none, and lets the stored ones stand', () => {
    const [a, b] = behind();
    b.answer(key, answer(record, 5, 5));
    expect(a.answer(key, answer(record, 8, 108))).toBe(true);
    expect(lows(stored())).toEqual([0, 1, 2, 3, 4, 5, 106, 107, 108]);
    expect(a.get().refused).toBe(false);
    b.refresh();
    expect(b.get().record).toEqual(stored());
  });

  it('shows the answers of both as soon as it hears of the other', () => {
    const [a, b] = behind();
    b.answer(key, answer(record, 5, 5));
    tellOtherTabs();
    expect(lows(a.get().record)).toEqual([0, 1, 2, 3, 4, 5, 106, 107]);
    expect(a.get().refused).toBe(true);
  });

  it('keeps what both have typed', () => {
    const [a, b] = behind();
    const ids = record.baseline.questions;
    const refusal = refuseWrites();
    a.type(key, ids[8]!, '8', '');
    refusal.mockRestore();
    b.type(key, ids[5]!, '5', '');
    a.type(key, ids[8]!, '88', '');
    expect(createStore().get().typing).toEqual({ [ids[5]!]: ['5', ''], [ids[8]!]: ['88', ''] });
  });

  it('does not bring back typing that it has answered since', () => {
    const store = tab();
    const ids = record.baseline.questions;
    store.begin(record);
    store.type(key, ids[0]!, '1', '');
    const refusal = refuseWrites();
    store.answer(key, answer(record, 0));
    refusal.mockRestore();
    store.type(key, ids[1]!, '2', '');
    expect(createStore().get().typing).toEqual({ [ids[1]!]: ['2', ''] });
  });

  it('takes up another deal as it is', () => {
    const [a, b] = behind();
    const other = recordWith(3, random);
    b.replace(other);
    expect(a.answer(key, answer(record, 8))).toBe(false);
    expect(stored()).toEqual(other);
    expect(a.get()).toMatchObject({ record: other, refused: false });
  });

  it('starts over when the data was cleared', () => {
    const [a] = behind();
    localStorage.clear();
    tellOtherTabs();
    expect(a.get()).toEqual({ record: null, typing: {}, refused: false, unreadable: false });
  });

  it('keeps its own finished record, whose true values have been shown', () => {
    const [a, b] = [tab(), tab()];
    const open = recordWith(20, random, false);
    const openKey = dealKey(open);
    a.begin(open);
    b.refresh();
    const refusal = refuseWrites();
    a.finish(openKey, '2027-01-14');
    refusal.mockRestore();
    const mine = a.get().record;
    b.answer(openKey, { question: open.baseline.questions[3]!, version: 1, lower: 1, upper: 2 });
    a.refresh();
    expect(a.get().record).toEqual(mine);
  });

  it('copies aside a record it cannot read before it writes its own', () => {
    const [a] = behind();
    localStorage.setItem(RECORD_KEY, '{"format":3}');
    a.answer(key, answer(record, 8, 108));
    expect(localStorage.getItem(ASIDE_KEY)).toBe('{"format":3}');
    expect(lows(stored())).toHaveLength(9);
  });
});

it('a browser that stops letting itself be read takes no answer away', () => {
  const store = tab();
  store.begin(record);
  store.answer(key, answer(record, 0));
  for (const method of ['getItem', 'setItem'] as const) {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
  }
  expect(store.answer(key, answer(record, 1))).toBe(true);
  expect(store.answer(key, answer(record, 2))).toBe(true);
  expect(store.get()).toMatchObject({ refused: true, record: { baseline: { answers: { length: 3 } } } });
});

it('says that it is refused when only the typing has no room', () => {
  const store = tab();
  store.begin(record);
  const refusal = refuseWrites((name) => name === TYPING_KEY);
  store.type(key, record.baseline.questions[0]!, '5', '');
  expect(store.get()).toMatchObject({ refused: true, typing: { [record.baseline.questions[0]!]: ['5', ''] } });
  refusal.mockRestore();
});

describe('a stored record that cannot be read', () => {
  it.each(['not JSON {', '{"format":3}', '{"format":2,"units":"<b>"}', '""'])('%j is reported and left where it is', (text) => {
    localStorage.setItem(RECORD_KEY, text);
    const store = tab();
    expect(store.get()).toMatchObject({ record: null, unreadable: true });
    expect(localStorage.getItem(RECORD_KEY)).toBe(text);
    expect(localStorage.getItem(ASIDE_KEY)).toBeNull();
  });

  it('is copied aside before anything is written in its place', () => {
    localStorage.setItem(RECORD_KEY, '{"format":3}');
    const store = tab();
    store.begin(record);
    expect(localStorage.getItem(ASIDE_KEY)).toBe('{"format":3}');
    expect(stored()).toEqual(record);
    expect(store.get().unreadable).toBe(false);
  });

  it('is not written over if it cannot be copied aside', () => {
    localStorage.setItem(RECORD_KEY, '{"format":3}');
    const store = tab();
    refuseWrites((name) => name === ASIDE_KEY);
    store.begin(record);
    // Not at the first write, and not at any later one.
    store.answer(key, answer(record, 0));
    store.type(key, record.baseline.questions[1]!, '5', '');
    expect(localStorage.getItem(RECORD_KEY)).toBe('{"format":3}');
    expect(store.get()).toMatchObject({ refused: true, record: { baseline: { answers: { length: 1 } } } });
    vi.restoreAllMocks();
    store.type(key, record.baseline.questions[1]!, '55', '');
    expect(localStorage.getItem(ASIDE_KEY)).toBe('{"format":3}');
    expect(stored()?.baseline.answers).toHaveLength(1);
    expect(store.get()).toMatchObject({ refused: false, unreadable: false });
  });

  it('is set aside without forgetting that the browser refuses', () => {
    refuseWrites();
    const store = tab();
    store.begin(record);
    store.setAside();
    expect(store.get().refused).toBe(true);
  });

  it('may be gone by the time something is written, and then nothing is copied', () => {
    localStorage.setItem(RECORD_KEY, '{"format":3}');
    const refusal = refuseWrites();
    const store = tab();
    refusal.mockRestore();
    localStorage.clear();
    store.begin(record);
    expect(localStorage.getItem(ASIDE_KEY)).toBeNull();
    expect(stored()).toEqual(record);
  });

  it('may be a good record of other questions, which is set aside the same way', () => {
    const store = tab();
    store.begin(record);
    store.setAside();
    expect(store.get()).toMatchObject({ record: null, unreadable: true });
    tellOtherTabs();
    expect(store.get().record).toBeNull();
    const next = recordWith(0, random);
    store.begin(next);
    expect(JSON.parse(localStorage.getItem(ASIDE_KEY)!)).toEqual(record);
    expect(stored()).toEqual(next);
  });

  it.each([
    ['cannot be read', () => localStorage.setItem(TYPING_KEY, '{"broken')],
    ['is gone', () => localStorage.removeItem(TYPING_KEY)],
  ])('keeps the record when the typing %s', (_, spoil) => {
    tab().begin(record);
    spoil();
    expect(createStore().get()).toEqual({ record, typing: {}, refused: false, unreadable: false });
  });
});
