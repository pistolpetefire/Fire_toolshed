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

// ---- Chapter 8, Level 2 (Section 804, 805.2) ----
const L2 = (r, id) => r.level2Provisions.find(p => p.id === id);
const lvl2 = (o = {}) => ({edition: '2021', alteration: true, levelTwoWork: true, levelTwoOnlyNonfixed: false, addition: false, repair: false, historic: false,
  workAreaSf: 4000, buildingAreaSf: 12000, occGroup: 'B', ...o});
test('Level gating: level 2 applies, level 1 does not, unknown is unresolved', () => {
  assert.equal(L2(evaluate(lvl2()), 'l2-lighting').status, 'TRIGGERED');
  const r1 = evaluate({edition: '2021', alteration: true, levelTwoWork: false, addition: false, repair: false, historic: false, workAreaSf: 100, buildingAreaSf: 12000});
  assert.equal(L2(r1, 'l2-lighting').status, 'NOT_TRIGGERED');
  assert.equal(L2(evaluate({edition: '2021'}), 'l2-lighting').status, 'UNRESOLVED');
});
test('804.4.2 mezzanine: 50/51 occupants, 75/76 ft, 100 ft sprinklered exception', () => {
  const m = o => L2(evaluate(lvl2({mezzanine: true, ...o})), 'l2-mezz').status;
  assert.equal(m({mezzanineOL: 50, mezzanineTravelFt: 75}), 'NOT_TRIGGERED');
  assert.equal(m({mezzanineOL: 51, mezzanineTravelFt: 75}), 'TRIGGERED');
  assert.equal(m({mezzanineOL: 50, mezzanineTravelFt: 76}), 'TRIGGERED');
  assert.equal(m({mezzanineOL: 50, mezzanineTravelFt: 100, sprinklered: true}), 'EXEMPT');
});
test('804.4.3 main entrance: Group A at 299/300', () => {
  const m = o => L2(evaluate(lvl2({occGroup: 'A-2', ...o})), 'l2-main-entrance').status;
  assert.equal(m({occupantLoad: 299}), 'NOT_TRIGGERED');
  assert.equal(m({occupantLoad: 300}), 'TRIGGERED');
  assert.equal(L2(evaluate(lvl2({occGroup: 'B', occupantLoad: 500})), 'l2-main-entrance').status, 'NOT_TRIGGERED');
});
test('804.5.4 panic hardware: Group A at 100/101', () => {
  const m = n => L2(evaluate(lvl2({occGroup: 'A-3', occupantLoad: n})), 'l2-panic').status;
  assert.equal(m(100), 'NOT_TRIGGERED');
  assert.equal(m(101), 'TRIGGERED');
});
test('804.5.1.1 two doorways and single-exit exemption', () => {
  const m = o => L2(evaluate(lvl2(o)), 'l2-two-doorways').status;
  assert.equal(m({roomOL: 50, travelFt: 75}), 'NOT_TRIGGERED');
  assert.equal(m({roomOL: 51, travelFt: 10}), 'TRIGGERED');
  assert.equal(m({roomOL: 10, travelFt: 76}), 'TRIGGERED');
  assert.equal(m({roomOL: 51, travelFt: 10, singleExit: true}), 'EXEMPT');
});
test('804.5.2 door swing at 50/51', () => {
  const m = n => L2(evaluate(lvl2({egressDoorOL: n})), 'l2-swing').status;
  assert.equal(m(50), 'NOT_TRIGGERED');
  assert.equal(m(51), 'TRIGGERED');
});
test('804.7 dead-end limits', () => {
  const d = o => L2(evaluate(lvl2(o)), 'l2-dead-end');
  assert.equal(d({occGroup: 'I-2', deadEndFt: 31, deadEndExisting: false}).exceeds, true);
  assert.equal(d({occGroup: 'I-2', deadEndFt: 30, deadEndExisting: false}).exceeds, false);
  assert.equal(d({occGroup: 'A-2', deadEndFt: 36, deadEndExisting: true}).exceeds, true);
  assert.equal(d({occGroup: 'B', sprinklered: true, deadEndFt: 70, deadEndExisting: true}).exceeds, false);
  assert.equal(d({occGroup: 'B', sprinklered: true, deadEndFt: 71, deadEndExisting: true}).exceeds, true);
  assert.equal(d({occGroup: 'B', sprinklered: true, deadEndFt: 51, deadEndExisting: false}).exceeds, true);
  assert.equal(d({occGroup: 'B', sprinklered: false, fireAlarmThroughout: true, deadEndFt: 50, deadEndExisting: true}).exceeds, false);
  assert.equal(d({occGroup: 'B', sprinklered: false, fireAlarmThroughout: false, deadEndFt: 36, deadEndExisting: true}).exceeds, true);
  assert.equal(d({occGroup: 'B', deadEndFt: 40}).exceeds, null);
});
test('extent text depends on work area share of floor (50 vs 50.1)', () => {
  const t = n => L2(evaluate(lvl2({workAreaFloorPct: n})), 'l2-lighting').detail;
  assert.match(t(50), /work area and its egress path/);
  assert.match(t(50.1), /throughout the floor/);
});
test('805.2 gravity trigger on either input', () => {
  const m = o => L2(evaluate(lvl2(o)), 'l2-gravity').status;
  assert.equal(m({loadIncrease5: true}), 'TRIGGERED');
  assert.equal(m({capacityDecrease: true}), 'TRIGGERED');
  assert.equal(m({loadIncrease5: false, capacityDecrease: false}), 'NOT_TRIGGERED');
});

