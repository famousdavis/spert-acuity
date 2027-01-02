// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { takeCodeFromAddress, writeCode } from '../../assessment/code';
import { deal } from '../../assessment/deal';
import { questionIn, ROUND_SIZE, type Pool, type Question, type QuestionSource, type Units } from '../../assessment/questions';
import { carryOnAt, dealKey, fitsPool, newRecord, today, type AcuityRecord } from '../../assessment/record';
import type { Store } from '../../assessment/store';

/** Where a person is in the assessment. It is held in memory: after a reload the app opens on the home screen. */
export type Step =
  | { at: 'home'; restored?: boolean }
  | { at: 'before the first question' }
  /** `deal` says whose questions these are. If another tab replaces or clears the record, the step ends. */
  | { at: 'question'; index: number; deal: string }
  | { at: 'after the last question'; deal: string }
  | { at: 'result' }
  | { at: 'restore'; code: string };

const HOME: Step = { at: 'home' };

/**
 * The step between the last answer and the result. Activities that come before any result belong here, and the true
 * values are asked for only after them. There are none yet, so it leads straight to the result.
 */
const beforeTheResult = (): Step => ({ at: 'result' });

/** The step that can really be shown: a record may have been finished, replaced or cleared in another tab. */
function stillOpen(step: Step, record: AcuityRecord | null): Step {
  if (step.at === 'question' || step.at === 'after the last question') {
    return record && record.baseline.finished === null && dealKey(record) === step.deal ? step : HOME;
  }
  return step.at === 'result' && !record?.baseline.finished ? HOME : step;
}

export type Loading = 'loading' | 'failed' | null;

/**
 * The questions, asked for when the app opens, because every screen of the assessment says so if they are invented. They
 * are asked for once: a second caller waits for the same answer. Only a screen that needs them says that they are
 * loading or did not load.
 */
function useQuestions(source: QuestionSource) {
  const [pool, setPool] = useState<Pool | null>(null);
  const [loading, setLoading] = useState<Loading>(null);
  const loaded = useRef<Pool | null>(null);
  const asked = useRef<Promise<Pool> | null>(null);

  const fetchOnce = useCallback(async (): Promise<Pool | null> => {
    try {
      asked.current ??= source.questions();
      loaded.current = await asked.current;
      setPool(loaded.current);
      return loaded.current;
    } catch {
      asked.current = null;
      return null;
    }
  }, [source]);

  useEffect(() => {
    void fetchOnce();
  }, [fetchOnce]);

  /** Goes up when the person leaves a screen. What comes of a load begun there is not told on the next one. */
  const visit = useRef(0);
  const forget = useCallback(() => {
    visit.current += 1;
    setLoading(null);
  }, []);

  async function load(): Promise<Pool | null> {
    if (loaded.current) return loaded.current;
    const begun = visit.current;
    setLoading('loading');
    const came = await fetchOnce();
    if (visit.current === begun) setLoading(came ? null : 'failed');
    return came;
  }
  return { pool, loading, load, forget };
}

/** The flow of the assessment: what is kept, where the person is, and everything a button can do about it. */
export function useAssessment(source: QuestionSource, store: Store, onStep: () => void) {
  const kept = useSyncExternalStore(store.subscribe, store.get);
  const [wanted, setWanted] = useState<Step>(HOME);
  const { pool, loading, load, forget } = useQuestions(source);
  const { record, typing } = kept;
  const step = stillOpen(wanted, record);
  const moves = useRef(0);

  function go(next: Step): void {
    moves.current += 1;
    forget();
    setWanted(next);
    onStep();
  }

  /** Loads the questions for the screen the person is on. Null if that fails, or if they have gone elsewhere meanwhile. */
  async function loadHere(): Promise<Pool | null> {
    const before = moves.current;
    const loaded = await load();
    return moves.current === before ? loaded : null;
  }

  /** In the units this person chose. Nothing further on knows that there are others. */
  const units = record?.units;
  const questions = useMemo(() => units && pool?.questions.map((question) => questionIn(units, question)), [units, pool]);

  const misfit = pool !== null && record !== null && !fitsPool(record, pool);
  useEffect(() => {
    if (misfit) store.setAside();
  }, [misfit, store]);

  useLayoutEffect(() => {
    // A link can be opened in a tab that already shows the app. The page then stays, and only the address changes.
    const look = () => {
      const code = takeCodeFromAddress();
      if (code === null) return;
      moves.current += 1;
      forget();
      setWanted({ at: 'restore', code });
      onStep();
    };
    look();
    window.addEventListener('hashchange', look);
    return () => window.removeEventListener('hashchange', look);
  }, [onStep, forget]);

  /** Goes to the first open question of a record, or to the end if none is open. */
  function carryOn(from: AcuityRecord): void {
    const index = carryOnAt(from, store.get().typing);
    const key = dealKey(from);
    go(index < ROUND_SIZE ? { at: 'question', index, deal: key } : { at: 'after the last question', deal: key });
    void load();
  }

  return {
    kept,
    step,
    questions: misfit ? null : (questions ?? null),
    invented: pool?.invented === true,
    loading,
    load,
    loadHere,
    goHome: () => go(HOME),
    /** The person opens a page outside the assessment. */
    leave: () => {
      moves.current += 1;
    },
    start: () => go({ at: 'before the first question' }),
    openRestore: () => go({ at: 'restore', code: '' }),
    seeResult: () => {
      go(beforeTheResult());
      void load();
    },

    async begin(chosen: Units): Promise<void> {
      const loaded = await loadHere();
      // Someone who has gone elsewhere while the questions loaded has not begun.
      if (!loaded) return;
      store.begin(newRecord(chosen, deal(loaded.questions), today()));
      const now = store.get().record;
      if (now && now.baseline.finished === null) carryOn(now);
      else go(HOME);
    },

    carryOn: () => record && carryOn(record),

    type: (id: string, low: string, high: string) => record && store.type(dealKey(record), id, low, high),

    answer(question: Question, lower: number, upper: number): void {
      if (step.at !== 'question') return;
      const { index, deal: key } = step;
      if (!store.answer(key, { question: question.id, version: question.version, lower, upper })) return;
      go(index + 1 < ROUND_SIZE ? { at: 'question', index: index + 1, deal: key } : { at: 'after the last question', deal: key });
    },

    back(): void {
      if (step.at === 'question') go({ ...step, index: step.index - 1 });
      if (step.at === 'after the last question') go({ at: 'question', index: ROUND_SIZE - 1, deal: step.deal });
    },

    finish(): void {
      if (step.at !== 'after the last question') return;
      if (store.finish(step.deal, today())) {
        go(beforeTheResult());
        void load();
      }
    },

    /** Whether restoring this would take answers away that are in this browser now. */
    wouldReplace(restored: AcuityRecord): boolean {
      const { record: here, typing: typed } = store.refresh();
      if (!here || writeCode(here) === writeCode(restored)) return false;
      return here.baseline.answers.length > 0 || Object.keys(typed).length > 0;
    },

    /** Puts a record read from a code in the place of what is here. */
    restore(restored: AcuityRecord): void {
      // The same answers again change nothing, and leave what is half typed alone.
      const here = store.refresh().record;
      if (!here || writeCode(here) !== writeCode(restored)) store.replace(restored);
      go({ at: 'home', restored: true });
    },

    typing,
  };
}

export type Assessment = ReturnType<typeof useAssessment>;
