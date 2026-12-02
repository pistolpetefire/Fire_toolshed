import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { parse, resolve, buildHandoff, scan } from './core.mjs';
const SC = createRequire(import.meta.url)('../shared/supply-check.js');

// SYNTHETIC samples written for these tests; not real exports from any product.
const A = `Project: Warehouse 4
Hydraulic Calculation Summary
Hazard: Ordinary Hazard Group 2
Density 0.20 gpm/ft2 over 1,500 ft2
K-factor 5.6 gpm/psi^0.5
Sprinkler flow 720.4 gpm
Hose allowance 250 gpm
Total flow at source 970.4 gpm
Required pressure at source 71.3 psi
Static pressure at source 68.0 psi
Duration 90 minutes`;

test('labeled summary parses to FOUND values with their source lines', () => {
  const p = parse(A);
  assert.equal(p.fields.flow.status, 'FOUND'); assert.equal(p.fields.flow.value, 970.4);
  assert.equal(p.fields.pressure.status, 'FOUND'); assert.equal(p.fields.pressure.value, 71.3);
  assert.equal(p.fields.hose.value, 250);
  assert.equal(p.fields.duration.value, 90);
  assert.equal(p.sprinklerOnlyGpm, 720.4);
  assert.match(p.fields.flow.candidates[0].text, /Total flow at source/);
  assert.equal(p.hazard.toLowerCase(), 'ordinary hazard group 2');
});

test('static pressure and K-factor / density lines are never taken as demand', () => {
  const p = parse(A);
  assert.notEqual(p.fields.pressure.value, 68);
  assert.ok(!scan(A).some((c) => c.kind === 'flow' && c.raw === 5.6));
});

test('two different totals is AMBIGUOUS, not a guess', () => {
  const p = parse('Total flow incl. hose 1100 gpm\nSystem demand with hose 1150 gpm\nRequired pressure at source 80 psi');
  assert.equal(p.fields.flow.status, 'AMBIGUOUS');
  assert.deepEqual(p.fields.flow.options.sort((a, b) => a - b), [1100, 1150]);
  assert.equal(resolve(p, { duration: 60 }).ready, false);
  assert.equal(resolve(p, { flow: 1150, duration: 60 }).ready, true);
});

test('nothing recognizable is MISSING and blocks readiness', () => {
  const r = resolve(parse('hello world'), {});
  assert.equal(r.ready, false); assert.equal(r.problems.length, 3);
});

test('metric units convert', () => {
  const p = parse('Total flow at source,3785.4,L/min\nRequired pressure at source,5,bar\nDuration,1.5,hours');
  assert.equal(p.fields.flow.value, 1000); assert.equal(p.fields.pressure.value, 72.52); assert.equal(p.fields.duration.value, 90);
});

test('hose consistency check flags a sum that does not match', () => {
  const p = parse(A.replace('Hose allowance 250', 'Hose allowance 500'));
  assert.ok(resolve(p, {}).checks.some((c) => /Check which one includes the hose/.test(c)));
  assert.equal(resolve(parse(A), {}).checks.length, 0);
});

test('handoff is readable by the pump sizer and carries a supply result', () => {
  const p = parse(A); const r = resolve(p, {});
  const test = { staticPsi: 68, residualPsi: 52, flowGpm: 1200 };
  const supply = SC.check({ test, demandGpm: r.vals.flow, demandPsi: r.vals.pressure, testElevFt: 100, riserElevFt: 100, marginPct: 10 });
  const h = buildHandoff({ vals: r.vals, parsed: p, flowTest: test, supply, now: new Date('2026-01-01T00:00:00Z') });
  assert.equal(h.flowGpm, 970.4); assert.equal(h.pressurePsi, 71.3); assert.equal(h.durationMin, 90);
  assert.equal(h.supplyAssessment.status, 'pump_required');
  assert.equal(h.hoseGpm, 250);
});

