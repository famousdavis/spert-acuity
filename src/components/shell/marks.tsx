// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { Fragment } from 'react';

/**
 * The ® of the title, and of the headings that repeat it: the glyph alone in the frame's mark, small and raised.
 * On the About page the stylesheet scales it to its line.
 */
export function R() {
  return <span className="sf-mark">®</span>;
}

/** The ™, used only in the About page's trademark paragraph. */
export function TM() {
  return <span className="sf-mark sf-mark--tm">™</span>;
}

/** The ® in running text outside the About page. */
export function InlineR() {
  return <span className="sf-mark sf-mark--inline">®</span>;
}

/** Plain text, with every ® in it drawn as a mark. */
export function Marked({ text }: { text: string }) {
  return text.split('®').map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <InlineR />}
      {part}
    </Fragment>
  ));
}
