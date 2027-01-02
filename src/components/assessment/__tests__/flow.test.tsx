// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { writeCode } from '../../../assessment/code';
import type { Question } from '../../../assessment/questions';
import { fitsPool } from '../../../assessment/record';
import { RECORD_KEY, TYPING_KEY } from '../../../assessment/store';
import { inventedSource, pool, realSource, trueValuesIn } from '../../../assessment/__tests__/invented';
import { recordWith, seeded } from '../../../assessment/__tests__/records';
import {
  answer, begin, box, choose, counted, heading, main, open, paragraphs, press, settle, sit, stored, text, type,
} from './sitting';

const notices = () => [...document.querySelectorAll('[data-sf="notices"] p')].map(text);
const TEST_QUESTIONS = 'These are test questions. Their true values are made up.';
const REFUSED = "This browser won't keep your answers. Finish in one sitting, and save your code at the end.";

/** The page is closed, or reloaded, and opened again. */
async function reload(source = inventedSource) {
  cleanup();
  await open(source);
}

/** Another tab of this browser writes, and this one is told. */
function inAnotherTab(change: () => void) {
  act(() => {
    change();
    window.dispatchEvent(new StorageEvent('storage'));
  });
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a sitting', () => {
  it('deals when it begins, and not before', async () => {
    await open();
    await press('Start the Baseline');
    choose('metric');
    expect(localStorage).toHaveLength(0);
    await press('Begin');
    expect(heading()).toBe('Question 1 of 20');
    expect(fitsPool(stored(), pool)).toBe(true);
    expect(stored().baseline).toMatchObject({ finished: null, answers: [] });
  });

  it('loses nothing when the page is reloaded at every question, in the middle of typing, at the end and on the result', async () => {
    await open();
    await begin();
    const deal = stored();
    for (let n = 0; n < 20; n += 1) {
      await reload();
      await press('Continue the Baseline');
      expect(heading()).toBe(`Question ${n + 1} of 20`);
      type('Low', n + 1);
      await reload();
      await press('Continue the Baseline');
      expect([box('Low').value, box('High').value]).toEqual([String(n + 1), '']);
      type('High', n + 101);
      await reload();
      await press('Continue the Baseline');
      expect([box('Low').value, box('High').value]).toEqual([String(n + 1), String(n + 101)]);
      await press('Next');
    }
    await reload();
    await press('Continue the Baseline');
    expect(heading()).toBe('That was the last question');
    await press('See my result');
    const shown = text(main());
    await reload();
    await press('See your result');
    expect(text(main())).toBe(shown);
    expect({ ...stored(), baseline: { ...stored().baseline, finished: null, answers: [] } }).toEqual(deal);
    expect(stored().baseline.answers.map(({ question, lower, upper }) => [question, lower, upper])).toEqual(
      deal.baseline.questions.map((question, n) => [question, n + 1, n + 101]),
    );
  });

  it('can be taken whole in a browser that refuses to store, which says so on every screen', async () => {
    const refusal = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    await open();
    expect(notices()).toEqual([REFUSED, TEST_QUESTIONS]);
    await press('Start the Baseline');
    expect(text(main())).not.toContain('kept in this browser');
    choose('us');
    await press('Begin');
    for (let n = 1; n <= 20; n += 1) {
      expect(heading()).toBe(`Question ${n} of 20`);
      expect(notices()).toEqual([REFUSED, TEST_QUESTIONS]);
      await answer(n, n + 100);
    }
    await press('See my result');
    expect(notices()).toEqual([REFUSED, TEST_QUESTIONS]);
    const rows = [...main().querySelectorAll('ol > li')].map((li) => paragraphs(li)[1]);
    expect(rows).toHaveLength(20);
    rows.forEach((row, i) => expect(row).toMatch(new RegExp(`^Your range: ${i + 1} to ${i + 101}( |$)`)));
    expect(localStorage).toHaveLength(0);
    refusal.mockRestore();
  });

  it('can go back to any question, change it, and go on from there', async () => {
    await open();
    await begin();
    await answer(1, 2);
    await answer(3, 4);
    await press('Back');
    await press('Back');
    expect(heading()).toBe('Question 1 of 20');
    expect(within(main()).queryByRole('button', { name: 'Back' })).toBeNull();
    expect([box('Low').value, box('High').value]).toEqual(['1', '2']);
    await answer(5, 6);
    expect(heading()).toBe('Question 2 of 20');
    expect([box('Low').value, box('High').value]).toEqual(['3', '4']);
    expect(stored().baseline.answers.map(({ lower, upper }) => [lower, upper])).toEqual([[5, 6], [3, 4]]);
  });

  it('comes back first to a question that was being changed', async () => {
    await open();
    await begin();
    for (const n of [1, 2, 3]) await answer(n, 10);
    await press('Back');
    await press('Back');
    type('High', '12');
    await press('Back');
    await reload();
    expect(text(main())).toContain('Baseline: 3 of 20 answered.');
    await press('Continue the Baseline');
    expect(heading()).toBe('Question 2 of 20');
    expect(box('High').value).toBe('12');
    expect(stored().baseline.answers[1]).toMatchObject({ upper: 10 });
  });

  it('goes back from the end, and is final once the result is asked for', async () => {
    await open();
    await sit(({ trueValue }) => [trueValue, trueValue]);
    await press('Go back');
    expect(heading()).toBe('Question 20 of 20');
    await press('Next');
    expect(stored().baseline.finished).toBeNull();
    await press('See my result');
    expect(stored().baseline.finished).toMatch(/^\d{4}-\d\d-\d\d$/);
    expect(within(main()).queryByRole('button', { name: /back/i })).toBeNull();
  });
});

