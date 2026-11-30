// Headless use (AI agents, scripts): node sprinkler-calc-import/run.mjs calc.txt '{"duration":120}' [flowtest.json]
// calc.txt is the text of the calc summary (for a PDF with no text layer, OCR it or transcribe the summary page first).
// Second argument: choices for anything the text did not settle (flow, pressure, hose, duration). Prints JSON; exit 0 ready, 2 needs input.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { parse, resolve, buildHandoff } from './core.mjs';
const SC = createRequire(import.meta.url)('../shared/supply-check.js');
const [file, choicesJson = '{}', testFile] = process.argv.slice(2);
if (!file) { console.error('usage: run.mjs calc.txt [choicesJson] [flowtest.json]'); process.exit(3); }
const parsed = parse(readFileSync(file, 'utf8'));
const choices = JSON.parse(choicesJson);
const r = resolve(parsed, choices);
const test = testFile ? JSON.parse(readFileSync(testFile, 'utf8')) : parsed.test;
const basis = choices.basis || {};
const supply = r.ready && test ? SC.check({ test, demandGpm: r.vals.flow, demandPsi: r.vals.pressure, testElevFt: basis.testElevFt, riserElevFt: basis.riserElevFt, marginPct: basis.marginPct, leadInLossPsi: basis.leadInLossPsi }) : null;
const out = { software: parsed.software, fields: Object.fromEntries(Object.entries(parsed.fields).map(([k, f]) => [k, { status: f.status, value: f.value, options: f.options, lines: f.candidates.map((c) => c.text) }])), problems: r.problems, checks: r.checks, ready: r.ready, supply, handoff: r.ready ? buildHandoff({ vals: r.vals, parsed, supply, flowTest: test }) : null };
console.log(JSON.stringify(out, null, 2));
process.exit(r.ready ? 0 : 2);
