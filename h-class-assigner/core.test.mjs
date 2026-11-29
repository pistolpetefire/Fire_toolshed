import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {assess, mapHazard, convertQuantity, rowsFromAssessor, validateInput} from './core.mjs';
const engine = createRequire(import.meta.url)('../maq-control-area/assets/maq-engine.js');

// Expected values are derived by hand from the engine's documented table values and notes
// (e.g. flammable liquid IB/IC storage 120 gal with notes d and e; story A1 = 100%, A4 = 12.5%).
// They confirm this tool wires the engine correctly; they do not independently verify the engine against the adopted code.
const base = (materials, over = {}) => ({project: {name: 'T', edition: '2021', sprinklered: true, ...over.project}, areas: [{id: 'A', name: 'Room 1', story: 'A1', materials, ...over.area}], ...over.top});
const ib = (storage, extra = {}) => ({key: 'fl-IBIC', name: 'Solvent', storage, closed: 0, open: 0, ...extra});

test('sprinklered IB/IC: 200 gal storage is within the 240 gal limit', () => {
  const r = assess(engine, base([ib(200)]));
  assert.equal(r.areas[0].status, 'WITHIN MAQ');
  assert.deepEqual(r.areas[0].decision.groups, []);
});
test('300 gal exceeds 240 gal; closed containers only gives H-3, open use gives H-2', () => {
  assert.deepEqual(assess(engine, base([ib(300)])).areas[0].decision.groups, ['H-3']);
  const open = assess(engine, base([ib(300, {open: 5})])).areas[0];
  assert.equal(open.status, 'GROUP H TRIGGERED');
  assert.deepEqual(open.decision.groups, ['H-2']); // 305 gal aggregate also exceeds the storage limit (note b)
});
test('not sprinklered: 130 gal exceeds 120; sprinklers or cabinets would fix it', () => {
  const r = assess(engine, base([ib(130)], {project: {sprinklered: false}})).areas[0];
  assert.equal(r.status, 'GROUP H TRIGGERED');
  const ids = Object.fromEntries(r.scenarios.map(s => [s.id, s.passes]));
  assert.equal(ids.sprinkler, true); assert.equal(ids.cabinets, true); assert.equal(ids.both, true);
  assert.ok(r.scenarios.some(s => s.id === 'reduce') && r.scenarios.some(s => s.id === 'split'));
});
test('health hazard above MAQ is H-4', () => {
  assert.deepEqual(assess(engine, base([{key: 'cor-l', name: 'Acid', storage: 1200, closed: 0, open: 0}])).areas[0].decision.groups, ['H-4']);
  assert.equal(assess(engine, base([{key: 'cor-l', name: 'Acid', storage: 600, closed: 0, open: 0}])).areas[0].status, 'WITHIN MAQ');
});
test('story percentage applies: A4 limits are 12.5% (240 -> 30 gal)', () => {
  const area = {story: 'A4'};
  assert.equal(assess(engine, base([ib(31)], {area})).areas[0].status, 'GROUP H TRIGGERED');
  assert.equal(assess(engine, base([ib(30)], {area})).areas[0].status, 'WITHIN MAQ');
});
test('unknown is never zero: blank quantities leave the area UNRESOLVED, but a real exceedance still triggers', () => {
  const unk = assess(engine, base([{key: 'fl-IBIC', name: 'Solvent', storage: 10, closed: null, open: null}])).areas[0];
  assert.equal(unk.status, 'UNRESOLVED'); assert.equal(unk.unresolved.length, 2);
  const trig = assess(engine, base([ib(300), {key: 'ox-2', name: 'Oxidizer', storage: null, closed: null, open: null}])).areas[0];
  assert.equal(trig.status, 'GROUP H TRIGGERED');
});
test('too many control areas on a story is reported by the engine', () => {
  const input = base([ib(10)]); input.areas = ['A', 'B', 'C'].map(id => ({id, name: id, story: 'A4', materials: [ib(10)]}));
  assert.ok(assess(engine, input).areas[0].errors.some(e => /maximum of 2/.test(e)));
});
test('more than one Group H is listed, with no controlling group chosen', () => {
  const r = assess(engine, base([ib(300), {key: 'cor-l', name: 'Acid', storage: 1200, closed: 0, open: 0}]));
  assert.deepEqual(r.summary.groupsTriggered, ['H-3', 'H-4']);
  assert.match(r.summary.note, /does not choose a controlling group/);
});
test('inputs are validated', () => {
  assert.throws(() => validateInput(engine, base([ib(-1)])), /0 or more/);
  assert.throws(() => validateInput(engine, base([{key: 'fg-gas-low', storage: 1}])), /only in the 2024 tables/);
  assert.throws(() => validateInput(engine, base([{key: 'nope', storage: 1}])), /unknown material key/);
  assert.throws(() => validateInput(engine, base([ib(1)], {project: {edition: '2018'}})), /edition/);
});
test('hazard text maps to table rows, and ambiguity is surfaced, not guessed', () => {
  assert.equal(mapHazard({type: 'Flammable liquid', classification: 'Class IB'}).key, 'fl-IBIC');
  assert.equal(mapHazard({type: 'Flammable liquid', classification: 'Class IA'}).key, 'fl-IA');
  assert.equal(mapHazard({type: 'Combustible liquid', classification: 'Class IIIA'}).key, 'cl-IIIA');
  assert.equal(mapHazard({type: 'Corrosive', classification: 'Category 1'}, 'Liquid').key, 'cor-l');
  assert.equal(mapHazard({type: 'Highly toxic'}, 'Solid').key, 'ht-s');
  assert.equal(mapHazard({type: 'Oxidizer', classification: 'Class 4'}, 'Liquid').key, 'ox-4-l');
  const gas = mapHazard({type: 'Flammable gas'}, 'Gas'); assert.equal(gas.key, 'fg-gas-high'); assert.equal(gas.status, 'assumed');
  assert.equal(mapHazard({type: 'Flammable liquid'}).key, null);
  assert.equal(mapHazard({type: 'Oxidizer', classification: 'Class 4'}).key, null);
  assert.equal(mapHazard({type: 'No applicable code hazard identified'}).key, null);
});
test('units convert within a family only; no density is assumed', () => {
  assert.ok(Math.abs(convertQuantity(100, 'L', 'gal').value - 26.4172) < 1e-3);
  assert.equal(convertQuantity(10, 'kg', 'lb').value.toFixed(2), '22.05');
  assert.equal(convertQuantity(50, 'kg', 'gal').value, undefined);
  assert.equal(convertQuantity(null, 'gal', 'gal').value, null);
  assert.equal(convertQuantity(5, 'barrels', 'gal').value, undefined);
});
test('Assessor import groups by location, skips no-hazard materials and flags unmapped rows', () => {
  const a = {materials: [
    {id: 'M1', name: 'Acetone', location: 'Room 101', physicalState: 'Liquid', storage: 50, closedUse: 0, openUse: 0, unit: 'gal', cabinet: false, hazards: [{type: 'Flammable liquid', classification: 'Class IB'}, {type: 'Flammable liquid', classification: 'Class IC'}]},
    {id: 'M2', name: 'Water', location: 'Room 101', hazards: [{type: 'No applicable code hazard identified'}]},
    {id: 'M3', name: 'Mystery', location: '', physicalState: 'Liquid', hazards: [{type: 'Flammable liquid', classification: ''}]}]};
  const {rows, skipped} = rowsFromAssessor(engine, a, {edition: '2021'});
  assert.equal(skipped.length, 1);
  assert.equal(rows.filter(r => r.key === 'fl-IBIC').length, 1, 'IB and IC rows map to the same table row and are counted once');
  assert.ok(rows.some(r => r.skip && /Duplicate/.test(r.skip)));
  assert.ok(rows.find(r => r.name === 'Mystery').skip);
  assert.equal(rows.find(r => r.name === 'Mystery').area, 'Unassigned location');
});

test('an unresolved area never claims Group H is avoided', () => {
  const r = assess(engine, base([{key: 'fl-IBIC', name: 'Solvent', storage: 10, closed: null, open: null}])).areas[0];
  assert.equal(r.status, 'UNRESOLVED');
  assert.equal(r.decision.hRequired, null);
  assert.doesNotMatch(r.decision.text, /not required/i);
  assert.match(r.decision.text, /not a conclusion/);
  assert.equal(assess(engine, {...base([]), areas: [{id: 'A', name: 'Empty', story: 'A1', materials: []}]}).areas[0].status, 'UNRESOLVED');
});
test('a fully known area within MAQ is the only case that says so', () => {
  const r = assess(engine, base([ib(100)])).areas[0];
  assert.equal(r.status, 'WITHIN MAQ'); assert.match(r.decision.text, /Group H not required/);
});
