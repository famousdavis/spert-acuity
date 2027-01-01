// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { CHANGELOG } from './changelogData';
import { copyrightYear } from './copyrightYear';
import { InlineR } from './marks';
import { LICENSE_URL } from './repository';

/** The frame's footer: the suite's two lines, with this app's version and license link. */
export default function AppFooter({ onOpenChangelog }: { onOpenChangelog: () => void }) {
  return (
    <footer className="sf-footer" data-sf="footer">
      <div className="sf-col">
        <div>
          © {copyrightYear()} William W. Davis, MSPM, PMP |{' '}
          <button type="button" onClick={onOpenChangelog} className="sf-link">
            Version {CHANGELOG[0]?.version}
          </button>{' '}
          | Licensed under GNU GPL v3
        </div>
        <div>
          <a href="https://spertsuite.com" target="_blank" rel="noopener noreferrer">
            SPERT
            <InlineR /> Suite
          </a>
          {' | '}
          <a href="https://spertsuite.com/TOS.pdf" target="_blank" rel="noopener noreferrer">
            Terms of Service
          </a>
          {' | '}
          <a href="https://spertsuite.com/PRIVACY.pdf" target="_blank" rel="noopener noreferrer">
            Privacy Policy
          </a>
          {' | '}
          <a href={LICENSE_URL} target="_blank" rel="noopener noreferrer">
            License
          </a>
        </div>
      </div>
    </footer>
  );
}
