#!/usr/bin/env node
// Headless: node run.mjs input.json (or --example). Exit 0 = nothing applies, 1 = something applies, 2 = unresolved, 3 = bad input.
import {readFileSync} from 'node:fs';
import {evaluate, EXAMPLE_INPUT} from './core.mjs';
const a = process.argv[2]; let input;
try { input = a === '--example' || !a ? EXAMPLE_INPUT : JSON.parse(readFileSync(a, 'utf8')); } catch (e) { console.error('Cannot read input:', e.message); process.exit(3); }
const out = evaluate(input); console.log(JSON.stringify(out, null, 2));
const s = out.provisions.map(x => x.status);
process.exit(out.errors.length ? 3 : out.editionStatus !== 'LOADED' ? 2 : s.includes('APPLIES') ? 1 : s.includes('UNRESOLVED') ? 2 : 0);
