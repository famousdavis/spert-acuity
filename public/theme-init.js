// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// Sets the theme before the first paint. The app's own script is a module, which runs too late to prevent a
// flash, and the Content-Security-Policy refuses an inline script. So this is a small file of its own, loaded in
// the head. It decides exactly as src/theme/theme.ts does, and a test runs this file against that one.
(function () {
  var stored = null;
  var dark = false;
  try {
    stored = localStorage.getItem('spertacuity-theme');
  } catch {
    // Storage is blocked. Follow the system.
  }
  if (stored === 'dark' || stored === 'light') {
    dark = stored === 'dark';
  } else {
    try {
      dark = matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      dark = false;
    }
  }
  document.documentElement.classList.toggle('dark', dark);
})();