test('supply check: curve, elevation, margin, lead-in', () => {
  const t = { staticPsi: 80, residualPsi: 60, flowGpm: 1000 };
  const a = SC.check({ test: t, demandGpm: 1000, demandPsi: 50 });
  assert.equal(a.curvePsi, 60); assert.equal(a.status, 'PASS');
  assert.ok(a.notes.some((n) => /Elevations/.test(n)) && a.notes.some((n) => /margin/.test(n)));
  const b = SC.check({ test: t, demandGpm: 1000, demandPsi: 50, testElevFt: 100, riserElevFt: 130, marginPct: 10, leadInLossPsi: 5 });
  assert.equal(b.elevationPsi, -13); // hydrant 30 ft below riser base: 30 x 0.433 = 12.99
  assert.equal(b.availablePsi, 47); assert.equal(b.usablePsi, 42.3); assert.equal(b.netAvailablePsi, 37.3);
  assert.equal(b.status, 'FAIL'); assert.equal(b.boostNeededPsi, 12.7);
  assert.equal(SC.check({ test: { staticPsi: 50, residualPsi: 50, flowGpm: 100 }, demandGpm: 1, demandPsi: 1 }).status, 'UNRESOLVED');
});

// Numbers and labels transcribed from a real Viking vCalc summary (pages 1-2 of a customer report).
const VIKING = `Viking Hydraulic Calculation Report
Project name: KEYSTONE
Location: JACKSONVILLE, FL
Date: 11/23/2026
Hydraulic Calculation Summary Sheet
vCalc Version:1.0.3989.0
Occupancy classification: Storage
Density: 0.4 gpm/ft²
Area of application: 0 ft²
Coverage per sprinkler: 100 ft²
No. of sprinklers calculated: 12
Hose streams: 500 gpm
Type of system: WET
Total System Volume: 9,432.13 gallons
Supply 159.17 psi
Supply w/ Hose 155.13 psi
Total water required (including hose streams) 2485.15 gpm @ 128.96 psi
Safety margin 30.21 psi Safety margin /w hose 26.17 psi
Supply Analysis
Supply: SRC1
Static Pressure 167.00 psi
Residual Pressure 155.00 psi
Residual Flow 2,500.00 gpm
Sprinkler Demand 1,985.15 gpm
Fixed Flows 0 gpm
System Demand 1985.15 gpm
System Pressure 128.96 psi
Supply Pressure Available 159.17 psi
Safety Margin 30.21 psi
Hose Allowance 500 gpm
System Demand w/ Hose 2485.15 gpm
System Pressure w/ Hose 128.96 psi
Supply Pressure Available w/ Hose 155.13 psi
Safety Margin w/ Hose 26.17 psi`;

test('real Viking vCalc summary: demand with hose, flow test, and Viking\'s own safety margin reproduced', () => {
  const p = parse(VIKING);
  assert.equal(p.software, 'Viking vCalc');
  assert.equal(p.project.name, 'KEYSTONE'); assert.equal(p.project.location, 'JACKSONVILLE, FL');
  assert.equal(p.fields.flow.status, 'FOUND'); assert.equal(p.fields.flow.value, 2485.15);
  assert.equal(p.fields.pressure.status, 'FOUND'); assert.equal(p.fields.pressure.value, 128.96);
  assert.equal(p.fields.hose.value, 500);
  assert.equal(p.fields.duration.status, 'MISSING'); // the report has no duration
  assert.equal(p.sprinklerOnlyGpm, 1985.15);
  assert.deepEqual(p.test, { staticPsi: 167, residualPsi: 155, flowGpm: 2500 });
  const r = resolve(p, { duration: 120 });
  assert.equal(r.ready, true); assert.equal(r.checks.length, 0);
  // our supply check against the same test equals Viking's printed margins (no margin %, no elevation)
  const a = SC.check({ test: p.test, demandGpm: 1985.15, demandPsi: 128.96 });
  assert.equal(a.curvePsi, 159.2); assert.equal(a.marginPsi, 30.2); // Viking prints 159.17 / 30.21
  const b = SC.check({ test: p.test, demandGpm: 2485.15, demandPsi: 128.96 });
  assert.equal(b.curvePsi, 155.1); assert.equal(b.marginPsi, 26.2);
});

