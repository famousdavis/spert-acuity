// Copyright (C) 2027 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';

import { runnerImport } from 'vite';

/** Puts text on the clipboard of a Mac. */
function copy(text) {
  return new Promise((done, failed) => {
    const program = spawn('pbcopy', { stdio: ['pipe', 'ignore', 'ignore'] });
    program.on('error', failed);
    program.on('exit', (code) => (code === 0 ? done() : failed(new Error('pbcopy failed'))));
    program.stdin.end(text);
  });
}

/**
 * Runs one of the two commands in src/server/commands.ts, which are checked with the app. Whatever goes wrong here is
 * told in one fixed line: an error's own message can quote the question file.
 */
export async function run(command) {
  try {
    const { module } = await runnerImport('./src/server/commands.ts', { configFile: false, logLevel: 'silent' });
    const tools = { readFile: (path) => readFile(path, 'utf8'), copy, fetch, print: (line) => console.log(line) };
    process.exitCode = (await module[command](process.argv.slice(2), tools)) ? 0 : 1;
  } catch {
    console.log('The script stopped because of a fault of its own. Nothing was changed.');
    process.exitCode = 1;
  }
}
