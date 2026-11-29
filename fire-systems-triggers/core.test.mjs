import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, RULES, FIELDS, questions} from './core.mjs';
const run = (fireAreas, building = {}, edition) => evaluate({fireAreas, building, edition});
const st = (out, id, who) => { const r = out.results.filter(x => x.id === id && (!who || x.applies === who)); assert.ok(r.length, `no result for ${id}`); return r[0].status; };
const B0 = {storiesAboveGradePlane_b: 1, sprinkler9033: false, sprinkler9033any: false, waterflowNotification: false, highRiseException: 'none'};

test('A-2 903.2.1.2 thresholds (hand-derived: >5,000 sf, OL >=100, not on exit level)', () => {
  const mk = (a, ol, ex) => run([{group: 'A-2', areaSf: a, occupantLoad: ol, onExitDischargeLevel: ex}], B0);
  assert.equal(st(mk(5000, 99, true), '903.2.1.2'), 'NOT_TRIGGERED');
  assert.equal(st(mk(5001, 99, true), '903.2.1.2'), 'TRIGGERED');
  assert.equal(st(mk(4000, 100, true), '903.2.1.2'), 'TRIGGERED');
  assert.equal(st(mk(4000, 90, false), '903.2.1.2'), 'TRIGGERED');
});
test('unknown is never false: missing facts give UNRESOLVED, a known trigger still stands', () => {
  assert.equal(st(run([{group: 'A-2', areaSf: 4000, occupantLoad: 90}], B0), '903.2.1.2'), 'UNRESOLVED');
  assert.equal(st(run([{group: 'A-2', areaSf: 6000}], B0), '903.2.1.2'), 'TRIGGERED');
  const o = run([{group: 'A-2', areaSf: 4000, occupantLoad: 90}], B0);
  assert.equal(o.summary.sprinkler.status, 'UNRESOLVED');
  assert.ok(o.results.find(x => x.id === '903.2.1.2').missing.includes('onExitDischargeLevel'));
});
test('blank strings and NaN are unknown, 0 is a real zero', () => {
  assert.equal(st(run([{group: 'A-2', areaSf: '', occupantLoad: 90, onExitDischargeLevel: true}], B0), '903.2.1.2'), 'UNRESOLVED');
  assert.equal(st(run([{group: 'A-2', areaSf: 0, occupantLoad: 90, onExitDischargeLevel: true}], B0), '903.2.1.2'), 'NOT_TRIGGERED');
});
test('A-1 occupant load 300 and multitheater', () => {
  assert.equal(st(run([{group: 'A-1', areaSf: 5000, occupantLoad: 300, onExitDischargeLevel: true, multitheater: false}], B0), '903.2.1.1'), 'TRIGGERED');
  assert.equal(st(run([{group: 'A-1', areaSf: 5000, occupantLoad: 200, onExitDischargeLevel: true, multitheater: true}], B0), '903.2.1.1'), 'TRIGGERED');
});
test('Group M: 12,000 sf, 3 stories and combined 24,000 sf', () => {
  const m = a => ({group: 'M', areaSf: a, storiesAboveGradePlane: 2, occupantLoad: 100});
  assert.equal(st(run([m(12000)], {...B0, storiesAboveGradePlane_b: 2}), '903.2.7'), 'NOT_TRIGGERED');
  assert.equal(st(run([m(12001)], B0), '903.2.7'), 'TRIGGERED');
  assert.equal(st(run([m(8000), m(8000), m(8001)], B0), '903.2.7', 'Fire area 1'), 'TRIGGERED'); // combined 24,001
  assert.equal(st(run([m(8000), m(8000), m(8000)], B0), '903.2.7', 'Fire area 1'), 'NOT_TRIGGERED'); // combined exactly 24,000
  assert.equal(st(run([{group: 'M', areaSf: 5000, storiesAboveGradePlane: 4}], B0), '903.2.7'), 'TRIGGERED');
});
test('combined area is unresolved when one M fire area has no area', () => {
  assert.equal(st(run([{group: 'M', areaSf: 5000, storiesAboveGradePlane: 1}, {group: 'M', storiesAboveGradePlane: 1}], B0), '903.2.7', 'Fire area 1'), 'UNRESOLVED');
});
test('Group E sprinkler and alarm exceptions', () => {
  const e = (ol, extra = {}) => run([{group: 'E', areaSf: 5000, occupantLoad: ol, onExitDischargeLevel: true, ...extra}], B0);
  assert.equal(st(e(299), '903.2.3'), 'NOT_TRIGGERED');
  assert.equal(st(e(300), '903.2.3'), 'TRIGGERED');
  assert.equal(st(e(40), '907.2.3'), 'EXEMPT');          // OL 50 or less: no manual system
  assert.equal(st(e(50), '907.2.3'), 'EXEMPT');
  assert.equal(st(e(80), '907.2.3'), 'TRIGGERED');
  const r = e(80).results.find(x => x.id === '907.2.3');
  assert.ok(r.exceptions.find(x => x.effect === 'relax' && x.state === true)); // voice alarm relaxed at OL 100 or less
  assert.ok(!e(120).results.find(x => x.id === '907.2.3').exceptions.find(x => x.effect === 'relax' && x.state === true));
});
test('E below exit level with exterior doors: still triggered, relaxation reported', () => {
  const o = run([{group: 'E', areaSf: 5000, occupantLoad: 100, onExitDischargeLevel: false, everyClassroomExteriorDoor: true}], B0);
  const r = o.results.find(x => x.id === '903.2.3');
  assert.equal(r.status, 'TRIGGERED'); assert.ok(r.exceptions.some(x => x.state === true && x.effect === 'relax'));
});
test('Group R, I and H always trigger sprinklers', () => {
  const o = run([{group: 'R-2'}, {group: 'I-2'}, {group: 'H-3'}], B0);
  assert.equal(st(o, '903.2.8'), 'TRIGGERED'); assert.equal(st(o, '903.2.6'), 'TRIGGERED'); assert.equal(st(o, '903.2.5.1'), 'TRIGGERED');
});
test('I-4 day care exemption and I-1 Condition 1 relaxation', () => {
  assert.equal(st(run([{group: 'I-4', dayCareOnExit: true, everyCareRoomExteriorDoor: true}], B0), '903.2.6'), 'EXEMPT');
  assert.equal(st(run([{group: 'I-4', dayCareOnExit: true, everyCareRoomExteriorDoor: false}], B0), '903.2.6'), 'TRIGGERED');
  const r = run([{group: 'I-1', condition: '1'}], B0).results.find(x => x.id === '903.2.6');
  assert.ok(r.exceptions.find(x => x.n === '1').state === true);
});
test('R-2 alarm 907.2.9.1: 16 vs 17 units, exceptions', () => {
  const r2 = (n, extra = {}) => ({group: 'R-2', unitCount: n, unitsFarAboveExit: false, unitsBelowExit: false, unitsSeparatedDirectExit: false, noInteriorCorridorsDirectExit: false, ...extra});
  const b = {...B0, storiesAboveGradePlane_b: 3};
  assert.equal(st(run([r2(16)], b), '907.2.9.1'), 'NOT_TRIGGERED');
  assert.equal(st(run([r2(17)], b), '907.2.9.1'), 'TRIGGERED');
  assert.equal(st(run([r2(16, {unitsFarAboveExit: true})], b), '907.2.9.1'), 'TRIGGERED');
  assert.equal(st(run([r2(17, {unitsSeparatedDirectExit: true})], {...B0, storiesAboveGradePlane_b: 2}), '907.2.9.1'), 'EXEMPT');
  assert.equal(st(run([r2(17, {unitsSeparatedDirectExit: true})], {...B0, storiesAboveGradePlane_b: 3}), '907.2.9.1'), 'TRIGGERED'); // exception 1 limited to two stories
  const o = run([r2(20)], {...b, sprinkler9033: true, sprinkler9033any: true, waterflowNotification: true});
  assert.ok(o.results.find(x => x.id === '907.2.9.1').exceptions.find(x => x.n === '2').state === true);
});
test('pending exception is listed, not assumed', () => {
  const o = run([{group: 'R-2', unitCount: 20}], {storiesAboveGradePlane_b: 3});
  const r = o.results.find(x => x.id === '907.2.9.1');
  assert.equal(r.status, 'TRIGGERED'); assert.ok(r.pendingExceptions.length >= 1);
});
test('S-2 parking: enclosed 12,000, open 48,000, beneath R-3', () => {
  const p = (type, a, extra = {}) => run([{group: 'S-2', parkingType: type, areaSf: a, beneathOtherGroups: false, beneathR3: false, ...extra}], B0);
  assert.equal(st(p('enclosed', 12000), '903.2.10'), 'NOT_TRIGGERED');
  assert.equal(st(p('enclosed', 12001), '903.2.10'), 'TRIGGERED');
  assert.equal(st(p('open', 48000), '903.2.10'), 'NOT_TRIGGERED');
  assert.equal(st(p('open', 48001), '903.2.10'), 'TRIGGERED');
  assert.equal(st(p('enclosed', 5000, {beneathOtherGroups: true, beneathR3: true}), '903.2.10'), 'EXEMPT');
  assert.equal(st(p('enclosed', 5000, {beneathOtherGroups: true, beneathR3: false}), '903.2.10'), 'TRIGGERED');
});
test('S-1: 12,000 sf, commercial vehicles 5,000, lithium vehicles 500', () => {
  const s = x => run([{group: 'S-1', areaSf: 6000, storiesAboveGradePlane: 1, commercialVehicles: false, liVehicles: false, ...x}], B0);
  assert.equal(st(s({}), '903.2.9'), 'NOT_TRIGGERED');
  assert.equal(st(s({commercialVehicles: true}), '903.2.9'), 'TRIGGERED');
  assert.equal(st(s({areaSf: 500, liVehicles: true}), '903.2.9'), 'NOT_TRIGGERED');
  assert.equal(st(s({areaSf: 501, liVehicles: true}), '903.2.9'), 'TRIGGERED');
});
test('repair garage 903.2.9.1 uses story count and 10,000 / 12,000 split', () => {
  const g = (a, stories) => run([{group: 'S-1', repairGarage: true, areaSf: a, repairGarageBasement: false, commercialVehicles: false, liVehicles: false, storiesAboveGradePlane: 1}], {...B0, storiesInclBasements: stories});
  assert.equal(st(g(11000, 2), '903.2.9.1'), 'TRIGGERED');
  assert.equal(st(g(11000, 1), '903.2.9.1'), 'NOT_TRIGGERED');
  assert.equal(st(g(12001, 1), '903.2.9.1'), 'TRIGGERED');
});
test('55 ft rule and F-2 exception', () => {
  const f = (ft, g = 'B') => run([{group: g}], {...B0, highestOL30FloorFt: ft});
  assert.equal(st(f(54), '903.2.11.3'), 'NOT_TRIGGERED');
  assert.equal(st(f(55), '903.2.11.3'), 'TRIGGERED');
  assert.equal(st(f(80, 'F-2'), '903.2.11.3'), 'EXEMPT');
});
test('high-rise 907.2.13: more than 75 ft; exception categories', () => {
  assert.equal(st(run([{group: 'B'}], {...B0, highestOccupiedFloorFt: 75}), '907.2.13'), 'NOT_TRIGGERED');
  assert.equal(st(run([{group: 'B'}], {...B0, highestOccupiedFloorFt: 76}), '907.2.13'), 'TRIGGERED');
  assert.equal(st(run([{group: 'B'}], {...B0, highestOccupiedFloorFt: 200, highRiseException: 'open parking garage'}), '907.2.13'), 'EXEMPT');
});
test('Group A alarm: OL 300, above/below 100, sprinkler + waterflow relaxation, 1,000 voice', () => {
  const a = (ol, ab, b = B0) => run([{group: 'A-3', occupantLoad: ol, occupantLoadAboveBelowExit: ab, areaSf: 1000, onExitDischargeLevel: true}], b);
  assert.equal(st(a(299, 100), '907.2.1'), 'NOT_TRIGGERED');
  assert.equal(st(a(300, 0), '907.2.1'), 'TRIGGERED');
  assert.equal(st(a(100, 101), '907.2.1'), 'TRIGGERED');
  assert.equal(st(a(999, 0), '907.2.1.1'), 'NOT_TRIGGERED');
  assert.equal(st(a(1000, 0), '907.2.1.1'), 'TRIGGERED');
  const o = a(300, 0, {...B0, sprinkler9033: true, waterflowNotification: true});
  assert.ok(o.results.find(x => x.id === '907.2.1').exceptions.find(x => x.n === '1').state === true);
});
test('Group B alarm combines B occupant loads across fire areas', () => {
  const b = (x, y) => run([{group: 'B', occupantLoad: x, occupantLoadAboveBelowExit: 0, ambulatoryCare: false}, {group: 'B', occupantLoad: y, occupantLoadAboveBelowExit: 0, ambulatoryCare: false}], B0);
  assert.equal(st(b(250, 249), '907.2.2', 'Fire area 1'), 'NOT_TRIGGERED');
  assert.equal(st(b(250, 250), '907.2.2', 'Fire area 1'), 'TRIGGERED');
});
test('A-group fire areas sharing exits: 903.2.1.7 combined 300', () => {
  const a = (x, y) => run([{group: 'A-3', occupantLoad: x, areaSf: 100, onExitDischargeLevel: true, sharesExitComponents: true}, {group: 'A-4', occupantLoad: y, areaSf: 100, onExitDischargeLevel: true, sharesExitComponents: true}], B0);
  assert.equal(st(a(150, 150), '903.2.1.7'), 'TRIGGERED');
  assert.equal(st(a(150, 149), '903.2.1.7'), 'NOT_TRIGGERED');
  assert.ok(!run([{group: 'B'}], B0).results.some(x => x.id === '903.2.1.7'));
});
test('F-1 and F alarm: stories, combined area, lithium', () => {
  assert.equal(st(run([{group: 'F-1', areaSf: 8000, storiesAboveGradePlane: 4, lithiumBatteryMfg: false, lithiumProductMfg: false}], B0), '903.2.4'), 'TRIGGERED');
  assert.equal(st(run([{group: 'F-1', areaSf: 1000, storiesAboveGradePlane: 1, lithiumBatteryMfg: true, lithiumProductMfg: false}], B0), '903.2.4'), 'TRIGGERED');
  const f = (stories, load) => run([{group: 'F-2', occupantLoadAboveBelowExit: load}], {...B0, storiesAboveGradePlane_b: stories});
  assert.equal(st(f(1, 600), '907.2.4'), 'NOT_TRIGGERED');
  assert.equal(st(f(2, 500), '907.2.4'), 'TRIGGERED');
  assert.equal(st(f(2, 499), '907.2.4'), 'NOT_TRIGGERED');
});
test('chutes, hazardous exhaust exception at 10 in', () => {
  assert.equal(st(run([{group: 'B'}], {...B0, chutes: true}), '903.2.11.2'), 'TRIGGERED');
  assert.equal(st(run([{group: 'B'}], {...B0, hazardousExhaustDucts: true, largestDuctDiameterIn: 9}), '903.2.11.4'), 'EXEMPT');
  assert.equal(st(run([{group: 'B'}], {...B0, hazardousExhaustDucts: true, largestDuctDiameterIn: 10}), '903.2.11.4'), 'TRIGGERED');
});
test('summary: NOT_REQUIRED only when everything is resolved', () => {
  const o = run([{group: 'B', areaSf: 2000, occupantLoad: 20, occupantLoadAboveBelowExit: 0, ambulatoryCare: false, lithiumLab: false, storyFloorAreaSf: 2000, storyOpeningsComply: true, tireStorageCuFt: 0, pyroxylinLb: 0, incapableCount: 0, incapableNotOnExit: 0}], {...B0, highestOL30FloorFt: 10, highestOccupiedFloorFt: 10});
  assert.equal(o.summary.sprinkler.status, 'UNRESOLVED'); // building-level questions (chutes, ducts, kitchens) still unanswered
  assert.ok(o.summary.sprinkler.unresolved.length > 0);
});
test('no-AI guarantee: no network or dynamic code in the engine files', async () => {
  const {readFileSync} = await import('node:fs');
  for (const f of ['core.mjs', 'rules.mjs', 'app.mjs']) { let t; try { t = readFileSync(new URL('./' + f, import.meta.url), 'utf8'); } catch { continue; } assert.ok(!/fetch\(|XMLHttpRequest|eval\(|new Function|WebSocket/.test(t), f); }
});
test('audit: every rule has id, kind, section-like id, conditions, and known field names', () => {
  const ids = new Set();
  for (const r of RULES) {
    assert.ok(/^90[37]\.2/.test(r.id)); assert.ok(!ids.has(r.id), 'duplicate ' + r.id); ids.add(r.id);
    assert.ok((r.any || r.all).length > 0);
    for (const k of r.needs || []) assert.ok(FIELDS[k], `${r.id}: unknown field ${k}`);
  }
  assert.ok(RULES.filter(r => r.kind === 'sprinkler').length >= 35 && RULES.filter(r => r.kind === 'alarm').length >= 30);
});
test('questions(): asks group-specific fields only', () => {
  const q = questions([{group: 'E'}, {group: 'R-2'}]);
  const e = q.fireArea.find(x => x.index === 0).keys, r = q.fireArea.find(x => x.index === 1).keys;
  assert.ok(e.includes('everyClassroomExteriorDoor') && !e.includes('unitCount'));
  assert.ok(r.includes('unitCount') && !r.includes('everyClassroomExteriorDoor'));
  assert.ok(q.building.includes('sprinkler9033any'));
});

test('editions: 2021 and 2024 agree on the shared rules (same vectors, both editions)', () => {
  const fas = [{group: 'A-2', areaSf: 5001, occupantLoad: 50, onExitDischargeLevel: true}, {group: 'M', areaSf: 13000, storiesAboveGradePlane: 1, occupantLoad: 600, occupantLoadAboveBelowExit: 0}, {group: 'R-2', unitCount: 17}];
  const o21 = run(fas, B0, '2021'), o24 = run(fas, B0, '2024');
  assert.equal(o21.edition, '2021'); assert.equal(o24.edition, '2024');
  for (const id of ['903.2.1.2', '903.2.7', '903.2.8', '907.2.9.1']) assert.equal(st(o21, id), st(o24, id), id);
});
test('2021 has no lithium-battery rules or conditions; 2024 does', () => {
  const f1 = {group: 'F-1', areaSf: 1000, storiesAboveGradePlane: 1, lithiumBatteryMfg: true, lithiumProductMfg: true};
  assert.equal(st(run([f1], B0, '2021'), '903.2.4'), 'NOT_TRIGGERED');
  assert.equal(st(run([f1], B0, '2024'), '903.2.4'), 'TRIGGERED');
  const o21 = run([{group: 'S-1', areaSf: 600, storiesAboveGradePlane: 1, commercialVehicles: false, liVehicles: true}], B0, '2021');
  assert.equal(st(o21, '903.2.9'), 'NOT_TRIGGERED');
  for (const id of ['903.2.2.2', '903.2.7.3', '907.2.2.2', '907.2.4.1', '907.2.7.2', '907.2.10.2']) {
    assert.ok(!run([{group: 'B', lithiumLab: true}, {group: 'F-1'}, {group: 'M'}, {group: 'S-1'}], B0, '2021').results.some(x => x.id === id), '2021 should not have ' + id);
    assert.ok(run([{group: 'B', lithiumLab: true}, {group: 'F-1'}, {group: 'M'}, {group: 'S-1'}], B0, '2024').results.some(x => x.id === id), '2024 should have ' + id);
  }
});
test('2021 section numbers differ where the code renumbered (ambulatory care, M and S alarms)', () => {
  const amb = {group: 'B', ambulatoryCare: true, incapableCount: 4, incapableNotOnExit: 0};
  assert.equal(st(run([amb], B0, '2021'), '903.2.2'), 'TRIGGERED');
  assert.equal(st(run([amb], B0, '2024'), '903.2.2.1'), 'TRIGGERED');
  assert.ok(run([{group: 'M', occupantLoad: 600, occupantLoadAboveBelowExit: 0}], B0, '2021').results.some(x => x.id === '907.2.7'));
  assert.ok(run([{group: 'S-1', publicOrSelfStorage: true}], {...B0, storiesAboveGradePlane_b: 3}, '2021').results.some(x => x.id === '907.2.10'));
});
test('questions() hides lithium questions for 2021 only', () => {
  const k = ed => questions([{group: 'B'}, {group: 'F-1'}], ed).fireArea.flatMap(x => x.keys);
  assert.ok(!k('2021').includes('lithiumLab') && !k('2021').includes('lithiumBatteryMfg'));
  assert.ok(k('2024').includes('lithiumLab') && k('2024').includes('lithiumBatteryMfg'));
});
test('unknown edition is an error, never a silent fallback', () => {
  const o = evaluate({edition: '2018', fireAreas: [{group: 'B'}], building: {}});
  assert.ok(o.errors.length && o.results.length === 0);
});