describe('the true values', () => {
  it('are asked for only after "See my result", by the 20 ids alone, and are kept nowhere', async () => {
    const source = counted();
    await open(source);
    // No number typed here is a true value, so a true value found in storage came from the app.
    await sit((_, i) => [0.000123 + i, 500000.000321 + i], source as never);
    source.trueValues.mockClear();
    await reload(source);
    await press('Continue the Baseline');
    await press('Go back');
    await press('Next');
    expect(source.trueValues).not.toHaveBeenCalled();
    await press('See my result');
    const ids = stored().baseline.questions;
    expect(source.trueValues.mock.calls).toEqual([[ids]]);

    const values = (await trueValuesIn('us', ids)).map(({ trueValue }) => trueValue);
    const numbers = (value: unknown): number[] =>
      typeof value === 'number' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(numbers) : [];
    const kept = Object.keys(localStorage).flatMap((key) => numbers(JSON.parse(localStorage.getItem(key)!)));
    expect(kept).toHaveLength(1 + 20 * 3);
    expect(kept.filter((number) => number > 2 && values.includes(number))).toEqual([]);
    expect(localStorage.getItem(RECORD_KEY)).not.toMatch(/score|hits|verdict|factor|true|span|scale/i);
    const code = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Save your code' }).value;
    expect(code.split('Z')[5]?.split('X').map((part) => part.split('V').length)).toEqual(Array(20).fill(3));
  });

  it('are asked for again on each visit to the result', async () => {
    const source = counted();
    await open(source);
    await sit(() => [1, 2]);
    await press('See my result');
    await reload(source);
    expect(source.trueValues).toHaveBeenCalledTimes(1);
    await press('See your result');
    expect(source.trueValues).toHaveBeenCalledTimes(2);
  });
});

