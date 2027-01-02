// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { ROUND_SIZE } from '../../assessment/questions';
import type { AcuityRecord } from '../../assessment/record';
import { formatDateLong } from '../../lib/formatChangelogDate';
import { Notice } from '../assessment/Notices';
import type { Assessment } from '../assessment/useAssessment';
import HeadingRow from './HeadingRow';
import { R } from './marks';

/** What is done, and the one button for what is next. */
function Progress({ record, assessment }: { record: AcuityRecord | null; assessment: Assessment }) {
  if (!record) {
    return (
      <button type="button" className="btn btn-main" onClick={assessment.start}>
        Start the Baseline
      </button>
    );
  }
  const { finished, answers } = record.baseline;
  if (finished === null) {
    return (
      <>
        <p className="home-status">
          Baseline: {answers.length} of {ROUND_SIZE} answered.
        </p>
        <button type="button" className="btn btn-main" onClick={assessment.carryOn}>
          Continue the Baseline
        </button>
      </>
    );
  }
  return (
    <>
      <p className="home-status">Baseline: finished {formatDateLong(finished)}.</p>
      <button type="button" className="btn btn-main" onClick={assessment.seeResult}>
        See your result
      </button>
      <p className="home-status">Awareness is not ready yet. Mastery is not ready yet.</p>
    </>
  );
}

/** The home screen: the frame's Welcome panel, with what this person has done so far. */
export default function HomePage({ assessment, restored }: { assessment: Assessment; restored: boolean }) {
  const { kept, openRestore } = assessment;
  // With a record in memory there is nothing to restore: the unreadable one only waits for room to be copied aside.
  const news = restored || (kept.unreadable && !kept.record);
  return (
    <>
      <HeadingRow describedBy={news ? 'home-news' : undefined}>Your assessment</HeadingRow>
      {news && (
        <div className="news">
          <Notice tone={restored ? 'success' : 'caution'} id="home-news">
            {restored
              ? 'Your answers are back.'
              : "The answers kept in this browser can't be read. If you saved your code, you can restore them with it."}
          </Notice>
        </div>
      )}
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
        <div className="sf-empty-actions home-progress">
          <Progress record={kept.record} assessment={assessment} />
        </div>
        <p className="home-restore">
          Have a code?{' '}
          <button type="button" className="quiet-link" onClick={openRestore}>
            Restore your answers
          </button>
        </p>
      </div>
    </>
  );
}
