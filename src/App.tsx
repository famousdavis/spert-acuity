// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { inventedSource } from './assessment/inventedPool';
import type { QuestionSource } from './assessment/questions';
import { createStore } from './assessment/store';
import AssessmentScreen from './components/assessment/AssessmentScreen';
import { AssessmentNotices } from './components/assessment/Notices';
import { useAssessment } from './components/assessment/useAssessment';
import ViewBoundary from './components/assessment/ViewBoundary';
import AboutPage from './components/shell/AboutPage';
import AppFooter from './components/shell/AppFooter';
import AppHeader from './components/shell/AppHeader';
import AppMenu from './components/shell/AppMenu';
import ChangelogPage from './components/shell/ChangelogPage';
import type { Screen } from './components/shell/screens';
import { applyTheme, followSystemTheme } from './theme/theme';

/**
 * A new screen, and each new question, starts at its top with the keyboard's focus on its heading. Nothing is focused
 * when the app first opens, and never a box: that would open a phone's keyboard unasked.
 */
function useFreshScreen(place: string): void {
  const shown = useRef(place);
  useLayoutEffect(() => {
    if (shown.current === place) return;
    shown.current = place;
    document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
    document.documentElement.scrollTop = 0;
  }, [place]);
}

/**
 * The suite's frame around the assessment and two pages. There is no router: the screen is held in memory. The address
 * after "#" is used by the skip link, and by a link that carries a person's code.
 */
export default function App({ source = inventedSource }: { source?: QuestionSource }) {
  const [screen, setScreen] = useState<Screen>('Assessment');
  const [store] = useState(createStore);
  const [faults, setFaults] = useState(0);
  const showAssessment = useCallback(() => setScreen('Assessment'), []);
  const assessment = useAssessment(source, store, showAssessment);
  const { step, kept, goHome, leave } = assessment;
  const onAssessment = screen === 'Assessment';
  const asking = onAssessment && step.at === 'question';
  const place = onAssessment ? `${step.at} ${step.at === 'question' ? step.index : ''}` : screen;

  useEffect(() => {
    applyTheme();
    return followSystemTheme();
  }, []);
  useFreshScreen(place);

  const openPage = (page: Screen) => {
    leave();
    setScreen(page);
  };
  const openChangelog = () => openPage('Changelog');
  const onHome = onAssessment && step.at === 'home';

  return (
    <div className={asking ? 'sf-app app-asking' : 'sf-app'} data-sf="app">
      <a href="#main" className="sf-skip" data-sf="skip">
        Skip to main content
      </a>
      <AppHeader onHome={goHome} />
      <AppMenu screen={screen} onSelect={(next) => (next === 'Assessment' ? goHome() : openPage(next))} />
      {onAssessment && <AssessmentNotices invented={source.invented} refused={kept.refused} />}
      <main id="main" className={onHome ? 'sf-col sf-main' : 'sf-col sf-main sf-main--capped'} data-sf="main">
        <ViewBoundary
          key={`${place} ${faults}`}
          onBack={() => {
            setFaults(faults + 1);
            goHome();
          }}
        >
          {onAssessment && <AssessmentScreen assessment={assessment} source={source} />}
          {screen === 'About' && <AboutPage onOpenChangelog={openChangelog} />}
          {screen === 'Changelog' && <ChangelogPage />}
        </ViewBoundary>
      </main>
      <AppFooter onOpenChangelog={openChangelog} />
    </div>
  );
}
