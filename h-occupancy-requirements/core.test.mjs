import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, EXAMPLE_INPUT, TABLE_508_4, TABLE_415_6_5, fromAssignment} from './core.mjs';
const P = (r, id) => r.provisions.find(p => p.id === id);
const ex = (o = {}) => ({...EXAMPLE_INPUT, ...o});
test('blank is unknown, never no', () => { const r = evaluate({}); assert.equal(P(r, 'h-415-4').status, 'UNRESOLVED'); assert.equal(P(r, 'h-415-6-5').status, 'UNRESOLVED'); });
test('no H group: nothing applies', () => { const r = evaluate(ex({h2: false})); assert.equal(P(r, 'h-415-4').status, 'DOES_NOT_APPLY'); assert.equal(r.summary.applies, 0); });
test('sprinklers for any H group', () => assert.equal(P(evaluate(ex({h2: false, h4: true})), 'h-415-4').status, 'APPLIES'));
test('Table 508.4: H-2 to B, sprinklered 2 hours, not sprinklered 3', () => {
  assert.equal(TABLE_508_4['H-2'].occBFMS1[0], 2); assert.equal(TABLE_508_4['H-2'].occBFMS1[1], 3);
  assert.ok(P(evaluate(ex()), 'h-508-4').exceptions.some(e => e.text.includes('2 hour')));
  assert.ok(P(evaluate(ex({sprinklered: false})), 'h-508-4').exceptions.some(e => e.text.includes('3 hour')));
});
test('Table 508.4: H-2 with R and not sprinklered is not permitted', () => {
  const r = evaluate(ex({occR: true, sprinklered: false}));
  assert.ok(P(r, 'h-508-4').finding.includes('Not permitted'));
});
test('Table 508.4: H-1 not permitted with any other occupancy', () => {
  const r = evaluate(ex({h2: false, h1: true, occBFMS1: true}));
  assert.ok(P(r, 'h-508-4').finding.includes('H-1'));
});
test('Table 415.6.5 limits: class 3 oxidizer 1,200 tons; pyrophoric gas 2,000 cubic feet', () => {
  assert.equal(evaluate(ex({ox3_tons: 1200})).detachedBuildingRequired, false);
  assert.equal(evaluate(ex({ox3_tons: 1201})).detachedBuildingRequired, true);
  assert.equal(evaluate(ex({pyroGas_cf: 2001})).detachedBuildingRequired, true);
  assert.equal(TABLE_415_6_5.length, 17);
});
test('over the maximum allowable quantity requires a detached building', () => {
  const r = evaluate(ex({expl_maq: true}));
  assert.equal(P(r, 'h-415-6-5').status, 'APPLIES'); assert.equal(P(r, 'h-415-8').status, 'APPLIES'); assert.equal(P(r, 'h-415-6-4-3').status, 'APPLIES');
  assert.equal(P(r, 'h-415-6-4-2').status, 'DOES_NOT_APPLY');
});
test('an unanswered table row keeps detached building unresolved', () => assert.equal(evaluate(ex({ox4_maq: null})).detachedBuildingRequired, null));
test('setbacks: H-1 75 ft, H-2 over 1,000 sq ft 30 ft, detached 50 ft; shortfall is a finding', () => {
  assert.ok(P(evaluate(ex({h2: false, h1: true, setbackFt: 60})), 'h-415-6-4-1').finding.includes('under the 75 ft'));
  assert.ok(P(evaluate(ex({setbackFt: 20})), 'h-415-6-4-2').finding.includes('under the 30 ft'));
  assert.equal(P(evaluate(ex({h2AreaSqft: 900})), 'h-415-6-4-2').status, 'DOES_NOT_APPLY');
  assert.ok(P(evaluate(ex({expl_maq: true, setbackFt: 40})), 'h-415-6-4-3').finding.includes('under the 50 ft'));
});
test('exterior wall 25 percent, with exceptions', () => {
  assert.ok(P(evaluate(ex({perimeterExteriorPct: 20})), 'h-415-6').finding.includes('under the 25%'));
  assert.equal(P(evaluate(ex({exLiquidOpen500: true})), 'h-415-6').status, 'EXEMPT');
});
test('emergency alarms: storage, and supervision and power follow', () => {
  const r = evaluate(ex()); for (const id of ['h-415-5-1', 'h-415-5-3', 'h-415-5-4']) assert.equal(P(r, id).status, 'APPLIES', id);
  assert.equal(P(r, 'h-415-5-2').status, 'DOES_NOT_APPLY');
  const r2 = evaluate(ex({storage: false, rank34Transport: false})); assert.equal(P(r2, 'h-415-5-3').status, 'DOES_NOT_APPLY');
});
test('tank provisions follow the tank answers', () => {
  const r = evaluate(ex({tanksInBuilding: true, tankClassI_II_IIIA: true, tankClassI: false, tankOneStory: true}));
  assert.equal(P(r, 'h-415-9-1-6').status, 'APPLIES'); assert.equal(P(r, 'h-415-9-1-8').status, 'DOES_NOT_APPLY'); assert.equal(P(r, 'h-415-9-1-1-1').status, 'APPLIES');
});
test('bad numbers are errors', () => assert.ok(evaluate({setbackFt: -1}).errors.length));
test('not evaluated list is present and mentions the IFC and H-5', () => { const n = evaluate({}).notEvaluated.join(' '); assert.ok(n.includes('International Fire Code') && n.includes('H-5')); });
test('edition: the user chooses 2021 or 2024; blank asks for a choice; other values are errors', () => {
  assert.equal(evaluate(ex({edition: '2021'})).edition, '2021 IBC'); assert.equal(evaluate(ex({edition: '2024'})).edition, '2024 IBC');
  assert.ok(evaluate(ex({edition: null})).caveat.startsWith('Choose the code edition'));
  assert.ok(evaluate(ex({edition: '2018'})).errors.length);
});
test('both editions give the same rule results; 2024 adds the footnote e note', () => {
  const a = evaluate(ex({edition: '2021'})), b = evaluate(ex({edition: '2024'}));
  assert.deepEqual(a.provisions.map(p => [p.id, p.status]), b.provisions.map(p => [p.id, p.status]));
  assert.ok(!P(a, 'h-415-6-5').note); assert.ok(P(b, 'h-415-6-5').note.includes('1.4G'));
});
test('fire detection 415.3 and tank leakage 415.9.1.3 to 415.9.1.5', () => {
  assert.equal(P(evaluate(ex()), 'h-415-3').status, 'APPLIES');
  const r = evaluate(ex({tanksInBuilding: true})); for (const id of ['h-415-9-1-3', 'h-415-9-1-4', 'h-415-9-1-5']) assert.equal(P(r, id).status, 'APPLIES', id);
});
const R = (o = {}) => ({schema: 'fireToolshed.hClassAssignment.v1', project: {edition: '2024', sprinklered: true}, summary: {unresolved: 0, groupsTriggered: ['H-2']}, areas: [{status: 'GROUP H TRIGGERED', groups: [{key: 'fl-IBIC', status: 'FAIL', modes: {storage: {qty: 200}}}]}], ...o});
test('handoff: fills edition, sprinklers, triggered groups and storage; no retyping', () => {
  const {fields} = fromAssignment(R());
  assert.equal(fields.edition, '2024'); assert.equal(fields.sprinklered, true); assert.equal(fields.h2, true); assert.equal(fields.h1, false); assert.equal(fields.storage, true);
  assert.equal(fields.expl_maq, false); assert.equal(fields.ox4_maq, false);
});
test('handoff: an unresolved assessment never turns unknown into no', () => {
  const {fields} = fromAssignment(R({summary: {unresolved: 1, groupsTriggered: ['H-2']}}));
  assert.equal(fields.h2, true); assert.ok(!('h1' in fields)); assert.ok(!('expl_maq' in fields)); assert.ok(!('ox4_maq' in fields));
});
test('handoff: explosives or Class 4 oxidizer over the maximum allowable quantity', () => {
  const g = (key) => R({areas: [{status: 'GROUP H TRIGGERED', groups: [{key, status: 'FAIL', modes: {storage: {qty: 5}}}]}], summary: {unresolved: 0, groupsTriggered: ['H-1']}});
  assert.equal(fromAssignment(g('exp-1.1')).fields.expl_maq, true); assert.equal(fromAssignment(g('ox-4-s')).fields.ox4_maq, true);
});
test('handoff: a wrong file is refused', () => assert.ok(fromAssignment({schema: 'x'}).error));
test('handoff result evaluates without retyping the filled answers', () => {
  const {fields} = fromAssignment(R()); const r = evaluate(fields);
  assert.equal(r.provisions.find(p => p.id === 'h-415-4').status, 'APPLIES'); assert.equal(r.edition, '2024 IBC');
});
