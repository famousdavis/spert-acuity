// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import {
  checkRecord,
  checkTyping,
  dealKey,
  withAnswer,
  withFinish,
  type AcuityRecord,
  type Answer,
  type Typing,
} from './record';

export const RECORD_KEY = 'spertacuity-record';
export const TYPING_KEY = 'spertacuity-typing';
/** A stored record that this version cannot read is copied here before anything is written in its place. */
export const ASIDE_KEY = 'spertacuity-record-unreadable';
const TEST_KEY = 'spertacuity-test';

export interface Kept {
  record: AcuityRecord | null;
  typing: Typing;
  /** The browser refuses to store. Answers are then held in memory until the page closes. */
  refused: boolean;
  /** Something is stored that this version cannot read. */
  unreadable: boolean;
}

const EMPTY: Kept = { record: null, typing: {}, refused: false, unreadable: false };

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Says whether the browser took it. */
function write(key: string, text: string): boolean {
  try {
    localStorage.setItem(key, text);
    return true;
  } catch {
    return false;
  }
}

function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage is blocked, so there is nothing in it to remove.
  }
}

function parse(text: string | null): unknown {
  try {
    return JSON.parse(text ?? 'null');
  } catch {
    return null;
  }
}

function without(typing: Typing, id: string): Typing {
  return Object.fromEntries(Object.entries(typing).filter(([key]) => key !== id));
}

/**
 * Keeps the record in this browser. Several tabs may be open, and the stored copy belongs to all of them, so every
 * change first takes up what is stored, and is made to that. Nothing waits in between, so no other tab's answer is
 * written over. Once the browser has refused to store something, the copy in memory is the newer one and counts.
 */
export function createStore() {
  let kept = EMPTY;
  /** A stored text that reads well but does not belong to the questions in use. */
  let misfit: string | null = null;
  const listeners = new Set<() => void>();

  function takeUp(): Kept {
    if (kept.refused) return kept;
    const text = read(RECORD_KEY);
    const record = text === misfit ? null : checkRecord(parse(text));
    const typing = record ? checkTyping(parse(read(TYPING_KEY))) : {};
    return { record, typing, refused: false, unreadable: text !== null && record === null };
  }

  function show(next: Kept): void {
    if (JSON.stringify(next) === JSON.stringify(kept)) return;
    kept = next;
    listeners.forEach((listener) => listener());
  }

  const refresh = () => show(takeUp());

  /** Writes what changed. The record goes first: if the page closes in between, typing is left over and no answer is lost. */
  function save(before: Kept, record: AcuityRecord, typing: Typing): void {
    let stored = true;
    const unreadable = before.unreadable ? read(RECORD_KEY) : null;
    if (unreadable !== null) stored = write(ASIDE_KEY, unreadable);
    if (stored && (record !== before.record || before.refused)) stored = write(RECORD_KEY, JSON.stringify(record));
    if (stored && (typing !== before.typing || before.refused)) stored = write(TYPING_KEY, JSON.stringify(typing));
    show({ record, typing, refused: !stored, unreadable: false });
  }

  /** Takes up what is stored and gives it if it is still the deal the caller is working on. Otherwise shows what is there. */
  function open(key: string): (Kept & { record: AcuityRecord }) | null {
    const now = takeUp();
    if (now.record && dealKey(now.record) === key && now.record.baseline.finished === null) {
      return { ...now, record: now.record };
    }
    show(now);
    return null;
  }

  kept = takeUp();
  if (write(TEST_KEY, '1')) remove(TEST_KEY);
  else kept = { ...kept, refused: true };

  return {
    get: () => kept,

    subscribe(listener: () => void): () => void {
      // A tab that was asleep may have missed a change, so it looks again when it is shown.
      const sources = [
        [window, 'storage'],
        [window, 'pageshow'],
        [document, 'visibilitychange'],
      ] as const;
      if (listeners.size === 0) sources.forEach(([target, name]) => target.addEventListener(name, refresh));
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) sources.forEach(([target, name]) => target.removeEventListener(name, refresh));
      };
    },

    /** Looks again at what is stored, and gives it. */
    refresh(): Kept {
      refresh();
      return kept;
    },

    /** Keeps a new record, unless another tab has begun: a deal is made once. */
    begin(record: AcuityRecord): void {
      const now = takeUp();
      if (now.record) show(now);
      else save(now, record, {});
    },

    /** Keeps what stands in the two boxes, at every change. */
    type(key: string, id: string, low: string, high: string): void {
      const now = open(key);
      if (now) save(now, now.record, { ...now.typing, [id]: [low, high] });
    },

    answer(key: string, answer: Answer): boolean {
      const now = open(key);
      const record = now && withAnswer(now.record, answer);
      if (!now || !record) return false;
      save(now, record, without(now.typing, answer.question));
      return true;
    },

    /** Makes the Baseline final, in every tab. Something half typed in another tab is not an answer, and goes. */
    finish(key: string, today: string): boolean {
      const now = open(key);
      const record = now && withFinish(now.record, today);
      if (!now || !record) return false;
      save(now, record, {});
      return true;
    },

    /** Puts a restored record in the place of whatever is here. */
    replace(record: AcuityRecord): void {
      save(takeUp(), record, {});
    },

    /** The stored record reads well but belongs to other questions. It is then treated as one that cannot be read. */
    setAside(): void {
      misfit = read(RECORD_KEY);
      show({ ...EMPTY, refused: kept.refused, unreadable: misfit !== null });
    },
  };
}

export type Store = ReturnType<typeof createStore>;
