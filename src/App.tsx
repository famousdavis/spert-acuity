// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useEffect, useLayoutEffect, useState } from 'react';

import AboutPage from './components/shell/AboutPage';
import AppFooter from './components/shell/AppFooter';
import AppHeader from './components/shell/AppHeader';
import AppMenu from './components/shell/AppMenu';
import ChangelogPage from './components/shell/ChangelogPage';
import HomePage from './components/shell/HomePage';
import type { Screen } from './components/shell/screens';
import { applyTheme, followSystemTheme } from './theme/theme';

/**
 * The suite's frame around three screens. There is no router: the screen is held in memory, and nothing but the
 * skip link uses the address after "#".
 */
export default function App() {
  const [screen, setScreen] = useState<Screen>('Assessment');

  useEffect(() => {
    applyTheme();
    return followSystemTheme();
  }, []);

  // A new screen starts at its top. The footer's Version link is often pressed from the end of a long page.
  useLayoutEffect(() => {
    document.documentElement.scrollTop = 0;
  }, [screen]);

  const openChangelog = () => setScreen('Changelog');

  return (
    <div className="sf-app" data-sf="app">
      <a href="#main" className="sf-skip" data-sf="skip">
        Skip to main content
      </a>
      <AppHeader onHome={() => setScreen('Assessment')} />
      <AppMenu screen={screen} onSelect={setScreen} />
      <main
        id="main"
        className={screen === 'Assessment' ? 'sf-col sf-main' : 'sf-col sf-main sf-main--capped'}
        data-sf="main"
      >
        {screen === 'Assessment' && <HomePage />}
        {screen === 'About' && <AboutPage onOpenChangelog={openChangelog} />}
        {screen === 'Changelog' && <ChangelogPage />}
      </main>
      <AppFooter onOpenChangelog={openChangelog} />
    </div>
  );
}
