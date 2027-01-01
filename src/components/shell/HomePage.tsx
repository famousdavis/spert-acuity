// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import HeadingRow from './HeadingRow';
import { R } from './marks';

/** The home screen: the frame's Welcome panel, until there is an assessment to show. */
export default function HomePage() {
  return (
    <>
      <HeadingRow>Your assessment</HeadingRow>
      <div className="sf-empty" data-sf="empty">
        <h2 className="sf-empty-title">
          Welcome to SPERT
          <R /> Acuity
        </h2>
        <p className="sf-empty-text">
          Most of us are more certain than we should be. Find out how well you judge what you don't know for sure, then
          work on judging it better.
        </p>
        <ol className="sf-empty-body home-steps">
          <li>
            <strong>Baseline.</strong> Answer 20 questions with a range you are 80% sure holds the true value. Then see
            how many did.
          </li>
          <li>
            <strong>Awareness.</strong> Look again at your own ranges, and see what would have made them right more
            often.
          </li>
          <li>
            <strong>Mastery.</strong> A week or more later, answer 20 new questions and see what changed.
          </li>
        </ol>
        <div className="sf-empty-actions">
          <p className="home-status">The Baseline is not ready yet.</p>
        </div>
      </div>
    </>
  );
}
