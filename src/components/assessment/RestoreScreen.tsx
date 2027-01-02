// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';

import { readCode } from '../../assessment/code';
import { fitsPool, type AcuityRecord } from '../../assessment/record';
import HeadingRow from '../shell/HeadingRow';
import { QUESTIONS_FAILED } from './failures';
import type { Assessment } from './useAssessment';
import Waiting from './Waiting';

/** A saved code is about 500 bytes. Anything much larger is some other file, and is not read. */
const MOST_BYTES = 20_000;

export default function RestoreScreen({ assessment, code }: { assessment: Assessment; code: string }) {
  const { loadHere, loading, wouldReplace, restore, goHome } = assessment;
  const picker = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(code);
  const [unreadable, setUnreadable] = useState(0);
  const [found, setFound] = useState<AcuityRecord | null>(null);

  // The form is gone, and the focus with it. It goes on from the heading, as on a new screen.
  useLayoutEffect(() => {
    if (found) document.querySelector<HTMLElement>('main h1')?.focus();
  }, [found]);

  async function read() {
    const record = readCode(text);
    if (!record) return setUnreadable(unreadable + 1);
    setUnreadable(0);
    const pool = await loadHere();
    // The questions did not load, and the code may be good; or the person has gone elsewhere.
    if (!pool) return;
    if (!fitsPool(record, pool)) return setUnreadable(unreadable + 1);
    if (wouldReplace(record)) setFound(record);
    else restore(record);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void read();
  }

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MOST_BYTES) return setUnreadable(unreadable + 1);
    setText(await file.text());
    setUnreadable(0);
  }

  return (
    <>
      <HeadingRow>Restore your answers</HeadingRow>
      {found ? (
        <div className="prose">
          <p role="alert">
            This browser already holds answers. Restoring replaces them, and they can't be brought back without their own
            code.
          </p>
          <div className="actions">
            <button type="button" className="btn btn-main" onClick={goHome}>
              Keep what is here
            </button>
            <button type="button" className="btn" onClick={() => restore(found)}>
              Replace them
            </button>
          </div>
        </div>
      ) : (
        <form className="prose code" onSubmit={submit} noValidate>
          <label htmlFor="paste">Paste your code</label>
          <textarea
            id="paste"
            rows={4}
            value={text}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={unreadable > 0 || undefined}
            aria-describedby={unreadable > 0 ? 'paste-problem' : undefined}
            onChange={(e) => {
              setText(e.target.value);
              setUnreadable(0);
            }}
          />
          <div role="alert">
            {unreadable > 0 && (
              <p id="paste-problem" className="ask-problem" key={unreadable}>
                This code can't be read. Check that you copied all of it.
              </p>
            )}
          </div>
          <Waiting loading={loading} failed={QUESTIONS_FAILED} onRetry={() => void read()} />
          <div className="actions">
            <button type="submit" className="btn btn-main">
              Restore
            </button>
            <button type="button" className="btn" onClick={() => picker.current?.click()}>
              Choose a file
            </button>
            <input ref={picker} type="file" accept=".txt,text/plain" hidden onChange={(e) => void pick(e)} />
          </div>
        </form>
      )}
    </>
  );
}
