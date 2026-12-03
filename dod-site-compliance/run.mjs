#!/usr/bin/env node
// Headless: node run.mjs input.json (or --example). Add --csv for the review as CSV.
// Exit 0 = review complete and clean, 1 = open or failing items, 3 = bad input. Measurements come from the browser app (saved JSON).
import {readFileSync} from 'node:fs';
import {evaluate, toCsv, EXAMPLE_INPUT} from './core.mjs';
const args = process.argv.slice(2), a = args.find(x => !x.startsWith('--')); let input;
try { input = args.includes('--example') || !a ? EXAMPLE_INPUT : JSON.parse(readFileSync(a, 'utf8')); } catch (e) { console.error('Cannot read input:', e.message); process.exit(3); }
const out = evaluate(input); console.log(args.includes('--csv') && !out.errors.length ? toCsv(out) : JSON.stringify(out, null, 2));
process.exit(out.errors.length ? 3 : out.readiness.ready ? 0 : 1);
