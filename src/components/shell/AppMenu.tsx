// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Screen } from './screens';

/** The suite's Help Center. This app has no page of its own there yet. */
const HELP_CENTER_URL = 'https://spertsuite.com/help';

interface AppMenuProps {
  screen: Screen;
  onSelect: (screen: Screen) => void;
}

/** The frame's navigation row. `aria-current` alone marks the active item; the stylesheet draws it from that. */
export default function AppMenu({ screen, onSelect }: AppMenuProps) {
  const item = (name: Screen) => (
    <button
      type="button"
      onClick={() => onSelect(name)}
      className="sf-tab"
      aria-current={screen === name ? 'page' : undefined}
    >
      {name}
    </button>
  );

  return (
    <nav className="sf-nav" data-sf="nav">
      <div className="sf-col sf-nav-row">
        <div className="sf-nav-work" data-sf="nav-work">
          {item('Assessment')}
        </div>
        <div className="sf-nav-app" data-sf="nav-app">
          {item('About')}
          {/* The spaces stand outside the spans. Inside one, they are lost from the link's accessible name. */}
          <a href={HELP_CENTER_URL} target="_blank" rel="noopener noreferrer" className="sf-help">
            Help Center <span aria-hidden="true">↗</span> <span className="sf-sr">(opens in a new tab)</span>
          </a>
        </div>
      </div>
    </nav>
  );
}
