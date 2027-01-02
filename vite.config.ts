// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

import vercel from './vercel.json';
import { localFunctions } from './vite.functions';

const headers = Object.fromEntries(
  vercel.headers.flatMap((rule) => rule.headers.map(({ key, value }) => [key, value])),
);

export default defineConfig({
  plugins: [react(), tailwindcss(), localFunctions(headers)],
  build: {
    // One bundle has nothing to preload, and the polyfill would ask the server for more.
    modulePreload: { polyfill: false },
  },
  // `vite preview` serves the build with the headers Vercel sends, read from vercel.json, the only copy.
  // Never `server.headers`: the dev server writes inline scripts into the page.
  preview: { headers },
  test: {
    environment: 'jsdom',
    exclude: ['**/node_modules/**', '**/dist/**', '**/.claude/**'],
    coverage: {
      // `include` makes a file that no test loads report 0% instead of going missing.
      include: ['src/**/*.{ts,tsx}', 'api/**/*.ts'],
      exclude: ['src/**/__tests__/**', 'src/vite-env.d.ts'],
      reporter: ['text', 'html', 'json-summary', 'json'],
    },
  },
});
