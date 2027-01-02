// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { UNITS, type Units } from '../../assessment/questions';

const NAMES: Record<Units, string> = { metric: 'Kilometers, meters and °C', us: 'Miles, feet and °F' };

interface UnitsChoiceProps {
  chosen: Units | null;
  /** How often Begin was pressed with nothing chosen. Counting makes the same message heard again. */
  missed: number;
  /** While the questions load, the choice that was made stands. */
  locked: boolean;
  onChoose: (units: Units) => void;
}

/** Nothing is chosen in advance: a wrong guess that goes unnoticed would spoil 20 answers. */
export default function UnitsChoice({ chosen, missed, locked, onChoose }: UnitsChoiceProps) {
  const wrong = missed > 0 && chosen === null;
  return (
    <fieldset className="units" disabled={locked} aria-describedby={wrong ? 'units-note units-problem' : 'units-note'}>
      <legend>Which units do you use?</legend>
      {UNITS.map((units) => (
        <label key={units}>
          <input type="radio" name="units" value={units} checked={chosen === units} onChange={() => onChoose(units)} />
          {NAMES[units]}
        </label>
      ))}
      <p id="units-note" className="units-note">
        You can't change this after you begin.
      </p>
      <div role="alert">
        {wrong && (
          <p id="units-problem" className="ask-problem" key={missed}>
            Choose your units first.
          </p>
        )}
      </div>
    </fieldset>
  );
}
