// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import { CrashBoundary } from './components/shell/CrashScreen';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CrashBoundary>
      <App />
    </CrashBoundary>
  </StrictMode>,
);
