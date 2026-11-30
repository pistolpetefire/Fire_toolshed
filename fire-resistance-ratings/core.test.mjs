import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, EXAMPLE_INPUT, wall705_5, openingsLimit, hours} from './core.mjs';
const P = (r, id) => r.provisions.find(p => p.id === id);
const ex = (o = {}) => ({...EXAMPLE_INPUT, ...o});
test('blank is unknown, never no', () => { const r = evaluate({}); assert.equal(P(r, 'r-601-frame').status, 'UNRESOLVED'); assert.equal(P(r, 'r-705-5').status, 'UNRESOLVED'); assert.ok(r.caveat.startsWith('Choose the code edition')); });
test('Table 601: Type IA 3, 3, 3, 2, 1 1/2; Type VB all 0', () => {
  const a = evaluate(ex({type: 'IA'}));
  assert.ok(P(a, 'r-601-frame').detail.startsWith('Type IA: 3 hours')); assert.ok(P(a, 'r-601-bearInt').detail.startsWith('Type IA: 3 hours')); assert.ok(P(a, 'r-601-floor').detail.startsWith('Type IA: 2 hours')); assert.ok(P(a, 'r-601-roof').detail.startsWith('Type IA: 1 1/2 hours'));
  const b = evaluate(ex({type: 'VB'})); for (const k of ['frame', 'bearInt', 'floor', 'roof']) assert.ok(P(b, 'r-601-' + k).detail.startsWith('Type VB: no rating'), k);
});
test('Table 601: Type IIIA exterior bearing wall is 2 hours, Type IIIB 2 hours', () => {
  assert.ok(P(evaluate(ex({type: 'IIIA', bearing: true, group: 'B', fsd: 40})), 'r-601-bearExt').detail.includes('2 hours'));
  assert.ok(P(evaluate(ex({type: 'IIIB', bearing: true, group: 'B', fsd: 40})), 'r-601-bearExt').detail.includes('2 hours'));
});
test('Type IV-HT: heavy timber rows; interior nonbearing see 2304.11.2', () => {
  const r = evaluate(ex({type: 'IVHT'})); assert.ok(P(r, 'r-601-frame').detail.includes('heavy timber')); assert.ok(P(r, 'r-601-nonInt').detail.includes('2304.11.2'));
});
test('footnote a reduction shows when the frame supports a roof only', () => {
  const r = evaluate(ex({type: 'IA', roofOnly: true})); assert.ok(P(r, 'r-601-frame').exceptions.some(e => e.state === 'MET' && e.text.includes('2 hours')));
});
test('edition differences: footnote f section and the openings table number', () => {
  assert.ok(P(evaluate(ex({type: 'IA', edition: '2021'})), 'r-601-frame').detail.includes('704.10')); assert.ok(P(evaluate(ex({type: 'IA', edition: '2024'})), 'r-601-frame').detail.includes('704.9'));
  assert.equal(P(evaluate(ex({edition: '2021'})), 'r-705-openings').section, 'Table 705.8'); assert.equal(P(evaluate(ex({edition: '2024'})), 'r-705-openings').section, 'Table 705.9');
  assert.ok(P(evaluate(ex({type: 'IA', edition: '2024'})), 'r-601-roof').detail.includes('mezzanine') && !P(evaluate(ex({type: 'IA', edition: '2021'})), 'r-601-roof').detail.includes('mezzanine'));
});
test('Table 705.5 values', () => {
  assert.equal(wall705_5('IIB', 'B', 4), 1); assert.equal(wall705_5('IIB', 'F-1', 4), 2); assert.equal(wall705_5('IIB', 'H-2', 4), 3);
  assert.equal(wall705_5('IA', 'B', 7), 1); assert.equal(wall705_5('IA', 'H-2', 7), 3); assert.equal(wall705_5('IIB', 'H-2', 7), 2);
  assert.equal(wall705_5('IB', 'M', 15), 1); assert.equal(wall705_5('IIB', 'M', 15), 0); assert.equal(wall705_5('IIB', 'H-3', 15), 1); assert.equal(wall705_5('IIIA', 'H-3', 15), 1); assert.equal(wall705_5('IA', 'H-3', 15), 2);
  assert.equal(wall705_5('IA', 'B', 30), 0); assert.equal(wall705_5('IA', 'H-2', 29.9), 2);
});
test('Table 705.5 footnotes reduce to no rating', () => {
  assert.equal(P(evaluate(ex({type: 'IIIA', group: 'B', fsd: 15, openParking: true})), 'r-705-5').status, 'EXEMPT');
  assert.equal(P(evaluate(ex({type: 'IIIA', group: 'B', fsd: 15, openParking: false})), 'r-705-5').status, 'APPLIES');
  assert.equal(P(evaluate(ex({type: 'IIB', group: 'R-3', fsd: 6})), 'r-705-5').status, 'EXEMPT');
  assert.equal(P(evaluate(ex({type: 'IIB', group: 'U', fsd: 6, uGarageOnly: true})), 'r-705-5').status, 'EXEMPT');
});
test('bearing exterior wall takes the greater of Table 601 and Table 705.5', () => {
  const r = evaluate(ex({type: 'IIB', group: 'H-2', fsd: 4, bearing: true})); assert.ok(P(r, 'r-601-bearExt').detail.includes('greater: 3 hours'));
});
test('openings table limits', () => {
  assert.equal(openingsLimit(2, true, true, 'B'), 'NP'); assert.equal(openingsLimit(4, false, false, 'B'), 'NP'); assert.equal(openingsLimit(4, false, true, 'B'), 15);
  assert.equal(openingsLimit(7, false, false, 'B'), 10); assert.equal(openingsLimit(7, true, false, 'B'), 25); assert.equal(openingsLimit(12, false, true, 'B'), 45);
  assert.equal(openingsLimit(17, false, false, 'B'), 25); assert.equal(openingsLimit(22, false, false, 'B'), 45); assert.equal(openingsLimit(22, false, true, 'B'), 'NL');
  assert.equal(openingsLimit(27, false, false, 'B'), 70); assert.equal(openingsLimit(30, false, false, 'B'), 'NL');
  assert.equal(openingsLimit(12, false, true, 'H-2'), 15, 'footnote i: H-1, H-2, H-3 use the nonsprinklered value');
});
test('openings: over the limit is a finding; footnotes e, d, f, g, j', () => {
  assert.ok(P(evaluate(ex({fsd: 12, openingPct: 50})), 'r-705-openings').finding.includes('exceeds the 45%'));
  assert.equal(P(evaluate(ex({fsd: 12, openingPct: 40})), 'r-705-openings').finding, undefined);
  assert.ok(P(evaluate(ex({group: 'H-2', fsd: 12, openingPct: 5})), 'r-705-openings').finding.includes('not permitted'));
  assert.ok(P(evaluate(ex({group: 'R-3', fsd: 4, openingsProtected: true})), 'r-705-openings').detail.includes('15 percent'));
  assert.ok(P(evaluate(ex({group: 'R-3', fsd: 7})), 'r-705-openings').detail.includes('no limit'));
  assert.ok(P(evaluate(ex({fsd: 12, openParking: true})), 'r-705-openings').detail.includes('no limit'));
  assert.ok(P(evaluate(ex({group: 'U', fsd: 6, uGarageOnly: true})), 'r-705-openings').detail.includes('no limit'));
});
test('openings: unknown protection lists the options instead of guessing', () => {
  const r = evaluate(ex({openingsProtected: null})); assert.equal(P(r, 'r-705-openings').status, 'UNRESOLVED'); assert.ok(P(r, 'r-705-openings').detail.includes('protected 45%'));
});
test('edition and bad values', () => { assert.ok(evaluate({edition: '2018'}).errors.length); assert.ok(evaluate({type: 'IX'}).errors.length); assert.ok(evaluate({fsd: -1}).errors.length); assert.equal(hours(1.5), '1 1/2 hours'); });