test('Sections 802/803: sprinkler and standpipe triggers', () => {
  const r = evaluate(lvl2({occGroup: 'B', workAreaFloorPct: 60, sharedExitsOrOL30: true, ibcRequiresSprinklers: true, waterAdequate: true}));
  const p = L2(r, 'l2-803-2-2');
  assert.equal(p.status, 'TRIGGERED');
  assert.equal(L2(evaluate(lvl2({occGroup: 'B', workAreaFloorPct: 50, sharedExitsOrOL30: true, ibcRequiresSprinklers: true})), 'l2-803-2-2').status, 'NOT_TRIGGERED');
  assert.equal(L2(evaluate(lvl2({occGroup: 'B', workAreaFloorPct: 60, sharedExitsOrOL30: true, ibcRequiresSprinklers: true, waterAdequate: false})), 'l2-803-2-2').status, 'EXEMPT');
  assert.equal(L2(evaluate(lvl2({workOver50ft: true, sharedExitsOrOL30: true})), 'l2-803-3').status, 'TRIGGERED');
  assert.equal(L2(evaluate(lvl2({occGroup: 'I-2', careRecipientsOver30: true})), 'l2-802-3').status, 'TRIGGERED');
});

test('802.2.1 vertical openings: group exceptions', () => {
  const m = o => L2(evaluate(lvl2({verticalOpening: true, ...o})), 'l2-802-2-1');
  assert.equal(m({occGroup: 'B', openingStories: 2, floorAreaSf: 3000, sprinklered: false}).status, 'EXEMPT');
  assert.equal(m({occGroup: 'B', openingStories: 2, floorAreaSf: 3001, sprinklered: false}).status, 'TRIGGERED');
  assert.equal(m({occGroup: 'E', openingStories: 3, sprinklered: false}).status, 'TRIGGERED');
  assert.equal(m({occGroup: 'E', openingStories: 3, sprinklered: true}).status, 'EXEMPT');
  assert.equal(m({occGroup: 'E', openingStories: 4, sprinklered: true}).status, 'TRIGGERED');
  assert.equal(m({occGroup: 'S-1', openingStories: 2, sprinklered: false}).status, 'EXEMPT');
  assert.equal(m({occGroup: 'S-1', openingStories: 3, sprinklered: false}).status, 'TRIGGERED');
  assert.equal(m({occGroup: 'S-1', openingStories: 3, sprinklered: true}).status, 'EXEMPT');
  assert.equal(m({occGroup: 'R-2', openingStories: 2, unitsPerFloor: 4, sprinklered: false}).status, 'EXEMPT');
  assert.equal(m({occGroup: 'R-2', openingStories: 2, unitsPerFloor: 5, sprinklered: false}).status, 'TRIGGERED');
  assert.equal(m({occGroup: 'A-3', openingStories: 3}).status, 'TRIGGERED');
  assert.match(m({occGroup: 'A-3', openingStories: 3}).detail, /30-minute/);
  assert.equal(m({occGroup: 'B', ibcNotRequiredOpenings: true}).status, 'EXEMPT');
});
test('807 and 803.2.6 and 802.6 trigger on their inputs', () => {
  assert.equal(L2(evaluate(lvl2({reconfiguredSpaces: true})), 'l2-807-1').status, 'TRIGGERED');
  assert.equal(L2(evaluate(lvl2({mechVentAltered: false})), 'l2-807-2').status, 'NOT_TRIGGERED');
  assert.equal(L2(evaluate(lvl2({sprinklersRequired803: true})), 'l2-803-2-6').status, 'TRIGGERED');
  assert.equal(L2(evaluate(lvl2({sprinklersAddedThroughout: true})), 'l2-802-6').status, 'TRIGGERED');
});
test('Chapter 11 additions', () => {
  const A = (o, id) => evaluate({edition: '2021', addition: true, alteration: false, ...o}).additionProvisions.find(p => p.id === id);
  assert.equal(A({areaExceedsIBC: true}, 'ad-1102-2').status, 'TRIGGERED');
  assert.equal(A({areaExceedsIBC: true, infillOrAppendage: true}, 'ad-1102-2').status, 'EXEMPT');
  assert.equal(A({additionIndependent: false}, 'ad-1103-2').status, 'TRIGGERED');
  assert.equal(A({additionIndependent: true}, 'ad-1103-2').status, 'NOT_TRIGGERED');
  assert.equal(evaluate({edition: '2021', addition: false}).additionProvisions.find(p => p.id === 'ad-1101-2').status, 'NOT_TRIGGERED');
});
test('Section 1204 historic relief only when historic and change of occupancy', () => {
  const r = evaluate({...EXAMPLE_INPUT, historic: true});
  assert.equal(r.historicProvisions[0].status, 'TRIGGERED');
  assert.equal(evaluate(EXAMPLE_INPUT).historicProvisions[0].status, 'NOT_TRIGGERED');
});

