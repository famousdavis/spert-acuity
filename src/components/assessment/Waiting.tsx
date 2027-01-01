// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Loading } from './useAssessment';

interface WaitingProps {
  loading: Loading;
  failed: string;
  onRetry: () => void;
}

/** Stands in for what is still loading, or says that it did not load. */
export default function Waiting({ loading, failed, onRetry }: WaitingProps) {
  if (loading === null) return null;
  return (
    <div className="waiting">
      <p role={loading === 'failed' ? 'alert' : 'status'}>{loading === 'failed' ? failed : 'Loading…'}</p>
      {loading === 'failed' && (
        <button type="button" className="btn" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
