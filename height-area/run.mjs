#!/usr/bin/env node
// Headless Height & Area screening. No network, no AI.
//   node height-area/run.mjs assess input.json [result.json] [--tables verified-tables.json]
//   node height-area/run.mjs example
import {readFileSync, writeFileSync} from 'node:fs';
import {assess, applyOverride, DEFAULT_TABLES, EXAMPLE_INPUT} from './core.mjs';
const [cmd, file, ...rest] = process.argv.slice(2);
const ti = rest.indexOf('--tables'), tf = ti < 0 ? null : rest[ti + 1];
const pos = rest.filter((x, i) => !x.startsWith('--') && rest[i - 1] !== '--tables');
const out = (o, p) => { const t = JSON.stringify(o, null, 2); if (p) { writeFileSync(p, t + '\n'); console.log('Wrote ' + p); } else console.log(t); };
try {
  if (cmd === 'example') out(EXAMPLE_INPUT);
  else if (cmd === 'assess' && file) out(assess(JSON.parse(readFileSync(file, 'utf8')), tf ? applyOverride(DEFAULT_TABLES, JSON.parse(readFileSync(tf, 'utf8'))) : DEFAULT_TABLES), pos[0]);
  else { console.error('Usage: run.mjs assess input.json [out.json] [--tables file.json] | example'); process.exit(1); }
} catch (e) { console.error('Error: ' + e.message); process.exit(2); }
