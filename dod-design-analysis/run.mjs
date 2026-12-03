#!/usr/bin/env node
// Headless: node run.mjs input.json (or --example). Add --csv for the checklist as CSV.
// Exit 0 = checklist complete for the chosen submission, 1 = open items, 2 = Major Project status unresolved or not assessed, 3 = bad input.
import {readFileSync} from 'node:fs';
import {evaluate, toCsv, EXAMPLE_INPUT} from './core.mjs';
const args = process.argv.slice(2), a = args.find(x => !x.startsWith('--')); let input;
try { input = args.includes('--example') || !a ? EXAMPLE_INPUT : JSON.parse(readFileSync(a, 'utf8')); } catch (e) { console.error('Cannot read input:', e.message); process.exit(3); }
const out = evaluate(input); console.log(args.includes('--csv') && !out.errors.length ? toCsv(out) : JSON.stringify(out, null, 2));
process.exit(out.errors.length ? 3 : out.readiness.ready === null ? 2 : out.readiness.ready ? 0 : 1);
