// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useRef, useState } from 'react';

import { linkTo, writeCode } from '../../assessment/code';
import type { AcuityRecord } from '../../assessment/record';

const FILE_NAME = 'spert-acuity-code.txt';

function saveAsFile(code: string): void {
  const address = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = address;
  link.download = FILE_NAME;
  link.click();
  // Not at once: the browser may not have read it yet.
  setTimeout(() => URL.revokeObjectURL(address), 60_000);
}

/** The person's code, to read, select, copy or save. */
export default function CodeBox({ record }: { record: AcuityRecord }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [said, setSaid] = useState<{ text: string; times: number }>({ text: '', times: 0 });
  const code = writeCode(record);

  const say = (text: string) => setSaid(({ times }) => ({ text, times: times + 1 }));

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      say('Copied');
    } catch {
      say("Your browser didn't allow copying. Select the code in the box and copy it yourself.");
      box.current?.select();
    }
  }

  return (
    <section className="code" aria-labelledby="code-heading">
      <h2 id="code-heading">Save your code</h2>
      <p>
        Your code holds your answers. Save it now, even if you plan to come back on this device: some browsers delete a
        site's data after about a week without a visit. With the code, you can carry on here or in any other browser.
      </p>
      <p>Your name is not in it. Anyone you give it to can see your answers.</p>
      <textarea
        ref={box}
        readOnly
        rows={4}
        value={code}
        aria-labelledby="code-heading"
        spellCheck={false}
        onFocus={(e) => e.target.select()}
      />
      <div className="actions">
        <button type="button" className="btn btn-main" onClick={() => void copy(code)}>
          Copy the code
        </button>
        <button type="button" className="btn" onClick={() => saveAsFile(code)}>
          Save as a file
        </button>
        <button type="button" className="btn" onClick={() => void copy(linkTo(code, window.location))}>
          Copy as a link
        </button>
      </div>
      <div role="status" className="said">
        {said.text && <p key={said.times}>{said.text}</p>}
      </div>
    </section>
  );
}
