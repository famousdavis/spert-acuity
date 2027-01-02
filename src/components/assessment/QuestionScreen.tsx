// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';

import { checkBoxes, device, showRange, type Problem } from '../../assessment/numbers';
import { ROUND_SIZE, type Question } from '../../assessment/questions';
import HeadingRow from '../shell/HeadingRow';
import { QUESTIONS_FAILED } from './failures';
import type { Assessment } from './useAssessment';
import Waiting from './Waiting';

const PROBLEM: Record<Problem, string> = {
  empty: 'Enter a low number and a high number.',
  'not a number': `Enter numbers only, such as ${device.show(1200, true)} or ${device.show(3.5, true)}.`,
  'wrong order': 'Your low number is higher than your high number.',
  'not above zero': 'Your low number must be above zero.',
};

/** How long a person stops typing before a screen reader is told the range. */
const PAUSE_MS = 1000;

/** The range as the app understood it, so that a dropped zero is seen. Nothing until both boxes hold a number. */
function echoOf(low: string, high: string, question: Question): string {
  const lower = device.read(low, question.decimals);
  const upper = device.read(high, question.decimals);
  return lower === null || upper === null ? '' : `Your range: ${showRange({ lower, upper }, question)}`;
}

function Echo({ text }: { text: string }) {
  const [spoken, setSpoken] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSpoken(text), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return (
    <div className="ask-echo">
      <p aria-hidden="true">{text}</p>
      <p role="status" className="sf-sr">
        {spoken}
      </p>
    </div>
  );
}

interface BoxProps {
  name: 'Low' | 'High';
  question: Question;
  value: string;
  wrong: boolean;
  onChange: (text: string) => void;
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
}

function Box({ name, question, value, wrong, onChange, onKeyDown }: BoxProps) {
  const id = name.toLowerCase();
  return (
    <div className="ask-box">
      <label htmlFor={id} id={`${id}-name`}>
        {name}
      </label>
      <input
        id={id}
        type="text"
        // An iPhone's number pad has no minus, so a question that can go below zero gets the full keyboard.
        inputMode={question.belowZero ? 'text' : 'decimal'}
        enterKeyHint="next"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={value}
        aria-labelledby={`${id}-name ${id}-unit`}
        aria-invalid={wrong || undefined}
        aria-describedby={wrong ? 'ask-problem' : undefined}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <span id={`${id}-unit`}>{question.unitBeside}</span>
    </div>
  );
}

function Ask({ assessment, question, first }: { assessment: Assessment; question: Question; first: boolean }) {
  const { kept, typing, type, answer, back } = assessment;
  const highBox = useRef<HTMLDivElement>(null);
  // The problem found when Next was last pressed. Counting the presses makes the same message heard again.
  const [pressed, setPressed] = useState<{ problem: Problem; times: number } | null>(null);

  const given = kept.record?.baseline.answers.find((one) => one.question === question.id);
  const shown = (value: number | undefined) => (value === undefined ? '' : device.show(value, question.separators));
  const [low, high] = typing[question.id] ?? [shown(given?.lower), shown(given?.upper)];
  const checked = checkBoxes(low, high, question);
  // The message goes as soon as it is no longer true. A new problem waits for Next.
  const problem = pressed && checked.problem === pressed.problem ? checked : null;

  function next(e: FormEvent) {
    e.preventDefault();
    if (checked.problem === null) answer(question, checked.range.lower, checked.range.upper);
    else setPressed({ problem: checked.problem, times: (pressed?.times ?? 0) + 1 });
  }

  function toHigh(e: KeyboardEvent) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    highBox.current?.querySelector('input')?.focus();
  }

  return (
    <form className="ask" onSubmit={next} noValidate>
      <p className="ask-words" id="ask-words">
        {question.words}
      </p>
      <fieldset>
        <legend>I am 80% sure the true value is between:</legend>
        <Box
          name="Low"
          question={question}
          value={low}
          wrong={!!problem?.problem && problem.low}
          onChange={(text) => type(question.id, text, high)}
          onKeyDown={toHigh}
        />
        <div ref={highBox}>
          <Box
            name="High"
            question={question}
            value={high}
            wrong={!!problem?.problem && problem.high}
            onChange={(text) => type(question.id, low, text)}
          />
        </div>
      </fieldset>
      <Echo text={echoOf(low, high, question)} />
      <div role="alert">
        {problem?.problem && (
          <p className="ask-problem" id="ask-problem" key={pressed?.times}>
            {PROBLEM[problem.problem]}
          </p>
        )}
      </div>
      <div className="actions">
        {!first && (
          <button type="button" className="btn" onClick={back}>
            Back
          </button>
        )}
        <button type="submit" className="btn btn-main">
          Next
        </button>
      </div>
    </form>
  );
}

export default function QuestionScreen({ assessment, index }: { assessment: Assessment; index: number }) {
  const { kept, questions, loading, load } = assessment;
  const id = kept.record?.baseline.questions[index];
  const question = questions?.find((one) => one.id === id);
  return (
    <>
      <HeadingRow describedBy="ask-words">
        Question {index + 1} of {ROUND_SIZE}
      </HeadingRow>
      {question ? (
        <Ask key={question.id} assessment={assessment} question={question} first={index === 0} />
      ) : (
        <Waiting loading={loading} failed={QUESTIONS_FAILED} onRetry={() => void load()} />
      )}
    </>
  );
}