// ---- Chapter 7 and Chapter 9 Sections 901 to 904 ----
const L1 = (r, id) => r.level1Provisions.find(p => p.id === id);
const L3 = (r, id) => r.levelProvisions.find(p => p.id === id);
const lvl3 = (o = {}) => ({edition: '2021', alteration: true, levelTwoWork: true, levelTwoOnlyNonfixed: false, addition: false, repair: false, historic: false, workAreaSf: 8000, buildingAreaSf: 12000, occGroup: 'B', ...o});
test('Chapter 7 applies at every level; level 1 only does not trigger Chapter 8', () => {
  const r1 = evaluate({edition: '2021', alteration: true, levelTwoWork: false, addition: false, repair: false, historic: false, workAreaSf: 100, buildingAreaSf: 12000});
  assert.equal(L1(r1, 'l1-703-1').status, 'TRIGGERED');
  assert.equal(L1(evaluate(lvl2()), 'l1-703-1').status, 'TRIGGERED');
  assert.equal(L1(evaluate({edition: '2021', alteration: false}), 'l1-703-1').status, 'NOT_TRIGGERED');
});
test('702 window control devices: 36/24 in sill, 72 in drop, 75 ft exception', () => {
  const w = o => L1(evaluate(lvl2({occGroup: 'R-2', windowSashReplaced: true, window4inSphere: true, windowGradeDropIn: 73, windowSillIn: 35, ...o})), 'l1-702-window-control').status;
  assert.equal(w({}), 'TRIGGERED');
  assert.equal(w({windowSillIn: 36}), 'NOT_TRIGGERED');
  assert.equal(w({windowGradeDropIn: 72}), 'NOT_TRIGGERED');
  assert.equal(w({windowOver75ft: true}), 'EXEMPT');
  assert.equal(w({windowSashReplaced: false}), 'NOT_TRIGGERED');
  assert.equal(w({occGroup: 'R-3', ircDwelling: true, windowSillIn: 24}), 'NOT_TRIGGERED');
  assert.equal(w({occGroup: 'R-3', ircDwelling: true, windowSillIn: 23}), 'TRIGGERED');
});
test('Level 3 sections 901 to 904', () => {
  assert.equal(L3(evaluate(lvl3()), 'l3-901-2').status, 'TRIGGERED');
  assert.equal(L3(evaluate(lvl2()), 'l3-901-2').status, 'NOT_TRIGGERED');
  const b = o => L3(evaluate(lvl3({occGroup: 'I-1', boilerRoom: true, ...o})), 'l3-902-2').status;
  assert.equal(b({boilerSteamPsi: 16, boilerHotWaterPsi: 171, boilerBtuh: 400001, boilerRoomSprinklered: false}), 'TRIGGERED');
  assert.equal(b({boilerSteamPsi: 15}), 'EXEMPT');
  assert.equal(b({boilerBtuh: 400000}), 'EXEMPT');
  assert.equal(L3(evaluate(lvl3({occGroup: 'B', boilerRoom: true})), 'l3-902-2').status, 'NOT_TRIGGERED');
  const u = (g, n) => L3(evaluate(lvl3({occGroup: g, upholsteredAreaSf: n})), 'l3-904-1-3').status;
  assert.equal(u('F-1', 2500), 'NOT_TRIGGERED'); assert.equal(u('F-1', 2501), 'TRIGGERED');
  assert.equal(u('M', 5000), 'NOT_TRIGGERED'); assert.equal(u('M', 5001), 'TRIGGERED');
  assert.equal(u('S-1', 2501), 'TRIGGERED');
  assert.equal(L3(evaluate(lvl3({occGroup: 'B', ibcRequiresSprinklers: true, waterAdequate: true})), 'l3-904-1-4').status, 'TRIGGERED');
  assert.equal(L3(evaluate(lvl3({occGroup: 'B', ibcRequiresSprinklers: true, waterAdequate: false})), 'l3-904-1-4').status, 'NOT_TRIGGERED');
  assert.equal(L3(evaluate(lvl3({occGroup: 'E', classroomsUnder20000cf: true})), 'l3-903-4').status, 'TRIGGERED');
  assert.equal(L3(evaluate(lvl3({ibcRequiresAlarm: true})), 'l3-904-2-1').status, 'TRIGGERED');
});

