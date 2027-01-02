// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { QuestionSource } from '../../assessment/questions';
import HomePage from '../shell/HomePage';
import BeforeYouStart from './BeforeYouStart';
import LastQuestion from './LastQuestion';
import QuestionScreen from './QuestionScreen';
import RestoreScreen from './RestoreScreen';
import ResultScreen from './ResultScreen';
import type { Assessment } from './useAssessment';

export default function AssessmentScreen({ assessment, source }: { assessment: Assessment; source: QuestionSource }) {
  const { step, kept } = assessment;
  switch (step.at) {
    case 'before the first question':
      return <BeforeYouStart assessment={assessment} />;
    case 'question':
      return <QuestionScreen assessment={assessment} index={step.index} />;
    case 'after the last question':
      return <LastQuestion assessment={assessment} />;
    case 'restore':
      return <RestoreScreen key={step.code} assessment={assessment} code={step.code} />;
    case 'result':
      if (kept.record) return <ResultScreen assessment={assessment} source={source} record={kept.record} />;
  }
  return <HomePage assessment={assessment} restored={step.at === 'home' && step.restored === true} />;
}
