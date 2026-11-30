#!/usr/bin/env node
// Headless: node run.mjs input.json  (or --example). Prints JSON; exit code 0 = no triggers/unresolved, 1 = REQUIRED, 2 = UNRESOLVED, 3 = bad input.
import {readFileSync} from 'node:fs';
import {evaluate, EXAMPLE_INPUT} from './core.mjs';
const a = process.argv[2];
let input;
try { input = a === '--example' || !a ? EXAMPLE_INPUT : JSON.parse(readFileSync(a, 'utf8')); } catch (e) { console.error('Cannot read input:', e.message); process.exit(3); }
const out = evaluate(input);
console.log(JSON.stringify(out, null, 2));
const st = [out.summary.sprinkler.status, out.summary.alarm.status];
process.exit(out.errors.length ? 3 : st.includes('REQUIRED') ? 1 : st.includes('UNRESOLVED') ? 2 : 0);