test('Section 1203 historic fire safety relief (from ICC screenshots)', () => {
  const H = (o, id) => evaluate(lvl2({historic: true, ...o})).historicFireProvisions.find(p => p.id === id);
  assert.equal(H({}, 'hf-1203-3').status, 'TRIGGERED');
  assert.equal(evaluate(lvl2()).historicFireProvisions.find(p => p.id === 'hf-1203-3').status, 'NOT_TRIGGERED');
  assert.equal(H({occGroup: 'R-2', sprinklered: true}, 'hf-1203-4').status, 'TRIGGERED');
  assert.equal(H({occGroup: 'B', sprinklered: true}, 'hf-1203-4').status, 'NOT_TRIGGERED');
  assert.equal(H({stories: 3}, 'hf-1203-6').status, 'TRIGGERED');
  assert.equal(H({stories: 4}, 'hf-1203-6').status, 'NOT_TRIGGERED');
  assert.equal(H({historicCannotConformHazard: true}, 'hf-1203-12').status, 'TRIGGERED');
  assert.equal(H({historicCannotConformHazard: true, altLifeSafetyApproved: true}, 'hf-1203-12').status, 'EXEMPT');
});

test('Section 906.2 to 906.7 and 907.1 (from ICC screenshots)', () => {
  const S = (o, id) => L3(evaluate(lvl3(o)), id).status;
  assert.equal(S({substantialStructural: true}, 'l3-lateral'), 'TRIGGERED');
  assert.equal(S({substantialStructural: true, lowestStoryOnly: true}, 'l3-lateral'), 'EXEMPT');
  assert.equal(S({substantialStructural: true, groupRSmallLightFrame: true}, 'l3-lateral'), 'EXEMPT');
  assert.equal(S({substantialStructural: false}, 'l3-lateral'), 'NOT_TRIGGERED');
  assert.equal(S({sdc: 'F'}, 'l3-906-3'), 'TRIGGERED');
  assert.equal(S({sdc: 'E'}, 'l3-906-3'), 'NOT_TRIGGERED');
  assert.equal(S({sdc: 'C'}, 'l3-906-4'), 'NOT_TRIGGERED');
  assert.equal(S({sdc: 'D', concreteMasonryFlexibleDiaphragm: true}, 'l3-906-4'), 'TRIGGERED');
  assert.equal(S({sdc: 'D', concreteMasonryFlexibleDiaphragm: true, structEvalDemonstrates: true}, 'l3-906-4'), 'EXEMPT');
  assert.equal(S({sdc: 'C', urmBearingWalls: true}, 'l3-906-5'), 'TRIGGERED');
  assert.equal(S({sdc: 'B', urmBearingWalls: true}, 'l3-906-5'), 'NOT_TRIGGERED');
  assert.equal(S({sdc: 'C', urmParapets: true}, 'l3-906-6'), 'TRIGGERED');
  assert.equal(S({sdc: 'C', urmPartitions: true}, 'l3-906-7'), 'TRIGGERED');
  assert.equal(S({urmPartitions: true}, 'l3-906-7'), 'UNRESOLVED');
  assert.equal(S({}, 'l3-907-1'), 'TRIGGERED');
  assert.equal(S({}, 'l3-901-2'), 'TRIGGERED');
  assert.ok(evaluate({edition: '2021', sdc: 'G'}).errors.length);
});

