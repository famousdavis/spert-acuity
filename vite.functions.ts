// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';

import type { Connect, Plugin } from 'vite';

import questions from './api/questions';
import trueValues from './api/true-values';

const FUNCTIONS = new Map<string, { fetch(request: Request): Response | Promise<Response> }>([
  ['/api/questions', questions],
  ['/api/true-values', trueValues],
]);

function toRequest(from: IncomingMessage): Request {
  const { method = 'GET', headers } = from;
  const sent = Object.entries(headers).flatMap(([name, value]) => (typeof value === 'string' ? [[name, value]] : []));
  const body = method === 'GET' || method === 'HEAD' ? null : (Readable.toWeb(from) as ReadableStream<Uint8Array>);
  return new Request(`http://localhost${from.url}`, { method, headers: sent as [string, string][], body, duplex: 'half' } as RequestInit);
}

async function answer(reply: Response, to: ServerResponse): Promise<void> {
  to.writeHead(reply.status, Object.fromEntries(reply.headers));
  to.end(Buffer.from(await reply.arrayBuffer()));
}

/**
 * Runs the same functions on this computer that Vercel runs, for `vite` and `vite preview`, which know nothing of them.
 * The pool comes from the same setting, read from the shell. Nothing of this is in the built app.
 */
export function localFunctions(headers: Record<string, string>): Plugin {
  const run: Connect.NextHandleFunction = (from, to, next) => {
    const serve = FUNCTIONS.get(new URL(from.url ?? '/', 'http://localhost').pathname);
    if (!serve) return next();
    for (const [name, value] of Object.entries(headers)) to.setHeader(name, value);
    Promise.resolve(serve.fetch(toRequest(from))).then((reply) => answer(reply, to)).catch(next);
  };
  return {
    name: 'local-functions',
    configureServer: (server) => void server.middlewares.use(run),
    configurePreviewServer: (server) => void server.middlewares.use(run),
  };
}
