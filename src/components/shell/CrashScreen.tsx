// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { Component, useLayoutEffect, type ErrorInfo, type ReactNode } from 'react';

import { applyTheme } from '../../theme/theme';
import { InlineR } from './marks';

/**
 * The outermost crash screen. It stays outside the frame on purpose: drawn inside it, a fault in the frame would
 * take this screen down too. The words are the same in every SPERT® app.
 */
export function CrashScreen({ onReload = () => window.location.reload() }: { onReload?: () => void }) {
  // App may never have run, so the theme is put on the page again here.
  useLayoutEffect(applyTheme, []);

  return (
    <div role="alert" className="crash">
      <h1>Something went wrong</h1>
      <p>
        SPERT
        <InlineR /> Acuity could not display this page. Reload to try again.
      </p>
      <button type="button" onClick={onReload}>
        Reload
      </button>
    </div>
  );
}

interface CrashBoundaryProps {
  children: ReactNode;
  /** For tests. The app reloads the page. */
  onReload?: () => void;
}

export class CrashBoundary extends Component<CrashBoundaryProps, { crashed: boolean }> {
  state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[CrashBoundary]', error, info.componentStack);
  }

  render() {
    return this.state.crashed ? <CrashScreen onReload={this.props.onReload} /> : this.props.children;
  }
}