test('substantial structural alteration: 30 percent of floor and roof area over 5 years (Chapter 2)', () => {
  const S = o => L3(evaluate(lvl3({totalFloorRoofAreaSf: 10000, ...o})), 'l3-lateral').status;
  assert.equal(S({gravityAlteredAreaSf: 3000}), 'NOT_TRIGGERED');
  assert.equal(S({gravityAlteredAreaSf: 3001}), 'TRIGGERED');
  assert.equal(S({gravityAlteredAreaSf: 3001, substantialStructural: false}), 'TRIGGERED');
  assert.equal(S({gravityAlteredAreaSf: 2000, substantialStructural: true}), 'NOT_TRIGGERED');
  assert.equal(S({substantialStructural: true}), 'TRIGGERED');
  assert.ok(evaluate(lvl3({gravityAlteredAreaSf: 20000, totalFloorRoofAreaSf: 10000})).errors.length);
});

test('Chapter 12: 1201.4 flood exception, 1205.1 structural exception, 1206.1 relocation, 1204.7 to 1204.14', () => {
  const base = {historic: true, floodSubstantial: true, historicRelocated: true};
  let r = evaluate({...base, historicStaysHistoric: false});
  const f = id => r.historicFireProvisions.find(p => p.id === id);
  assert.equal(f('hf-1201-4').status, 'TRIGGERED');
  assert.equal(f('hf-1206-1').status, 'TRIGGERED');
  r = evaluate({...base, historicStaysHistoric: true});
  assert.equal(f('hf-1201-4').status, 'EXEMPT');
  r = evaluate({historic: false, floodSubstantial: true});
  assert.notEqual(f('hf-1201-4').status, 'TRIGGERED');
  assert.ok(r.historicProvisions.some(p => p.id === 'hi-1204-14'));
  assert.ok(f('hf-1205-1'));
});

test('Chapter 4: substantial structural damage tests and repair provisions', () => {
  const g = (inp, id) => evaluate(inp).repairProvisions.find(p => p.id === id).status;
  const b = {repair: true, historic: false, structuralDamageRepair: true};
  assert.equal(g({...b, repairLateralLossPct: 33, repairGravityTribPct: 10, repairGravityLossPct: 10, repairGravityRemainPct: 90, repairSnowTribPct: 0, repairSnowLossPct: 0, repairSnowRemainPct: 100}, 'rp-405-2-1'), 'TRIGGERED');
  assert.equal(g({...b, repairLateralLossPct: 34, repairGravityTribPct: 10, repairGravityLossPct: 10, repairGravityRemainPct: 90, repairSnowTribPct: 0, repairSnowLossPct: 0, repairSnowRemainPct: 100}, 'rp-405-2-1'), 'NOT_TRIGGERED');
  // gravity test boundaries: >30 tributary, >20 loss, <75 remaining
  const gv = (t, l, r) => g({...b, repairLateralLossPct: 0, repairGravityTribPct: t, repairGravityLossPct: l, repairGravityRemainPct: r, repairSnowTribPct: 0, repairSnowLossPct: 0, repairSnowRemainPct: 100}, 'rp-405-2-4');
  assert.equal(gv(31, 21, 74), 'TRIGGERED');
  assert.equal(gv(30, 21, 74), 'NOT_TRIGGERED');
  assert.equal(gv(31, 20, 74), 'NOT_TRIGGERED');
  assert.equal(gv(31, 21, 75), 'NOT_TRIGGERED');
  // historic buildings only meet Chapter 12
  assert.equal(g({repair: true, historic: true}, 'rp-401-2'), 'NOT_TRIGGERED');
  assert.equal(g({repair: true, historic: false}, 'rp-401-2'), 'TRIGGERED');
  // water closet blowout exception
  assert.equal(g({repair: true, historic: false, repairWaterClosets: true, repairWCBlowout: true}, 'rp-408-2'), 'EXEMPT');
  // 405.2.3 exempt for SDC B, not earthquake
  assert.equal(g({...b, repairLateralLossPct: 40, sdc: 'B', damageFromEarthquake: false}, 'rp-405-2-3'), 'EXEMPT');
});