describe('two tabs', () => {
  const other = () => stored();
  const write = (record: unknown) => localStorage.setItem(RECORD_KEY, JSON.stringify(record));

  it('show the count of both', async () => {
    await open();
    await begin();
    await answer(1, 2);
    fireEvent.click(screen.getByRole('link', { name: 'SPERT® Acuity' }));
    expect(text(main())).toContain('Baseline: 1 of 20 answered.');
    const record = other();
    record.baseline.answers.push({ question: record.baseline.questions[1]!, version: 1, lower: 3, upper: 4 });
    inAnotherTab(() => write(record));
    expect(text(main())).toContain('Baseline: 2 of 20 answered.');
  });

  it('leave a question when the other tab has finished, and its answer stays final', async () => {
    await open();
    await sit(() => [1, 2]);
    await press('Go back');
    type('High', '999');
    const record = other();
    record.baseline.finished = '2027-01-14';
    inAnotherTab(() => write(record));
    expect(heading()).toBe('Your assessment');
    expect(text(main())).toContain('Baseline: finished January 14, 2027.');
    expect(stored().baseline.answers[19]).toMatchObject({ lower: 1, upper: 2 });
  });

  it('leave a question when the other tab restores another record that is not finished either', async () => {
    await open();
    await begin();
    await answer(1, 2);
    inAnotherTab(() => write(recordWith(7, seeded(21))));
    expect(heading()).toBe('Your assessment');
    expect(text(main())).toContain('Baseline: 7 of 20 answered.');
  });

  it('do not call a result failed while the true values of another record are on their way', async () => {
    write(recordWith(20, seeded(22)));
    const waiting: (() => void)[] = [];
    await open({
      ...inventedSource,
      trueValues: (ids) => new Promise((ready) => waiting.push(() => ready(inventedSource.trueValues(ids)))),
    });
    await press('See your result');
    await act(async () => waiting.shift()!());
    expect(text(main())).toContain('of your 20 ranges held the true value.');
    inAnotherTab(() => write(recordWith(20, seeded(23))));
    expect(text(main())).not.toContain("couldn't be loaded");
    expect(text(within(main()).getByRole('status'))).toBe('Loading…');
    await act(async () => waiting.shift()!());
    expect(text(main())).toContain('of your 20 ranges held the true value.');
  });

  it('cannot change a final answer even before this tab has heard of it', async () => {
    await open();
    await sit(() => [1, 2]);
    await press('Go back');
    type('High', '999');
    const record = other();
    record.baseline.finished = '2027-01-14';
    write(record);
    await press('Next');
    expect(stored()).toEqual(record);
    expect(heading()).toBe('Your assessment');
  });

  it('deal nothing new when the other tab began, and finished, while this one read the instructions', async () => {
    await open();
    await press('Start the Baseline');
    choose('us');
    const record = recordWith(20, seeded(8));
    write(record);
    await press('Begin');
    expect(stored()).toEqual(record);
    expect(heading()).toBe('Your assessment');
  });

  it('go home when the data is cleared, and do not write it back', async () => {
    await open();
    await begin();
    await answer(1, 2);
    localStorage.clear();
    type('Low', '5');
    expect(heading()).toBe('Your assessment');
    expect(within(main()).getByRole('button', { name: 'Start the Baseline' })).toBeDefined();
    expect(localStorage).toHaveLength(0);
  });
});

