#!/usr/bin/env node
// Headless: node run.mjs schedule.csv '{"edition":"2024","occupancy":"B"}' checks a Revit room schedule export. Also: node run.mjs input.json (or --example). With a "rooms" array in the input, every room is checked and one result per room is returned. Exit 0 = nothing applies, 1 = something applies, 2 = unresolved, 3 = bad input.
import {readFileSync} from 'node:fs';
import {evaluate, evaluateRooms, parseRoomSchedule, EXAMPLE_INPUT} from './core.mjs';
const a = process.argv[2]; let input;
if (a && /\.(csv|txt|tsv)$/i.test(a)) { try { input = {rooms: parseRoomSchedule(readFileSync(a, 'utf8')), ...JSON.parse(process.argv[3] || '{}')}; } catch (e) { console.error('Cannot read schedule:', e.message); process.exit(3); } } else
try { input = a === '--example' || !a ? EXAMPLE_INPUT : JSON.parse(readFileSync(a, 'utf8')); } catch (e) { console.error('Cannot read input:', e.message); process.exit(3); }
if (Array.isArray(input.rooms)) { const {rooms, ...building} = input, o = evaluateRooms(building, rooms); console.log(JSON.stringify(o, null, 2)); process.exit(o.errors.length ? 3 : o.totals.unresolved ? 2 : o.totals.rated + o.totals.ratedOrSprinkler + o.totals.sprinklerOnly ? 1 : 0); }
const out = evaluate(input); console.log(JSON.stringify(out, null, 2));
const s = out.provisions.map(x => x.status);
process.exit(out.errors.length ? 3 : s.includes('UNRESOLVED') ? 2 : s.includes('APPLIES') ? 1 : 0);
