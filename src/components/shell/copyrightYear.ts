// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/** The year in the © line: the visitor's current year. The footer and the About page both call this. */
export function copyrightYear(): number {
  return new Date().getFullYear();
}
