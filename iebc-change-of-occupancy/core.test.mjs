import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, compare, category, classify, changeOfOccupancy, EXAMPLE_INPUT} from './core.mjs';
const P = (r, id) => r.provisions.find(p => p.id === id);
const C = (r, n) => r.chapters.find(c => c.chapter === n);

test('tables: hand-derived relations', () => {
  assert.equal(compare('egress', 'B', 'E'), 'HIGHER');        // 4 -> 3
  assert.equal(compare('heightArea', 'A-2', 'B'), 'LOWER');   // 2 -> 4
  assert.equal(compare('exterior', 'S-1', 'M'), 'EQUAL');     // 2, 2
  assert.equal(compare('egress', 'F-2', 'R-3'), 'HIGHER');    // 5 -> 4
  assert.equal(compare('egress', 'H', 'B'), 'LOWER');
  assert.equal(compare('exterior', 'R-3', 'R-2'), 'EQUAL');   // 3, 3
  assert.equal(compare('egress', 'B', 'H'), 'HIGHER');
  assert.equal(compare('egress', 'I-2', 'I-1'), 'LOWER');     // 2 -> 3
});
test('R-4 without a condition is unresolved where conditions differ', () => {
  assert.equal(category('egress', 'R-4'), null);
  assert.equal(category('heightArea', 'R-4'), null);
  assert.equal(category('exterior', 'R-4'), 3);
  assert.equal(compare('egress', 'B', 'R-4'), null);
  assert.equal(compare('egress', 'B', 'R-4-C2'), 'HIGHER');
  assert.equal(compare('egress', 'B', 'R-4-C1'), 'EQUAL');
});
test('classification: boundary at 50 percent is Level 2', () => {
  const b = {alteration: true, levelTwoWork: true, levelTwoOnlyNonfixed: false, buildingAreaSf: 10000};
  assert.equal(classify({...b, workAreaSf: 5000}).level, 2);
  assert.equal(classify({...b, workAreaSf: 5001}).level, 3);
  assert.equal(classify({...b, workAreaSf: 100}).level, 2);
});
test('classification: Level 1, nonfixed exception, unknowns', () => {
  assert.equal(classify({alteration: true, levelTwoWork: false, workAreaSf: 100, buildingAreaSf: 10000}).level, 1);
  assert.equal(classify({alteration: true, levelTwoWork: true, levelTwoOnlyNonfixed: true, workAreaSf: 100, buildingAreaSf: 10000}).level, 1);
  const u = classify({alteration: true, levelTwoWork: true, levelTwoOnlyNonfixed: false});
  assert.equal(u.level, null); assert.deepEqual(u.possible, [2, 3]);
  assert.deepEqual(classify({alteration: true}).possible, [1, 2, 3]);
  assert.equal(classify({alteration: false}).level, null);
});
test('Level 1 work over 50 percent area raises a check', () => {
  const c = classify({alteration: true, levelTwoWork: false, workAreaSf: 6000, buildingAreaSf: 10000});
  assert.equal(c.level, 1); assert.ok(c.check);
});
test('chapter routing', () => {
  const r = evaluate({alteration: true, levelTwoWork: true, levelTwoOnlyNonfixed: false, workAreaSf: 3000, buildingAreaSf: 10000, addition: true, historic: false, repair: false, codeRequiresGreater: false});
  assert.equal(C(r, '7').status, 'TRIGGERED'); assert.equal(C(r, '8').status, 'TRIGGERED');
  assert.equal(C(r, '9').status, 'NOT_TRIGGERED'); assert.equal(C(r, '11').status, 'TRIGGERED');
  assert.equal(C(r, '12').status, 'NOT_TRIGGERED'); assert.equal(C(r, '10').status, 'NOT_TRIGGERED');
  assert.equal(C(evaluate({}), '7').status, 'UNRESOLVED');
});
test('change of occupancy needs the code-requires-greater test and a change', () => {
  assert.equal(changeOfOccupancy({oldGroup: 'B', newGroup: 'A-2', codeRequiresGreater: true}).applies, true);
  assert.equal(changeOfOccupancy({oldGroup: 'B', newGroup: 'A-2', codeRequiresGreater: false}).applies, false);
  assert.equal(changeOfOccupancy({oldGroup: 'B', newGroup: 'B', purposeChange: false, useChange: false, codeRequiresGreater: true}).applies, false);
  assert.equal(changeOfOccupancy({oldGroup: 'B', newGroup: 'B', useChange: true, codeRequiresGreater: true}).applies, true);
  assert.equal(changeOfOccupancy({oldGroup: 'B', newGroup: 'A-2'}).applies, null);
  assert.equal(changeOfOccupancy({oldGroup: 'R-4-C1', newGroup: 'R-4-C2', codeRequiresGreater: true}).applies, true); // within a group, 1011.1
  assert.equal(changeOfOccupancy({oldGroup: 'R-4', newGroup: 'R-4-C2', codeRequiresGreater: true}).applies, null);
});
test('example: B to A-2', () => {
  const r = evaluate(EXAMPLE_INPUT);
  assert.equal(r.classification.level, 3);
  assert.equal(P(r, 'sprinklers').status, 'TRIGGERED');
  assert.equal(P(r, 'alarm').status, 'TRIGGERED');
  assert.equal(P(r, 'egress-higher').status, 'TRIGGERED'); assert.equal(P(r, 'egress-same').status, 'NOT_TRIGGERED');
  assert.equal(P(r, 'ha-higher').status, 'TRIGGERED');
  assert.equal(P(r, 'ext-same').status, 'TRIGGERED'); assert.equal(P(r, 'ext-higher').status, 'NOT_TRIGGERED');
  assert.equal(P(r, 'shafts').status, 'TRIGGERED');
  assert.equal(P(r, 'acoustics').status, 'NOT_TRIGGERED');
});
test('no change of occupancy turns every Section 1011 provision off', () => {
  const r = evaluate({...EXAMPLE_INPUT, codeRequiresGreater: false});
  assert.ok(r.provisions.every(p => p.status === 'NOT_TRIGGERED'));
});
test('unknown change status keeps provisions conditional', () => {
  const r = evaluate({...EXAMPLE_INPUT, codeRequiresGreater: undefined});
  assert.equal(r.changeOfOccupancy.applies, null);
  assert.ok(r.provisions.every(p => p.conditional));
});
test('1011.2 sprinklers: exemptions and unknowns', () => {
  assert.equal(P(evaluate({...EXAMPLE_INPUT, ircTownhouse: true}), 'sprinklers').status, 'EXEMPT');
  assert.equal(P(evaluate({...EXAMPLE_INPUT, ircDwelling: null, ircTownhouse: null}), 'sprinklers').status, 'UNRESOLVED');
  assert.equal(P(evaluate({...EXAMPLE_INPUT, ch9SprinklerNew: null}), 'sprinklers').status, 'UNRESOLVED');
  assert.equal(P(evaluate({...EXAMPLE_INPUT, ch9SprinklerNew: false}), 'sprinklers').status, 'NOT_TRIGGERED');
  // same group, different threshold (space-level) still gates the requirement
  const s = evaluate({...EXAMPLE_INPUT, oldGroup: 'A-2', newGroup: 'A-2', differentThreshold: true, useChange: true});
  assert.equal(P(s, 'sprinklers').status, 'TRIGGERED');
  const n = evaluate({...EXAMPLE_INPUT, oldGroup: 'A-2', newGroup: 'A-2', differentThreshold: false, useChange: true});
  assert.equal(P(n, 'sprinklers').status, 'NOT_TRIGGERED');
});
test('1011.2.2 alarm text follows existing system', () => {
  assert.match(P(evaluate({...EXAMPLE_INPUT, existingAlarm: true}), 'alarm').detail, /throughout the building/);
  assert.match(P(evaluate({...EXAMPLE_INPUT, existingAlarm: false}), 'alarm').detail, /change area/);
});
test('1011.4 acoustics: Group E with Level 3 only', () => {
  const e3 = {...EXAMPLE_INPUT, newGroup: 'E', oldGroup: 'B'};
  assert.equal(P(evaluate(e3), 'acoustics').status, 'TRIGGERED');
  assert.equal(P(evaluate({...e3, workAreaSf: 5000}), 'acoustics').status, 'NOT_TRIGGERED');
  assert.equal(P(evaluate({...e3, workAreaSf: null}), 'acoustics').status, 'UNRESOLVED');
});
test('1011.7.1 two-hour exception inputs', () => {
  const b = {...EXAMPLE_INPUT, oldGroup: 'S-2', newGroup: 'A-2'}; // exterior 4 -> 3 HIGHER
  const ex = r => P(r, 'ext-higher').exceptions[0].state;
  assert.equal(P(evaluate(b), 'ext-higher').status, 'TRIGGERED');
  assert.equal(ex(evaluate({...b, stories: 3, occupantLoad: 299})), 'MET');
  assert.equal(ex(evaluate({...b, stories: 3, occupantLoad: 300})), 'NOT_MET');
  assert.equal(ex(evaluate({...b, stories: 4, occupantLoad: 100})), 'NOT_MET');
  assert.equal(ex(evaluate({...b, stories: 3, occupantLoad: null})), 'UNKNOWN');
  assert.equal(ex(evaluate({...b, newGroup: 'M', stories: 2})), 'MET');
});
test('1011.8 shafts only for higher egress hazard', () => {
  assert.equal(P(evaluate({...EXAMPLE_INPUT, oldGroup: 'A-2', newGroup: 'B'}), 'shafts').status, 'NOT_TRIGGERED');
  assert.equal(P(evaluate({...EXAMPLE_INPUT, oldGroup: 'B', newGroup: 'R-4'}), 'shafts').status, 'UNRESOLVED');
});
test('1011.7.3 exemptions', () => {
  assert.equal(P(evaluate({...EXAMPLE_INPUT, sprinklered: true}), 'ext-openings').status, 'NOT_TRIGGERED');
  assert.equal(P(evaluate({...EXAMPLE_INPUT, sprinklered: false, lotLine3ft: false}), 'ext-openings').status, 'NOT_TRIGGERED'); // exterior EQUAL (B 3 -> A 3)
  assert.equal(P(evaluate({...EXAMPLE_INPUT, oldGroup: 'S-2', sprinklered: false}), 'ext-openings').status, 'TRIGGERED');
});
test('errors', () => {
  assert.ok(evaluate({edition: '2024'}).errors.length);
  assert.ok(evaluate({workAreaSf: 20000, buildingAreaSf: 10000}).errors.length);
  assert.ok(evaluate({oldGroup: 'Z'}).errors.length);
  assert.ok(evaluate({buildingAreaSf: 0}).errors.length);
});
test('group H note and Section 1009.5', () => {
  assert.ok(evaluate({...EXAMPLE_INPUT, newGroup: 'H'}).notes.some(n => /H-Class/.test(n)));
  assert.equal(P(evaluate({...EXAMPLE_INPUT, newGroup: 'I-2'}), 'i2plumb').status, 'TRIGGERED');
});
test('1002.3 health care change and its exception', () => {
  assert.equal(P(evaluate({...EXAMPLE_INPUT, newGroup: 'I-2'}), 'health-care').status, 'TRIGGERED');
  assert.equal(P(evaluate({...EXAMPLE_INPUT, oldGroup: 'I-2', newGroup: 'I-1'}), 'health-care').status, 'EXEMPT');
  assert.equal(P(evaluate(EXAMPLE_INPUT), 'health-care').status, 'NOT_TRIGGERED');
});
test('1006.2 snow and wind: 10 percent boundary', () => {
  const b = {...EXAMPLE_INPUT, riskHigher: true};
  assert.equal(P(evaluate({...b, newAreaPct: 9.9}), 'snow-wind').status, 'EXEMPT');
  assert.equal(P(evaluate({...b, newAreaPct: 10}), 'snow-wind').status, 'TRIGGERED');
  assert.equal(P(evaluate({...b, newAreaPct: null}), 'snow-wind').status, 'TRIGGERED');
  assert.equal(P(evaluate({...b, riskHigher: false}), 'snow-wind').status, 'NOT_TRIGGERED');
});
test('1006.3 seismic: S or U to other, exceptions', () => {
  const s = {...EXAMPLE_INPUT, oldGroup: 'S-2', newGroup: 'B', riskHigher: false, newAreaPct: 50, riskIV: false};
  assert.equal(P(evaluate(s), 'seismic').status, 'TRIGGERED');
  assert.equal(P(evaluate(s), 'seismic').exceptions[3].state, 'MET');           // exception 4 relax
  assert.equal(P(evaluate({...s, oldGroup: 'B', newGroup: 'S-2'}), 'seismic').status, 'NOT_TRIGGERED'); // B to S, same risk
  assert.equal(P(evaluate({...s, oldGroup: 'B', newGroup: 'A-2', riskHigher: true, rc12to3: true, sdsLow: true}), 'seismic').status, 'EXEMPT'); // exception 1
  assert.equal(P(evaluate({...s, oldGroup: 'B', newGroup: 'A-2', riskHigher: true, rc12to3: true, sdsLow: false, newAreaPct: 9, riskIV: false}), 'seismic').status, 'EXEMPT'); // exception 2
  assert.equal(P(evaluate({...s, oldGroup: 'B', newGroup: 'A-2', riskHigher: true, newAreaPct: 9, riskIV: true}), 'seismic').status, 'TRIGGERED'); // IV defeats exception 2
});
test('1009.1 plumbing: 20 percent boundary', () => {
  const b = {...EXAMPLE_INPUT, plumbingDifferent: true};
  assert.equal(P(evaluate({...b, occLoadIncreasePct: 20}), 'plumbing-demand').status, 'EXEMPT');
  assert.equal(P(evaluate({...b, occLoadIncreasePct: 20.1}), 'plumbing-demand').status, 'TRIGGERED');
  assert.equal(P(evaluate({...b, occLoadIncreasePct: null}), 'plumbing-demand').status, 'TRIGGERED');
});
test('1006.1 live loads exception and unknown yes/no provisions', () => {
  assert.equal(P(evaluate({...EXAMPLE_INPUT, dcr5: true}), 'live-loads').status, 'EXEMPT');
  assert.equal(P(evaluate(EXAMPLE_INPUT), 'live-loads').status, 'TRIGGERED');
  assert.equal(P(evaluate(EXAMPLE_INPUT), 'interceptor').status, 'UNRESOLVED');
  assert.equal(P(evaluate({...EXAMPLE_INPUT, greaseWaste: true}), 'interceptor').status, 'TRIGGERED');
});
const L = (r, id) => r.levelProvisions.find(p => p.id === id);
test('Chapter 9 Level 3 provisions follow the classification', () => {
  const r = evaluate(EXAMPLE_INPUT);               // Level 3
  assert.equal(L(r, 'l3-lighting').status, 'TRIGGERED');
  assert.equal(L(r, 'l3-signs').status, 'TRIGGERED');
  assert.equal(L(r, 'l3-twoway').status, 'UNRESOLVED');
  assert.equal(L(evaluate({...EXAMPLE_INPUT, elevatorService: true}), 'l3-twoway').status, 'TRIGGERED');
  assert.equal(L(evaluate({...EXAMPLE_INPUT, elevatorService: false}), 'l3-twoway').status, 'NOT_TRIGGERED');
  assert.equal(L(evaluate({...EXAMPLE_INPUT, substantialStructural: true}), 'l3-lateral').status, 'TRIGGERED');
  assert.equal(L(evaluate({...EXAMPLE_INPUT, substantialStructural: false}), 'l3-lateral').status, 'NOT_TRIGGERED');
  const l2 = evaluate({...EXAMPLE_INPUT, workAreaSf: 5000});
  assert.ok(l2.levelProvisions.every(p => p.status === 'NOT_TRIGGERED'));
  assert.equal(L(evaluate({}), 'l3-lighting').status, 'UNRESOLVED');
  assert.equal(L(evaluate({...EXAMPLE_INPUT, workAreaSf: null}), 'l3-lighting').status, 'UNRESOLVED');
});

