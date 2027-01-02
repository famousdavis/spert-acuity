// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { Component, type ErrorInfo, type ReactNode } from 'react';

import HeadingRow from '../shell/HeadingRow';

interface ViewBoundaryProps {
  children: ReactNode;
  onBack: () => void;
}

/** Keeps a fault in one screen inside `main`, with the frame around it still working. */
export default class ViewBoundary extends Component<ViewBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ViewBoundary]', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert">
        <HeadingRow>This page could not be displayed</HeadingRow>
        <div className="actions">
          <button type="button" className="btn btn-main" onClick={this.props.onBack}>
            Back to Assessment
          </button>
        </div>
      </div>
    );
  }
}