describe('the boxes', () => {
  /** Opens the first question, with everything about it known but its words. */
  const openWith = async (asked: Partial<Question>) => {
    const look = { decimals: false, ...asked };
    await open({
      ...inventedSource,
      questions: async () => ({ ...pool, questions: pool.questions.map((question) => ({ ...question, ...look, us: { ...question.us, ...look } })) }),
    });
    await begin();
  };
  const problem = () => text(document.getElementById('ask-problem'));
  const marked = () => (['Low', 'High'] as const).filter((name) => box(name).getAttribute('aria-describedby') === 'ask-problem');

  it.each([
    ['', '5', 'Enter a low number and a high number.', ['Low']],
    ['', '', 'Enter a low number and a high number.', ['Low', 'High']],
    ['1,5', '9', 'Enter numbers only, such as 1,200 or 3.5.', ['Low']],
    ['5', '1e5', 'Enter numbers only, such as 1,200 or 3.5.', ['High']],
    ['9', '5', 'Your low number is higher than your high number.', ['Low', 'High']],
    ['0', '5', 'Your low number must be above zero.', ['Low']],
  ] as const)('%j and %j: say what is wrong when Next is pressed, at the box it is about', async (low, high, words, boxes) => {
    await openWith({ aboveZero: true });
    type('Low', low);
    type('High', high);
    expect(problem()).toBe('');
    await press('Next');
    expect(heading()).toBe('Question 1 of 20');
    expect(problem()).toBe(words);
    expect(document.getElementById('ask-problem')?.closest('[role="alert"]')).not.toBeNull();
    expect(marked()).toEqual(boxes);
    expect(stored().baseline.answers).toEqual([]);
  });

  it('drop the message once it is no longer true, and say no new one before Next', async () => {
    await openWith({ aboveZero: true });
    type('Low', '9');
    type('High', '5');
    await press('Next');
    type('High', '6');
    expect(problem()).toBe('Your low number is higher than your high number.');
    type('High', 'x');
    expect(problem()).toBe('');
    expect(marked()).toEqual([]);
  });

  it('are named with the unit, and the unit stands beside them', async () => {
    await openWith({ unitBeside: 'thousand acres' });
    expect(screen.getAllByRole('textbox').map((el) => el.getAttribute('aria-labelledby'))).toEqual(['low-name low-unit', 'high-name high-unit']);
    expect(screen.getByRole('textbox', { name: 'Low thousand acres' })).toBe(box('Low'));
    expect(screen.getByRole('textbox', { name: 'High thousand acres' })).toBe(box('High'));
  });

  it.each([
    ['above zero only', { aboveZero: true, belowZero: false }, 'decimal', '0', 1],
    ['zero and up', { aboveZero: false, belowZero: false }, 'decimal', '0', 2],
    ['below zero too', { aboveZero: false, belowZero: true }, 'text', '-3', 2],
  ] as const)('%s: get the keyboard that fits, because the number pad of an iPhone has no minus', async (_, look, mode, low, next) => {
    await openWith(look);
    expect([box('Low').inputMode, box('High').inputMode]).toEqual([mode, mode]);
    await answer(low, '5');
    expect(heading()).toBe(`Question ${next} of 20`);
  });

  it('take a minus typed where none is needed, as on a computer', async () => {
    await openWith({ aboveZero: false, belowZero: false });
    await answer('-3', '5');
    expect(stored().baseline.answers[0]).toMatchObject({ lower: -3, upper: 5 });
  });

  it.each([
    [{ unitAfter: 'miles', separators: true }, '1200', '4,500', 'Your range: 1,200 to 4,500 miles'],
    [{ unitAfter: '', separators: false }, '1,850', '1900', 'Your range: 1850 to 1900'],
    [{ unitAfter: 'percent', separators: true }, '.0004', '2', 'Your range: 0.0004 to 2 percent'],
    [{ unitAfter: 'miles', separators: true }, '1200', '', ''],
    [{ unitAfter: 'miles', separators: true }, '1,5', '20', ''],
  ])('%j, %j and %j: echo the numbers as understood', async (look, low, high, echo) => {
    await openWith(look);
    type('Low', low);
    type('High', high);
    expect(text(main().querySelector('.ask-echo [aria-hidden]'))).toBe(echo);
  });

  it('tell a screen reader the range once the typing stops', async () => {
    await openWith({ unitAfter: 'miles', separators: true });
    vi.useFakeTimers();
    const spoken = () => text(main().querySelector('.ask-echo [role="status"]'));
    type('Low', '1');
    for (const high of ['2', '20', '200']) {
      type('High', high);
      act(() => vi.advanceTimersByTime(900));
      expect(spoken()).toBe('');
    }
    act(() => vi.advanceTimersByTime(200));
    expect(spoken()).toBe('Your range: 1 to 200 miles');
  });

  it('go on with Return: from Low to High, and from High to the next question', async () => {
    await open();
    await begin();
    type('Low', '1');
    box('Low').focus();
    fireEvent.keyDown(box('Low'), { key: 'a' });
    expect(document.activeElement).toBe(box('Low'));
    expect(fireEvent.keyDown(box('Low'), { key: 'Enter' })).toBe(false);
    expect(document.activeElement).toBe(box('High'));
    type('High', '2');
    fireEvent.submit(box('High').form!);
    await settle();
    expect(heading()).toBe('Question 2 of 20');
  });

  it('may hold the same number twice', async () => {
    await open();
    await begin();
    await answer('1969', '1969');
    expect(stored().baseline.answers[0]).toMatchObject({ lower: 1969, upper: 1969 });
  });
});

describe('the focus', () => {
  it('goes to the heading of each new screen and each new question, and stays where it is after a mistake', async () => {
    await open();
    expect(document.activeElement).toBe(document.body);
    const onHeading = () => document.activeElement === screen.getByRole('heading', { level: 1 });
    await press('Start the Baseline');
    expect(onHeading()).toBe(true);
    choose('us');
    await press('Begin');
    expect(onHeading()).toBe(true);
    expect(document.activeElement?.getAttribute('aria-describedby')).toBe(main().querySelector('.ask-words')?.id);
    box('High').focus();
    await press('Next');
    expect(document.activeElement).toBe(box('High'));
    await answer(1, 2);
    expect(onHeading()).toBe(true);
    expect(heading()).toBe('Question 2 of 20');
    fireEvent.click(screen.getByRole('button', { name: 'About' }));
    expect(onHeading()).toBe(true);
  });
});

