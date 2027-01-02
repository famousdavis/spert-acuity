// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// Says whether what an address serves is the question file:
//   npm run pool:compare -- https://acuity.spertsuite.com path/to/questions.jsonl
import { run } from './pool-tools.mjs';

await run('compareServed');
