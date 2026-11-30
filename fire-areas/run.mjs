#!/usr/bin/env node
// Headless: node run.mjs input.json (or --example). Exit 0 = every fire area settled, 2 = unresolved, 3 = bad input.
import {readFileSync} from 'node:fs';
import {evaluate, EXAMPLE_INPUT, toTriggerInput} from './core.mjs';
const a = process.argv[2]; let input;
try { input = a === '--example' || !a ? EXAMPLE_INPUT : JSON.parse(readFileSync(a, 'utf8')); } catch (e) { console.error('Cannot read input:', e.message); process.exit(3); }
const out = evaluate(input); console.log(JSON.stringify({...out, triggerFinderFireAreas: out.errors.length || out.message ? [] : toTriggerInput(out)}, null, 2));
process.exit(out.errors.length ? 3 : out.message || out.fireAreas.some(f => f.status === 'UNRESOLVED') ? 2 : 0);