describe('the notices', () => {
  it('say on every screen of the assessment, and on no other, that the questions are invented', async () => {
    await open();
    expect(notices()).toEqual([TEST_QUESTIONS]);
    fireEvent.click(screen.getByRole('button', { name: 'About' }));
    expect(notices()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Assessment' }));
    await sit(() => {
      expect(notices()).toEqual([TEST_QUESTIONS]);
      return [1, 2];
    });
    await press('See my result');
    expect(notices()).toEqual([TEST_QUESTIONS]);
  });

  it('are announced when they come: a browser that begins to refuse in the middle of a sitting', async () => {
    await open(realSource);
    await begin();
    const region = document.querySelector('[data-sf="notices"]')!.closest('[aria-live="polite"]')!;
    expect(text(region)).toBe('');
    // The part that is not drawn while it is empty stands inside the region, or its first words would not be heard.
    expect(region.getAttribute('data-sf')).toBeNull();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    type('Low', '1');
    expect(text(region)).toBe(REFUSED);
    expect(region.isConnected).toBe(true);
  });

  it('are gone once the questions are real', async () => {
    await open(realSource);
    expect(notices()).toEqual([]);
  });
});

describe('when something fails', () => {
  const NO_QUESTIONS = "The questions couldn't be loaded. Check your connection, then try again.";
  const NO_VALUES =
    "Your result can't be shown yet, because the true values couldn't be loaded. Check your connection, then try again.";
  const fail = () => Promise.reject(new Error('offline'));
  /** What the screen's alerts say together. Some stand empty until there is something to say. */
  const alert = () => within(main()).getAllByRole('alert').map(text).join('');

  it('the questions, at the start: nothing is dealt until they load', async () => {
    const source = counted();
    source.questions.mockImplementationOnce(fail).mockImplementationOnce(fail);
    await open(source);
    await begin();
    expect(heading()).toBe('Before you start');
    expect(alert()).toBe(NO_QUESTIONS);
    expect(localStorage).toHaveLength(0);
    await press('Try again');
    expect(heading()).toBe('Question 1 of 20');
  });

  it('the questions, halfway: every answer stays', async () => {
    await open();
    await begin();
    await answer(1, 2);
    const before = localStorage.getItem(RECORD_KEY);
    const source = counted();
    source.questions.mockImplementationOnce(fail).mockImplementationOnce(fail);
    await reload(source);
    await press('Continue the Baseline');
    expect(heading()).toBe('Question 2 of 20');
    expect(alert()).toBe(NO_QUESTIONS);
    await press('Try again');
    expect(box('Low')).toBeDefined();
    expect(localStorage.getItem(RECORD_KEY)).toBe(before);
  });

  it('a failure is not shown again on the next screen', async () => {
    const source = counted();
    source.questions.mockImplementation(fail);
    await open(source);
    await begin();
    fireEvent.click(screen.getByRole('link', { name: 'SPERT® Acuity' }));
    await press('Start the Baseline');
    expect(alert()).toBe('');
    expect(within(main()).getByRole('button', { name: 'Begin' })).toBeDefined();
  });

  it('the true values: the answers are final and kept, and the result comes with the next try', async () => {
    const source = counted();
    await open(source);
    await sit(() => [1, 2]);
    source.trueValues.mockImplementationOnce(fail);
    await press('See my result');
    expect(heading()).toBe('Your Baseline result');
    expect(alert()).toBe(NO_VALUES);
    expect(stored().baseline.finished).not.toBeNull();
    await press('Try again');
    expect(text(main())).toContain('of your 20 ranges held the true value.');
  });

  it('a reply that cannot be scored counts as no reply', async () => {
    await open({ ...inventedSource, trueValues: async (ids) => (await inventedSource.trueValues(ids)).slice(1) });
    await sit(() => [1, 2]);
    await press('See my result');
    expect(alert()).toBe(NO_VALUES);
  });

  it('the questions, on the result', async () => {
    await open();
    await sit(() => [1, 2]);
    await press('See my result');
    const source = counted();
    source.questions.mockImplementationOnce(fail).mockImplementationOnce(fail);
    await reload(source);
    await press('See your result');
    expect(alert()).toBe(NO_QUESTIONS);
    await press('Try again');
    expect(text(main())).toContain('of your 20 ranges held the true value.');
  });

  /** Questions that come when they are told to. */
  function slow() {
    let arrive = () => {};
    const questions = vi.fn(() => new Promise<typeof pool>((ready) => (arrive = () => ready(pool))));
    return { ...inventedSource, questions, arrive: () => act(async () => arrive()) };
  }

  it.each([
    ['home', () => fireEvent.click(screen.getByRole('link', { name: 'SPERT® Acuity' })), 'Your assessment'],
    ['to About', () => fireEvent.click(screen.getByRole('button', { name: 'About' })), 'About SPERT® Acuity'],
    ['to the changelog', () => fireEvent.click(screen.getByRole('button', { name: /^Version/ })), 'Changelog'],
  ])('says that it is loading after Begin, and someone who goes %s meanwhile has not begun', async (_, leave, there) => {
    const source = slow();
    await open(source);
    await begin();
    expect(text(within(main()).getByRole('status'))).toBe('Loading…');
    leave();
    await source.arrive();
    expect(heading()).toBe(there);
    expect(localStorage).toHaveLength(0);
  });

  it('a failure that comes after the person has left is not told on the screen they are on', async () => {
    let fail_ = () => {};
    await open({ ...inventedSource, questions: () => new Promise<typeof pool>((_, no) => (fail_ = () => no(new Error('offline')))) });
    await begin();
    fireEvent.click(screen.getByRole('link', { name: 'SPERT® Acuity' }));
    await press('Start the Baseline');
    await act(async () => fail_());
    expect(alert()).toBe('');
    expect(within(main()).getByRole('button', { name: 'Begin' })).toBeDefined();
  });

  it('a code opened while the questions load is not pulled away by Begin', async () => {
    const source = slow();
    await open(source);
    await begin();
    window.history.replaceState(null, '', `/#code=${writeCode(recordWith(20, seeded(31)))}`);
    fireEvent(window, new HashChangeEvent('hashchange'));
    await source.arrive();
    expect(heading()).toBe('Restore your answers');
    expect(localStorage).toHaveLength(0);
  });

  it('the questions, when the app opens: the home screen says nothing, and asks again when they are needed', async () => {
    const source = counted();
    source.questions.mockImplementationOnce(fail);
    await open(source);
    expect(text(main())).not.toContain("couldn't be loaded");
    expect(notices()).toEqual([]);
    await begin();
    expect(heading()).toBe('Question 1 of 20');
    expect(source.questions).toHaveBeenCalledTimes(2);
    expect(notices()).toEqual([TEST_QUESTIONS]);
  });

  it('asks for the questions once, however often Begin is pressed', async () => {
    const source = slow();
    await open(source);
    await begin();
    await press('Begin');
    await source.arrive();
    expect(heading()).toBe('Question 1 of 20');
    await answer(1, 2);
    expect(source.questions).toHaveBeenCalledTimes(1);
  });

  it('shows "Loading…" under the heading while a question is on its way', async () => {
    await open();
    await begin();
    await reload({ ...inventedSource, questions: () => new Promise(() => {}) });
    await press('Continue the Baseline');
    expect(heading()).toBe('Question 1 of 20');
    expect(text(within(main()).getByRole('status'))).toBe('Loading…');
  });

  it.each(['{"format":3}', 'nonsense'])('a stored record that reads %s is reported, and is copied before a new one is written', async (kept) => {
    localStorage.setItem(RECORD_KEY, kept);
    await open();
    expect(paragraphs()[0]).toBe(
      "The answers kept in this browser can't be read. If you saved your code, you can restore them with it.",
    );
    await begin();
    expect(localStorage.getItem('spertacuity-record-unreadable')).toBe(kept);
    expect(heading()).toBe('Question 1 of 20');
  });

  it('a stored record that cannot be read is not reported over a sitting that goes on in memory', async () => {
    localStorage.setItem(RECORD_KEY, '{"format":3}');
    const real = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === 'spertacuity-record-unreadable') throw new DOMException('full', 'QuotaExceededError');
      real.call(this, key, value);
    });
    await open();
    await begin();
    await answer(1, 2);
    expect(notices()).toContain(REFUSED);
    fireEvent.click(screen.getByRole('link', { name: 'SPERT® Acuity' }));
    expect(text(main())).toContain('Baseline: 1 of 20 answered.');
    expect(text(main())).not.toContain("can't be read");
    expect(localStorage.getItem(RECORD_KEY)).toBe('{"format":3}');
  });

  it('a stored record of other questions is reported too, once the questions are known', async () => {
    await open();
    await begin();
    const other = JSON.stringify(stored()).replaceAll(/"t(\d\d)([ab])"/g, '"r$1$2"').replaceAll(/a"/g, '1"').replaceAll(/b"/g, '2"');
    localStorage.setItem(RECORD_KEY, other);
    localStorage.removeItem(TYPING_KEY);
    await reload();
    expect(heading()).toBe('Your assessment');
    expect(paragraphs()[0]).toContain("can't be read");
  });

  it('one screen: the frame stays, and the button leads home', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = { ...pool, questions: pool.questions.map((question) => ({ ...question, words: {} as string })) };
    await open({ ...inventedSource, questions: async () => broken });
    await begin();
    expect(heading()).toBe('This page could not be displayed');
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'SPERT® Acuity' })).toBeDefined();
    await press('Back to Assessment');
    expect(heading()).toBe('Your assessment');
  });
});
