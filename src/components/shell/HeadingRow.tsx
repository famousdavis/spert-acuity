// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { ReactNode } from 'react';

/**
 * The page's one `h1`. Render it as a direct child of `main`: a capped screen narrows every child of `main` but
 * this row.
 */
export default function HeadingRow({ children }: { children: ReactNode }) {
  return (
    <div className="sf-headrow" data-sf="headrow">
      <h1 className="sf-heading" data-sf="heading">
        {children}
      </h1>
    </div>
  );
}
