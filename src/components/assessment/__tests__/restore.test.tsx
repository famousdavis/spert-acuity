// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { writeCode } from '../../../assessment/code';
import { inventedSource } from '../../../assessment/inventedPool';
import { RECORD_KEY, TYPING_KEY } from '../../../assessment/store';
import { recordWith, seeded } from '../../../assessment/__tests__/records';
import { answer, begin, heading, main, open, press, settle, sit, stored, text, type } from './sitting';

const random = seeded(5);
const mine = recordWith(20, random);
const theirs = recordWith(20, random);
const UNREADABLE = "This code can't be read. Check that you copied all of it.";
const HOLDS =
  "This browser already holds answers. Restoring replaces them, and they can't be brought back without their own code.";

const keep = (record: unknown) => localStorage.setItem(RECORD_KEY, JSON.stringify(record));
function paste(code: string) {
  const box = screen.getByRole('textbox', { name: 'Paste your code' });
  box.focus();
  fireEvent.change(box, { target: { value: code } });
}
const pasted = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Paste your code' }).value;
const alert = () => text(within(main()).queryByRole('alert'));
async function restore(code: string) {
  await press('Restore your answers');
  paste(code);
  await press('Restore');
}

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('saving the code', () => {
  const copied = vi.fn<(text: string) => Promise<void>>();
  const code = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Save your code' });
  const said = () => text(main().querySelector('.code [role="status"]'));
  beforeEach(async () => {
    copied.mockReset().mockResolvedValue();
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText: copied } }));
    keep(mine);
    await open();
    await press('See your result');
  });

  it('copies the code that stands in the box, which holds the record', async () => {
    expect(code().value).toBe(writeCode(mine));
    expect(code().readOnly).toBe(true);
    expect(said()).toBe('');
    await press('Copy the code');
    expect(copied.mock.calls).toEqual([[writeCode(mine)]]);
    expect(said()).toBe('Copied');
  });

  it('copies a link that carries the code after "#"', async () => {
    await press('Copy as a link');
    expect(copied.mock.calls).toEqual([[`${window.location.origin}/#code=${writeCode(mine)}`]]);
    expect(said()).toBe('Copied');
  });

  it('selects the code and says so when the browser refuses to copy', async () => {
    copied.mockRejectedValue(new DOMException('no', 'NotAllowedError'));
    await press('Copy the code');
    expect(said()).toBe("Your browser didn't allow copying. Select the code in the box and copy it yourself.");
    expect([code().selectionStart, code().selectionEnd]).toEqual([0, writeCode(mine).length]);
  });

  it('saves a file that holds the code and nothing else', async () => {
    let saved: Blob | undefined;
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (blob: Blob) => ((saved = blob), 'blob:x'), revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect([this.download, this.href]).toEqual(['spert-acuity-code.txt', 'blob:x']);
    });
    await press('Save as a file');
    expect(click).toHaveBeenCalledTimes(1);
    expect(await saved?.text()).toBe(writeCode(mine));
  });
});

describe('restoring into an empty browser', () => {
  it('brings back the whole record and the same result, word for word', async () => {
    await open();
    const near = (value: number, by: number) => Number((value + by).toFixed(6));
    await sit(({ trueValue }, i) => (i % 3 ? [trueValue, near(trueValue, 5)] : [near(trueValue, 1), near(trueValue, 2)]));
    await press('See my result');
    const [record, result] = [stored(), text(main())];
    cleanup();
    localStorage.clear();

    await open();
    await restore(writeCode(record));
    expect(heading()).toBe('Your assessment');
    expect(text(document.getElementById('home-news'))).toBe('Your answers are back.');
    expect(stored()).toEqual(record);
    await press('See your result');
    expect(text(main())).toBe(result);
  });

  it('works from a link, which is taken out of the address and waits for Restore', async () => {
    window.history.replaceState(null, '', `/#code=${writeCode(mine)}`);
    await open();
    expect(window.location.href).not.toContain('code');
    expect(heading()).toBe('Restore your answers');
    expect(pasted()).toBe(writeCode(mine));
    expect(localStorage).toHaveLength(0);
    await press('Restore');
    expect(stored()).toEqual(mine);
  });

  it('works from a link opened in a tab that already shows the app, on any screen', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'About' }));
    window.history.replaceState(null, '', `/#code=${writeCode(mine)}`);
    fireEvent(window, new HashChangeEvent('hashchange'));
    await settle();
    expect(heading()).toBe('Restore your answers');
    expect(window.location.hash).toBe('');
    await press('Restore');
    expect(stored()).toEqual(mine);
  });

  it('works from a saved file', async () => {
    await open();
    await press('Restore your answers');
    const picker = main().querySelector<HTMLInputElement>('input[type="file"]')!;
    const click = vi.spyOn(picker, 'click');
    await press('Choose a file');
    expect(click).toHaveBeenCalledTimes(1);
    const file = (content: string) => Object.assign(new File([content], 'code.txt'), { text: async () => content });
    const pick = (files: File[]) => fireEvent.change(picker, { target: { files } });
    pick([]);
    pick([file('x'.repeat(20_001))]);
    await settle();
    expect(alert()).toBe(UNREADABLE);
    expect(pasted()).toBe('');
    pick([file(`${writeCode(mine)}\n`)]);
    await settle();
    expect(alert()).toBe('');
    await press('Restore');
    expect(stored()).toEqual(mine);
  });

  it('works for a Baseline that is only begun, with no question asked', async () => {
    await open();
    await begin();
    await goHome();
    await restore(writeCode(mine));
    expect(stored()).toEqual(mine);
  });
});

