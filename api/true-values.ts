// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { trueValuesReply } from '../src/server/replies.js';

/** Vercel serves this at /api/true-values. Every method comes here, so that every refusal is ours. */
export default { fetch: (request: Request) => trueValuesReply(request) };