test('1001.2.1: change of use alone reaches 1002 to 1010 but not 1011', () => {
  const u = evaluate({...EXAMPLE_INPUT, oldGroup: 'B', newGroup: 'B', purposeChange: false, useChange: true, differentThreshold: false, codeRequiresGreater: true});
  assert.equal(u.changeOfOccupancy.applies, true);
  assert.equal(P(u, 'use-only').status, 'TRIGGERED');
  for (const id of ['sprinklers', 'egress-higher', 'ha-higher', 'ext-same', 'shafts', 'finish', 'routes']) assert.equal(P(u, id).status, 'NOT_TRIGGERED', id);
  assert.equal(P(u, 'lightvent').status, 'TRIGGERED');
  assert.equal(P(u, 'electrical').status, 'TRIGGERED');
  // a different Chapter 9 threshold brings 1011.2 back
  const th = evaluate({...EXAMPLE_INPUT, oldGroup: 'B', newGroup: 'B', useChange: true, differentThreshold: true});
  assert.equal(P(th, 'sprinklers').status, 'TRIGGERED');
  assert.equal(P(th, 'use-only').status, 'NOT_TRIGGERED');
});
test('1001.2 certificate applies with a confirmed change', () => {
  assert.equal(P(evaluate(EXAMPLE_INPUT), 'certificate').status, 'TRIGGERED');
  assert.equal(P(evaluate({...EXAMPLE_INPUT, codeRequiresGreater: false}), 'certificate').status, 'NOT_TRIGGERED');
  assert.equal(P(evaluate(EXAMPLE_INPUT), 'use-only').status, 'NOT_TRIGGERED');
});
