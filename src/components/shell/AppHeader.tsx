// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { MouseEvent } from 'react';

import LocalOnlyChip from './LocalOnlyChip';
import ThemeToggle from './ThemeToggle';
import { R } from './marks';

/**
 * The frame's brand row. The brand is one link to the home screen, and its name is its visible title. The title is
 * not a heading. Its two ramps are in src/index.css; each clears 3 : 1 by very little, so nothing here may fade it.
 */
export default function AppHeader({ onHome }: { onHome: () => void }) {
  const goHome = (e: MouseEvent<HTMLAnchorElement>) => {
    // A click that asks for a new tab or window is left to the browser.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onHome();
  };

  return (
    <header className="sf-bar">
      <div className="sf-col sf-bar-row">
        <a href="/" onClick={goHome} className="sf-brand" data-sf="brand">
          <img src="/spert-favicon-acuity.png" alt="" className="sf-icon sf-icon--light" data-sf="favicon" />
          <img src="/spert-favicon-acuity-dark.png" alt="" className="sf-icon sf-icon--dark" data-sf="favicon" />
          {/* The space stands outside the gradient spans. Inside one, it is lost from the link's accessible name. */}
          <span className="sf-title" data-sf="title">
            <span className="sf-grad">SPERT</span>
            <R /> <span className="sf-grad">Acuity</span>
          </span>
        </a>
        <p className="sf-tagline" data-sf="tagline">
          See how well you judge uncertainty, then get better at it
        </p>
        <div className="sf-utils" data-sf="utils">
          <ThemeToggle />
          <LocalOnlyChip />
        </div>
      </div>
    </header>
  );
}
