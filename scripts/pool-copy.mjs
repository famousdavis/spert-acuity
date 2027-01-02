// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// Checks a question file, and puts the text for the SPERTACUITY_POOL setting on the clipboard:
//   npm run pool:copy -- path/to/questions.jsonl
import { run } from './pool-tools.mjs';

await run('copySetting');
