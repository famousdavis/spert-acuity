// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Says where answers are kept. It looks like the suite's account chip and does nothing: signing in does not exist
 * yet, so it is plain text, not a button. In the narrowest windows the lock stands alone and the words stay for a
 * screen reader (src/index.css).
 */
export default function LocalOnlyChip() {
  return (
    <div className="sf-chip local-only" data-sf="chip">
      <span className="sf-chip-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
        <span className="local-only-words">Local only</span>
      </span>
    </div>
  );
}