test('Chapter 8 screenshots: 803.2.5, R-2 fire escape alternative and Group S parking exception to 802.2.1', () => {
  const g = (inp, id) => L2(evaluate(lvl2(inp)), id).status;
  const b = {occGroup: 'B', sharedExitsOrOL30: true, ibcRequiresSprinklers: true, table903_2_11_6: true};
  assert.equal(g({...b, waterAdequate: true}, 'l2-803-2-5'), 'TRIGGERED');
  assert.equal(g({...b, waterAdequate: false}, 'l2-803-2-5'), 'NOT_TRIGGERED');
  assert.equal(g({...b, table903_2_11_6: false, waterAdequate: true}, 'l2-803-2-5'), 'NOT_TRIGGERED');
  const r2 = {occGroup: 'R-2', verticalOpening: true, openingStories: 4, unitsPerFloor: 4, sprinklered: false};
  assert.equal(g({...r2, r2SleepingFireEscape: true, fireAlarmThroughout: true}, 'l2-802-2-1'), 'EXEMPT');
  assert.notEqual(g({...r2, r2SleepingFireEscape: true, fireAlarmThroughout: false}, 'l2-802-2-1'), 'EXEMPT');
  assert.equal(g({occGroup: 'S-2', verticalOpening: true, openingStories: 6, openParkingGarage: true}, 'l2-802-2-1'), 'EXEMPT');
});

test('802.2.1 from ICC screenshots: Group H, R-1 alternative, open communicating area, Group F special purpose', () => {
  const g = o => L2(evaluate(lvl2({verticalOpening: true, ...o})), 'l2-802-2-1').status;
  assert.equal(g({occGroup: 'H', openingStories: 3, hManufacturing: true, hTwoRemoteExits: true}), 'EXEMPT');
  assert.notEqual(g({occGroup: 'H', openingStories: 4, hManufacturing: true, hTwoRemoteExits: true}), 'EXEMPT');
  const r1 = {occGroup: 'R-1', openingStories: 3, sprinklered: false, r1UnitsUnder25: true, r2SleepingFireEscape: true, r1CorridorSeparated: true, r1AlarmSupervised: true};
  assert.equal(g(r1), 'EXEMPT');
  assert.notEqual(g({...r1, r1AlarmSupervised: false}), 'EXEMPT');
  assert.notEqual(g({...r1, openingStories: 4}), 'EXEMPT');
  const oa = {occGroup: 'A-1', openingStories: 5, openAreaLowOrSprinklered: true, openAreaStreetFloor: true, openAreaUnobstructed: true, openAreaExitCapacity: true, openAreaHalfExitCapacity: true};
  assert.equal(g(oa), 'EXEMPT');
  assert.notEqual(g({...oa, openAreaStreetFloor: false}), 'EXEMPT');
  assert.equal(g({occGroup: 'B', openingStories: 6, openingMainFloorMezzanine: true}), 'EXEMPT');
  assert.equal(g({occGroup: 'F-1', openingStories: 6, fSpecialPurposeStair: true}), 'EXEMPT');
});

