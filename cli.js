#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { evaluate, canExecute, RESOLVED } from './src/gate.js';
import { scenarios } from './src/scenarios.js';

const file = process.argv[2];
if (file) {
  // Exit code: 0 resolved, 1 not proven, 2 bad input. Usable as a pipeline gate.
  try {
    const r = evaluate(JSON.parse(readFileSync(file, 'utf8')));
    console.log(`${r.verdict}: ${r.reason}`);
    process.exitCode = r.verdict === RESOLVED ? 0 : 1;
  } catch (e) {
    console.error(`Cannot read evidence: ${e.message}`);
    process.exitCode = 2;
  }
} else {
  let failed = 0;
  for (const s of scenarios) {
    const r = evaluate(s.evidence);
    const ok = r.verdict === s.expect;
    if (!ok) failed++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${s.name}\n      ${r.verdict}: ${r.reason}`);
    if (s.evidence.currentRevision) console.log(`      Run again? ${canExecute(s.evidence).reason}`);
  }
  process.exitCode = failed ? 1 : 0;
}
