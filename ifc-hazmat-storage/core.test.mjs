import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, EXAMPLE_INPUT, LOADED, TABLE_5004_2_2, fromAssignment} from './core.mjs';
const P = (r, id) => r.provisions.find(p => p.id === id);
const ex = (o = {}) => ({...EXAMPLE_INPUT, ...o});
test('no edition: nothing evaluated, user must choose', () => { const r = evaluate({}); assert.equal(r.editionStatus, 'CHOOSE'); assert.equal(r.provisions.length, 0); });
test('bad edition is an error', () => assert.ok(evaluate({edition: '2018'}).errors.length));
test('2021 IFC is an empty marked slot, never borrowed from 2024', () => {
  const r = evaluate(ex({edition: '2021'}));
  assert.equal(LOADED[2021], false); assert.equal(r.editionStatus, 'NOT_LOADED'); assert.equal(r.provisions.length, 0); assert.ok(r.message.includes('ifc-2021.mjs'));
});
test('blank MAQ answer is unknown, never no', () => { const r = evaluate({edition: '2024', indoor: true}); assert.equal(P(r, 'ifc-5004-5').status, 'UNRESOLVED'); assert.equal(P(r, 'ifc-5004-1').status, 'UNRESOLVED'); });
test('not over MAQ: Section 5004 does not apply', () => { const r = evaluate(ex({exceedsMAQ: false})); assert.equal(r.summary.applies, 0); assert.equal(P(r, 'ifc-5004-5').status, 'DOES_NOT_APPLY'); });
test('spill control triggers: 55 gal vessel or 1,000 gal total, strictly over', () => {
  const b = ex({liqLargestGal: 55, liqAggGal: 1000});
  assert.equal(P(evaluate(b), 'ifc-5004-2-1').status, 'DOES_NOT_APPLY');
  assert.equal(P(evaluate({...b, liqLargestGal: 56}), 'ifc-5004-2-1').status, 'APPLIES');
  assert.equal(P(evaluate({...b, liqAggGal: 1001}), 'ifc-5004-2-1').status, 'APPLIES');
  assert.equal(P(evaluate({...b, liqLargestGal: null, liqAggGal: null}), 'ifc-5004-2-1').status, 'UNRESOLVED');
});
test('containment pallets outdoors exempt spill control', () => {
  const r = evaluate(ex({indoor: false, outdoor: true, liqAggGal: 2000, palletsOutdoor: true})); assert.equal(P(r, 'ifc-5004-2-1').status, 'EXEMPT');
});
test('Table 5004.2.2: corrosive liquids required indoors, corrosive solids not', () => {
  assert.equal(P(evaluate(ex()), 'ifc-5004-2-2').status, 'APPLIES');
  const s = evaluate(ex({hasLiquids: false, hasSolids: true, solAggLb: 20000})); assert.equal(P(s, 'ifc-5004-2-2').status, 'DOES_NOT_APPLY');
});
test('Table 5004.2.2: toxic solids required; flammable liquids defer to Chapter 57', () => {
  assert.equal(P(evaluate(ex({material: 'toxic', hasLiquids: false, hasSolids: true, solAggLb: 11000})), 'ifc-5004-2-2').status, 'APPLIES');
  const f = P(evaluate(ex({material: 'fl_comb_liquid'})), 'ifc-5004-2-2'); assert.equal(f.status, 'UNRESOLVED'); assert.ok(f.exceptions.some(e => e.text.includes('Chapter 57')));
});
test('uncertain table rows report needs facts, never a guess', () => {
  for (const m of ['orgperox', 'oxidizer', 'unstable', 'waterreactive']) { const p = P(evaluate(ex({material: m})), 'ifc-5004-2-2'); assert.equal(p.status, 'UNRESOLVED', m); }
  assert.ok(TABLE_5004_2_2.filter(r => r.verify).length === 4);
});
test('size below trigger: secondary containment does not apply even for a required material', () => {
  assert.equal(P(evaluate(ex({liqLargestGal: 30, liqAggGal: 100})), 'ifc-5004-2-2').status, 'DOES_NOT_APPLY');
});
test('ventilation: 1 cfm per sq ft and indoor only', () => {
  assert.ok(P(evaluate(ex()), 'ifc-5004-3').finding.includes('600 cfm'));
  assert.equal(P(evaluate(ex({indoor: false, outdoor: true})), 'ifc-5004-3').status, 'DOES_NOT_APPLY');
  assert.equal(P(evaluate(ex({indoor: false, outdoor: true})), 'ifc-5004-11').status, 'APPLIES');
});
test('sprinklers and explosion control are indoor', () => { const r = evaluate(ex()); assert.equal(P(r, 'ifc-5004-5').status, 'APPLIES'); assert.equal(P(r, 'ifc-5004-6').status, 'APPLIES'); });
test('standby power lists the 5004.7.1 and 5004.7.2 exceptions', () => {
  const p = P(evaluate(ex({failSafe: true})), 'ifc-5004-7'); assert.equal(p.status, 'APPLIES'); assert.equal(p.exceptions[1].state, 'MET'); assert.equal(p.exceptions[0].state, 'UNKNOWN');
  assert.equal(P(evaluate(ex({electricSystems: false})), 'ifc-5004-7').status, 'DOES_NOT_APPLY');
});
test('limit controls follow their facts', () => { const r = evaluate(ex({tempSensitive: true})); assert.equal(P(r, 'ifc-5004-8-1').status, 'APPLIES'); assert.equal(P(r, 'ifc-5004-8-2').status, 'DOES_NOT_APPLY'); });
test('negative numbers rejected', () => assert.ok(evaluate(ex({liqAggGal: -1})).errors.length));
test('handoff fills only what the assessment settles', () => {
  const h = fromAssignment({schema: 'fireToolshed.hClassAssignment.v1', project: {edition: '2024'}, areas: [], summary: {unresolved: 0, groupsTriggered: ['H-3']}});
  assert.deepEqual(h.fields, {exceedsMAQ: true});
  assert.equal(fromAssignment({schema: 'fireToolshed.hClassAssignment.v1', areas: [], summary: {groupsTriggered: []}}).fields.exceedsMAQ, undefined);
  assert.ok(fromAssignment({}).error);
});