test('808.1 medical gas: triggers only for an added portion at Level 2', () => {
  const m = o => L2(evaluate(lvl2(o)), 'l2-808-1').status;
  assert.equal(m({medicalGasAdded: true}), 'TRIGGERED');
  assert.equal(m({medicalGasAdded: false}), 'NOT_TRIGGERED');
  assert.equal(m({}), 'UNRESOLVED');
});

test('Chapter 11 additions: 1101.4, 1102.1, 1103.2 exceptions, 1103.3 flood kinds', () => {
  const A = (o, id) => evaluate({edition: '2021', addition: true, alteration: false, repair: false, historic: false, occGroup: 'E', ...o}).additionProvisions.find(p => p.id === id).status;
  assert.equal(A({additionClassroomsSmall: true}, 'ad-1101-4'), 'TRIGGERED');
  assert.equal(A({additionClassroomsSmall: false}, 'ad-1101-4'), 'NOT_TRIGGERED');
  assert.equal(A({heightExceedsIBC: true}, 'ad-1102-1'), 'TRIGGERED');
  assert.equal(A({additionIndependent: false, existingLateralDCWithin10: true}, 'ad-1103-2'), 'EXEMPT');
  assert.equal(A({additionIndependent: false, smallResidentialLightFrame: true}, 'ad-1103-2'), 'EXEMPT');
  const fl = o => A({floodAdditionArea: true, ...o}, 'ad-1103-3');
  assert.equal(fl({floodAdditionKind: 'Vertical addition', floodAdditionSubstantial: false}), 'NOT_TRIGGERED');
  assert.equal(fl({floodAdditionKind: 'Vertical addition', floodAdditionSubstantial: true}), 'TRIGGERED');
  assert.equal(fl({floodAdditionKind: 'Horizontal addition, not interconnected', floodAdditionSubstantial: false}), 'TRIGGERED');
  assert.equal(fl({floodAdditionKind: 'Vertical addition'}), 'UNRESOLVED');
  assert.equal(A({floodAdditionArea: false}, 'ad-1103-3'), 'NOT_TRIGGERED');
});

test('Chapter 7 screenshots: 702.7, 705.x, 706.x, 707.1, 708.1', () => {
  const b = o => evaluate(lvl2(o));
  assert.equal(L1(b({}), 'l1-702-7').status, 'TRIGGERED');
  assert.equal(L1(b({}), 'l1-708-1').status, 'TRIGGERED');
  assert.equal(L1(evaluate({edition: '2021', alteration: false}), 'l1-708-1').status, 'NOT_TRIGGERED');
  assert.equal(L1(b({reroofing: true}), 'l1-705-4').status, 'TRIGGERED');
  assert.equal(L1(b({reroofing: true, recoverOverWoodShake: true, recoverConcealedSpace: true}), 'l1-705-3').status, 'TRIGGERED');
  assert.equal(L1(b({reroofing: true, recoverOverWoodShake: true, recoverConcealedSpace: false}), 'l1-705-3').status, 'NOT_TRIGGERED');
  assert.equal(L1(b({gravityLoadIncrease5: true}), 'l1-706-2').status, 'TRIGGERED');
  assert.equal(L1(b({gravityLoadIncrease5: true, gravitySecondLayer3psf: true}), 'l1-706-2').status, 'EXEMPT');
  assert.equal(L1(b({}), 'l1-706-2').status, 'UNRESOLVED');
  const p = o => L1(b({reroofing: true, reroofPermitOver25: true, sdcDEF: true, unreinforcedMasonryParapets: true, ...o}), 'l1-706-3-1').status;
  assert.equal(p({}), 'TRIGGERED');
  assert.equal(p({parapetEvalComplies: true}), 'EXEMPT');
  assert.equal(p({sdcDEF: false}), 'NOT_TRIGGERED');
  const w = o => L1(b({reroofing: true, roofCoveringRemovedOver50: true, vultOver130: true, ...o}), 'l1-706-3-2').status;
  assert.equal(w({}), 'TRIGGERED');
  assert.equal(w({windASCE788: true}), 'EXEMPT');
  assert.equal(w({vultOver130: false}), 'NOT_TRIGGERED');
  assert.equal(L1(b({electricalAltered: true}), 'l1-707-1').status, 'TRIGGERED');
  assert.equal(L1(b({electricalAltered: false}), 'l1-707-1').status, 'NOT_TRIGGERED');
});
