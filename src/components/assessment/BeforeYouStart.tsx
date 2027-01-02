// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useState } from 'react';

import type { Units } from '../../assessment/questions';
import HeadingRow from '../shell/HeadingRow';
import { QUESTIONS_FAILED } from './failures';
import UnitsChoice from './UnitsChoice';
import type { Assessment } from './useAssessment';
import Waiting from './Waiting';

export default function BeforeYouStart({ assessment }: { assessment: Assessment }) {
  const { kept, loading, begin } = assessment;
  const [chosen, setChosen] = useState<Units | null>(null);
  const [missed, setMissed] = useState(0);
  const start = () => (chosen ? void begin(chosen) : setMissed(missed + 1));
  return (
    <>
      <HeadingRow>Before you start</HeadingRow>
      <div className="prose">
        <p>
          You will see 20 questions. For each one, give a low number and a high number that you are 80% sure the true
          value lies between.
        </p>
        <p>
          You are not expected to know the answers. Where you know little, give a wide range. Where you know more, give a
          narrower one.
        </p>
        <p>
          Aim to be right about 16 times in 20, not every time. A range that could never be wrong says nothing.
        </p>
        <p>
          Please don't look anything up. This is about how well you judge what you don't know, so a looked-up answer
          spoils your own result.
        </p>
        {/* Not true in a browser that refuses to store. The notice above then says what to do. */}
        {!kept.refused && <p>You can stop at any time and come back. Your answers are kept in this browser.</p>}
        <UnitsChoice chosen={chosen} missed={missed} locked={loading === 'loading'} onChoose={setChosen} />
        {loading !== 'failed' && (
          <div className="actions">
            <button type="button" className="btn btn-main" onClick={start}>
              Begin
            </button>
          </div>
        )}
        <Waiting loading={loading} failed={QUESTIONS_FAILED} onRetry={start} />
      </div>
    </>
  );
}