test('supply check warns when the flow test pressure drop is under 10%', () => {
  const r = SC.check({ test: { staticPsi: 167, residualPsi: 155, flowGpm: 2500 }, demandGpm: 1985.15, demandPsi: 128.96 });
  assert.equal(r.testDropPct, 7.2); assert.ok(r.notes.some((n) => /unreliable/.test(n)));
  assert.ok(!SC.check({ test: { staticPsi: 80, residualPsi: 60, flowGpm: 1000 }, demandGpm: 1000, demandPsi: 50 }).notes.some((n) => /unreliable/.test(n)));
});

import { readFileSync as _rf } from 'node:fs';
import { htmlToText as _h2t } from './core.mjs';
test('real Viking vCalc HTML export (Keystone ESFR) reads with no clicks', () => {
  const t = _h2t(_rf(new URL('./fixtures/viking-vcalc-keystone-esfr.html', import.meta.url), 'utf8'));
  const p = parse(t);
  assert.equal(p.software, 'Viking vCalc');
  assert.equal(p.fields.flow.value, 2485.15);
  assert.equal(p.fields.pressure.value, 128.96);
  assert.equal(p.fields.hose.value, 500);
  assert.deepEqual(p.test, { staticPsi: 167, residualPsi: 155, flowGpm: 2500 });
  assert.equal(p.project.name, 'KEYSTONE');
});

// Several calcs and file types: the ESFR warehouse (PDF text) and the 85 ft tower (HTML report) are both kept.
import { mergeCalcs, pickControlling, chainHandoff } from './core.mjs'
const _SC = createRequire(import.meta.url)('../shared/supply-check.js')
const _asStep = (parsed, dur) => {
  const r = resolve(parsed, { duration: dur })
  const supply = _SC.check({ test: parsed.test, demandGpm: r.vals.flow, demandPsi: r.vals.pressure, marginPct: 10 })
  return buildHandoff({ vals: r.vals, parsed, supply, flowTest: parsed.test })
}

test('tower HTML report: reads flow, pressure, hose, flow test, and the remote area name', () => {
  const p = parse(_h2t(_rf(new URL('./fixtures/viking-vcalc-keystone-85ft-tower.html', import.meta.url), 'utf8')))
  assert.equal(p.fields.flow.value, 2664.54)
  assert.equal(p.fields.pressure.value, 146.52)
  assert.equal(p.fields.hose.value, 500)
  assert.deepEqual(p.test, { staticPsi: 167, residualPsi: 155, flowGpm: 2500 })
  assert.equal(p.area.name, 'OH2 TALL CEILING')
  assert.equal(p.project.name, 'KEYSTONE')
})

test('two calcs are both kept and the one with the smaller supply margin controls the chain', () => {
  const tower = parse(_h2t(_rf(new URL('./fixtures/viking-vcalc-keystone-85ft-tower.html', import.meta.url), 'utf8')))
  const esfr = parse(_h2t(_rf(new URL('./fixtures/viking-vcalc-keystone-esfr.html', import.meta.url), 'utf8')))
  let list = mergeCalcs([], _asStep(esfr, 120), 'esfr.html')
  list = mergeCalcs(list, _asStep(tower, 120), 'tower.html')
  assert.equal(list.length, 2)
  const c = pickControlling(list)
  assert.equal(c.payload.areaName, 'OH2 TALL CEILING')
  const h = chainHandoff(list)
  assert.equal(h.calcs.length, 2)
  assert.equal(h.calcs.filter((x) => x.controlling).length, 1)
  assert.equal(h.supplyAssessment.status, 'pump_required')
  assert.ok(h.tankGalPrelim >= Math.round(2664.54 * 120))
  // re-importing the same remote area replaces it instead of adding a third entry
  assert.equal(mergeCalcs(list, _asStep(tower, 90), 'tower2.html').length, 2)
})
