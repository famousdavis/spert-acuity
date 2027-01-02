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
/**
 * A stored record that this version cannot read is copied here before anything is written in its place. There is one
 * such copy: a later one takes its place.
 */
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

/** Undefined if the browser will not be read, which is not the same as holding nothing. */
function read(key: string): string | null | undefined {
  try {
    return localStorage.getItem(key);
  } catch {
    return undefined;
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

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * What two tabs have typed, one of them without seeing the other. `seen` is what both started from. Where the other tab
 * has changed something since, its change stands, and everywhere else this tab's typing does.
 */
function typedByBoth(mine: Typing, theirs: Typing, seen: Typing): Typing {
  const ids = new Set([...Object.keys(mine), ...Object.keys(theirs)]);
  const both = [...ids].map((id) => [id, same(theirs[id], seen[id]) ? mine[id] : theirs[id]] as const);
  return Object.fromEntries(both.filter(([, texts]) => texts !== undefined)) as Typing;
}

/**
 * The record of a tab that was refused, after another tab has stored something. Null if the stored one is to be taken
 * as it is: it is final, or it is another deal. Otherwise this tab's answers are added where the stored record has
 * none. Where both have one, the stored one stands. A record this tab has made final stays as it is.
 */
function answeredByBoth(mine: AcuityRecord, theirs: AcuityRecord): AcuityRecord | null {
  if (theirs.baseline.finished !== null || dealKey(mine) !== dealKey(theirs)) return null;
  if (mine.baseline.finished !== null) return mine;
  const answers = [...theirs.baseline.answers, ...mine.baseline.answers.slice(theirs.baseline.answers.length)];
  return { ...theirs, baseline: { ...theirs.baseline, answers } };
}

/**
 * Keeps the record in this browser. Several tabs may be open, and the stored copy belongs to all of them, so every
 * change first takes up what is stored, and is made to that. Nothing waits in between.
 *
 * Once the browser has refused to store something, this tab is ahead of the stored copy, and goes on from its own. It
 * still looks at the stored one each time. If that has changed since this tab last saw it, another tab has written, and
 * the two are brought together as `answeredByBoth` says.
 *
 * A refused tab can lose what it alone holds: everything since the refusal if it closes, or if another tab has stored a
 * final record or another deal; and its own change to an answer that another tab has stored again.
 */
export function createStore() {
  let kept = EMPTY;
  /** What was stored when this tab last looked or wrote. */
  let seen: { text: string | null; typing: Typing } = { text: null, typing: {} };
  /** A stored text that reads well but does not belong to the questions in use. */
  let misfit: string | null = null;
  const listeners = new Set<() => void>();

  function show(next: Kept): void {
    if (same(next, kept)) return;
    kept = next;
    listeners.forEach((listener) => listener());
  }

  /** What this tab should keep, now that it has looked at what is stored. */
  function broughtTogether(text: string | null): Kept {
    const record = text === misfit ? null : checkRecord(parse(text));
    const stored = record ? checkTyping(parse(read(TYPING_KEY) ?? null)) : {};
    const asStored = { record, typing: stored, refused: false, unreadable: text !== null && record === null };
    const ahead = kept.refused && kept.record ? kept.record : null;
    const typing = typedByBoth(kept.typing, stored, seen.typing);
    if (kept.refused && text === seen.text) return record ? { ...kept, typing } : kept;
    // Another tab has stored something that cannot be read. This tab goes on, and copies that aside before it writes.
    if (ahead && asStored.unreadable) return { ...kept, unreadable: true };
    const both = ahead && record && answeredByBoth(ahead, record);
    return both ? { ...kept, record: both, typing, unreadable: false } : asStored;
  }

  /** Takes up what is stored. If the browser will not even be read, what is in memory is all there is. */
  function takeUp(): Kept {
    const text = read(RECORD_KEY);
    if (text === undefined) return kept;
    show(broughtTogether(text));
    seen = { text, typing: checkTyping(parse(read(TYPING_KEY) ?? null)) };
    return kept;
  }

  /** Copies aside what cannot be read. Until that has worked, nothing may be written in its place. */
  function copyAside(): boolean {
    const text = read(RECORD_KEY);
    return typeof text !== 'string' || write(ASIDE_KEY, text);
  }

  /** Writes what changed. The record goes first: if the page closes in between, typing is left over and no answer is lost. */
  function save(before: Kept, record: AcuityRecord, typing: Typing): void {
    const free = !before.unreadable || copyAside();
    let stored = free;
    if (stored && (record !== before.record || before.refused)) {
      const text = JSON.stringify(record);
      stored = write(RECORD_KEY, text);
      if (stored) seen = { ...seen, text };
    }
    if (stored) stored = write(TYPING_KEY, JSON.stringify(typing));
    if (stored) seen = { ...seen, typing };
    show({ record, typing, refused: !stored, unreadable: !free });
  }

  /** Takes up what is stored and gives it if it is still the deal the caller is working on, and not final. */
  function open(key: string): (Kept & { record: AcuityRecord }) | null {
    const now = takeUp();
    if (now.record && dealKey(now.record) === key && now.record.baseline.finished === null) {
      return { ...now, record: now.record };
    }
    return null;
  }

  takeUp();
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
      if (listeners.size === 0) sources.forEach(([target, name]) => target.addEventListener(name, takeUp));
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) sources.forEach(([target, name]) => target.removeEventListener(name, takeUp));
      };
    },

    /** Looks again at what is stored, and gives it. */
    refresh: takeUp,

    /** Keeps a new record, unless another tab has begun: a deal is made once. */
    begin(record: AcuityRecord): void {
      const now = takeUp();
      if (!now.record) save(now, record, {});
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

    /**
     * Makes the Baseline final, in every tab. What another tab was typing over an answer at that moment is lost, and the
     * answer already given stands.
     */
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
      misfit = read(RECORD_KEY) ?? null;
      show({ ...EMPTY, refused: kept.refused, unreadable: misfit !== null });
    },
  };
}

export type Store = ReturnType<typeof createStore>;