/** The brand link leads home from any screen. */
async function goHome() {
  fireEvent.click(screen.getByRole('link', { name: 'SPERT® Acuity' }));
  await settle();
}

describe('restoring where there are answers already', () => {
  beforeEach(async () => {
    keep(mine);
    await open();
    await restore(writeCode(theirs));
  });

  it('asks first, and has changed nothing yet', () => {
    expect(alert()).toBe(HOLDS);
    expect(stored()).toEqual(mine);
  });

  it('puts the focus on the heading, where the form was', () => {
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });

  it('"Keep what is here" changes nothing', async () => {
    await press('Keep what is here');
    expect(heading()).toBe('Your assessment');
    expect(document.getElementById('home-news')).toBeNull();
    expect(stored()).toEqual(mine);
  });

  it('"Replace them" replaces them', async () => {
    await press('Replace them');
    expect(text(document.getElementById('home-news'))).toBe('Your answers are back.');
    expect(stored()).toEqual(theirs);
  });
});

describe('restoring', () => {
  it('asks too when a number has only been typed', async () => {
    await open();
    await begin();
    type('Low', '5');
    await goHome();
    await restore(writeCode(mine));
    expect(alert()).toBe(HOLDS);
  });

  it('the same answers again changes nothing and asks nothing', async () => {
    await open();
    await begin();
    await answer(1, 2);
    type('Low', '5');
    const typing = localStorage.getItem(TYPING_KEY);
    await goHome();
    await restore(writeCode(stored()));
    expect(text(document.getElementById('home-news'))).toBe('Your answers are back.');
    expect(localStorage.getItem(TYPING_KEY)).toBe(typing);
  });

  const body = writeCode(theirs);
  const foreign = { ...theirs, pool: 'other1' };
  const unknown = { ...theirs, mastery: { ...theirs.mastery, questions: ['t99a', ...theirs.mastery.questions.slice(1)] } };
  it.each([
    ['nothing', ''],
    ['a code cut short', body.slice(0, -1)],
    ['a code with a letter changed', body.replace('V', 'X')],
    ['a code from a newer version', body.replace('ACU1', 'ACU2')],
    ['a code for other questions', writeCode(foreign)],
    ['a code with an unknown question', writeCode(unknown)],
    ['markup', '<img src=x onerror=alert(1)>'],
    ['far too much', 'ACU1'.repeat(20_000)],
  ])('%s says that it cannot be read, and changes nothing', async (_, code) => {
    keep(mine);
    await open();
    await restore(code);
    expect(heading()).toBe('Restore your answers');
    expect(alert()).toBe(UNREADABLE);
    expect(screen.getByRole('textbox').getAttribute('aria-describedby')).toBe('paste-problem');
    expect(stored()).toEqual(mine);
    paste('x');
    expect(alert()).toBe('');
  });

  it('says that it is loading, and does not bring back someone who has left', async () => {
    let arrive = () => {};
    const questions = () => new Promise<Awaited<ReturnType<typeof inventedSource.questions>>>((ready) => {
      arrive = () => ready(inventedSource.questions());
    });
    await open({ ...inventedSource, questions });
    await restore(writeCode(mine));
    expect(text(within(main()).getByRole('status'))).toBe('Loading…');
    fireEvent.click(screen.getByRole('button', { name: 'About' }));
    arrive();
    await settle();
    expect(heading()).toBe('About SPERT® Acuity');
    expect(localStorage).toHaveLength(0);
  });

  it('does not blame a good code when the questions do not load', async () => {
    let online = false;
    const questions = () => (online ? inventedSource.questions() : Promise.reject(new Error('offline')));
    await open({ ...inventedSource, questions });
    await restore(writeCode(mine));
    expect(text(main())).toContain("The questions couldn't be loaded. Check your connection, then try again.");
    expect(text(main())).not.toContain(UNREADABLE);
    expect(pasted()).toBe(writeCode(mine));
    online = true;
    await press('Try again');
    expect(stored()).toEqual(mine);
  });
});
