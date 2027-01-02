// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import HeadingRow from '../shell/HeadingRow';
import type { Assessment } from './useAssessment';

export default function LastQuestion({ assessment }: { assessment: Assessment }) {
  return (
    <>
      <HeadingRow>That was the last question</HeadingRow>
      <div className="prose">
        <p>You can still go back and change a range. Once you see your result, your answers are final.</p>
        <div className="actions">
          <button type="button" className="btn" onClick={assessment.back}>
            Go back
          </button>
          <button type="button" className="btn btn-main" onClick={assessment.finish}>
            See my result
          </button>
        </div>
      </div>
    </>
  );
}
