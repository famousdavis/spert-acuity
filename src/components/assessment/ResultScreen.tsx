// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useEffect, useState } from 'react';

import { device, showRange, showValue } from '../../assessment/numbers';
import { outcomeOf, type Finding, type Outcome, type Place, type Row } from '../../assessment/outcome';
import { trueValueIn, type QuestionSource, type ServedValue } from '../../assessment/questions';
import type { AcuityRecord } from '../../assessment/record';
import HeadingRow from '../shell/HeadingRow';
import CodeBox from './CodeBox';
import { QUESTIONS_FAILED, TRUE_VALUES_FAILED } from './failures';
import type { Assessment } from './useAssessment';
import Waiting from './Waiting';

const PLACE: Record<Place, string> = { in: 'In your range', above: 'Above your range', below: 'Below your range' };

function timesAsWide(times: number | null): string {
  const size = times === null ? 'more than 10 times' : `about ${device.showTenths(times)} times`;
  return `For 16 of them to hold the true value, every range would have had to be ${size} as wide.`;
}

function Verdict({ finding, hits }: { finding: Finding; hits: number }) {
  switch (finding.says) {
    case 'no score':
      return (
        <p>
          <strong>No acuity score this time.</strong> At least half of your ranges were so wide that they could hardly
          have missed, so they don't show how well you judge uncertainty.
        </p>
      );
    case 'too narrow':
      return (
        <>
          <p>
            <strong>Your ranges were too narrow.</strong> You were more certain than you should have been. Most people
            start here, and it is what Awareness works on.
          </p>
          <p>{timesAsWide(finding.timesAsWide)}</p>
        </>
      );
    case 'not settled':
      return (
        <p>
          <strong>Twenty questions can't settle this one.</strong> Someone who judges uncertainty well could get {hits} by
          chance, and so could someone whose ranges are a little too narrow or too wide.
        </p>
      );
    case 'just right':
      return (
        <p>
          <strong>Just what 80% sure should give.</strong> One assessment can't rule out luck, so Mastery will be worth
          taking.
        </p>
      );
    case 'too wide':
      return (
        <>
          <p>
            <strong>Your ranges were probably too wide.</strong> You know more than your ranges say. Being 80% sure means
            missing about 4 in 20.
          </p>
          {finding.enoughPercent !== null && (
            <p>At about {finding.enoughPercent}% of their width, 16 of them would still have held the true value.</p>
          )}
        </>
      );
  }
}

function RowItem({ row }: { row: Row }) {
  return (
    <li>
      <p className="row-words">{row.question.words}</p>
      <p>Your range: {showRange(row, row.question)}</p>
      <p>True value: {showValue(row.trueValue, row.question)}</p>
      <p className="row-place">{PLACE[row.place]}</p>
    </li>
  );
}

function Shown({ outcome: { result, finding, rows }, record }: { outcome: Outcome; record: AcuityRecord }) {
  return (
    <div className="prose">
      <div data-acuity="verdict">
        <p>{result.hits} of your 20 ranges held the true value. At 80% sure, about 16 should.</p>
        {result.score !== null && (
          <>
            <p className="score">Acuity score: {result.score} out of 100</p>
            <p className="small">
              100 means that exactly 16 of 20 held the true value. Each one more or fewer takes off 10 points, down to 0.
            </p>
          </>
        )}
        <Verdict finding={finding} hits={result.hits} />
      </div>
      <CodeBox record={record} />
      <h2>Your 20 ranges</h2>
      <ol className="rows">
        {rows.map((row) => (
          <RowItem key={row.question.id} row={row} />
        ))}
      </ol>
    </div>
  );
}

/** `ids` says which questions this is about. What came for another record is not an answer for this one. */
type Values = { ids: string; state: 'loading' | 'failed' } | { ids: string; state: 'ready'; values: ServedValue[] };

/** Asks for the true values of the answered questions, and for nothing else. They are never kept. */
function useTrueValues(source: QuestionSource, record: AcuityRecord) {
  const [asked, setAsked] = useState(0);
  const ids = record.baseline.questions.join(' ');
  const [values, setValues] = useState<Values>({ ids, state: 'loading' });
  useEffect(() => {
    let current = true;
    source.trueValues(ids.split(' ')).then(
      (loaded) => current && setValues({ ids, state: 'ready', values: loaded }),
      () => current && setValues({ ids, state: 'failed' }),
    );
    return () => {
      current = false;
    };
  }, [source, ids, asked]);
  const retry = () => {
    setValues({ ids, state: 'loading' });
    setAsked(asked + 1);
  };
  const current: Values = values.ids === ids ? values : { ids, state: 'loading' };
  return { values: current, retry };
}

/** Null if the true values that came for these questions cannot be scored. The person is then told that they did not load. */
function tryOutcome(...args: Parameters<typeof outcomeOf>): Outcome | null {
  try {
    return outcomeOf(...args);
  } catch {
    return null;
  }
}

interface ResultScreenProps {
  assessment: Assessment;
  source: QuestionSource;
  record: AcuityRecord;
}

export default function ResultScreen({ assessment, source, record }: ResultScreenProps) {
  const { questions, loading, load } = assessment;
  const { values, retry } = useTrueValues(source, record);
  const came = values.state === 'ready' ? values.values.map((value) => trueValueIn(record.units, value)) : null;
  const outcome = questions && came && tryOutcome(record.baseline, questions, came);
  const waiting = values.state === 'loading' ? 'loading' : 'failed';
  return (
    <>
      <HeadingRow>Your Baseline result</HeadingRow>
      {outcome && <Shown outcome={outcome} record={record} />}
      {!outcome && !questions && <Waiting loading={loading ?? 'loading'} failed={QUESTIONS_FAILED} onRetry={() => void load()} />}
      {!outcome && questions && <Waiting loading={waiting} failed={TRUE_VALUES_FAILED} onRetry={retry} />}
    </>
  );
}
