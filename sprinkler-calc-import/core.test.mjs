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
  const p = parse('Total flow 900 gpm\nTotal flow incl. hose 1150 gpm\nRequired pressure at source 80 psi');
  assert.equal(p.fields.flow.status, 'AMBIGUOUS');
  assert.deepEqual(p.fields.flow.options.sort((a, b) => a - b), [900, 1150]);
  assert.equal(resolve(p, { duration: 60 }).ready, false);
  assert.equal(resolve(p, { flow: 1150, duration: 60 }).ready, true);
});

test('nothing recognizable is MISSING and blocks readiness', () => {
  const r = resolve(parse('hello world'), {});
  assert.equal(r.ready, false); assert.equal(r.problems.length, 3);
});

test('metric units convert', () => {
  const p = parse('Total flow at source,3785.4,L/min\nRequired pressure at source,5,bar\nDuration,1.5,hours');
  assert.equal(p.fields.flow.value, 1000); assert.equal(p.fields.pressure.value, 72.5); assert.equal(p.fields.duration.value, 90);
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
