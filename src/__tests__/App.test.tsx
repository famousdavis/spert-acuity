// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { render } from '@testing-library/react';
import { expect, it } from 'vitest';

import App from '../App';

it('shows the name of the app and nothing else', () => {
  const { container } = render(<App />);
  expect(container.querySelector('h1')?.textContent).toBe('SPERT® Acuity');
  expect(container.textContent).toBe('SPERT® Acuity');
});
