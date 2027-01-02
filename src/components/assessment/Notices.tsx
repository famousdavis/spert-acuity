// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { ReactNode } from 'react';

export type Tone = 'info' | 'caution' | 'success';

export function Notice({ tone, id, children }: { tone: Tone; id?: string; children: ReactNode }) {
  return (
    <div className={`sf-notice sf-notice--${tone}`} id={id}>
      <p>{children}</p>
    </div>
  );
}

/**
 * The frame's notices, between the menu and the screen, on every screen of the assessment. The region round them is
 * always there, so that a screen reader is told when one comes in the middle of a sitting.
 */
export function AssessmentNotices({ invented, refused }: { invented: boolean; refused: boolean }) {
  return (
    <div aria-live="polite">
      <div className="sf-col sf-notices" data-sf="notices">
        {refused && (
          <Notice tone="caution">
            This browser won't keep your answers. Finish in one sitting, and save your code at the end.
          </Notice>
        )}
        {invented && <Notice tone="info">These are test questions. Their true values are made up.</Notice>}
      </div>
    </div>
  );
}
