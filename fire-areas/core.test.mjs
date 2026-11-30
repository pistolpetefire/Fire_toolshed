import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, EXAMPLE_INPUT, requiredHours, tableGroup, toTriggerInput, zonesFromRooms, TABLE_707_3_10} from './core.mjs';
const z = (name, group, areaSf) => ({name, group, areaSf});
const run = (zones, boundaries, o = {}) => evaluate({edition: '2024', boundariesComplete: true, zones, boundaries, ...o});
test('no edition: nothing evaluated; bad input is an error', () => {
  assert.ok(evaluate({zones: [z('a', 'B', 1)]}).message); assert.ok(evaluate({edition: '2018'}).errors.length);
  assert.ok(run([z('a', 'B', -1)], []).errors.length); assert.ok(run([z('a', 'B', 1), z('a', 'B', 1)], []).errors.length); assert.ok(run([z('a', 'B', 1)], [{a: 'a', b: 'x', hours: 1}]).errors.length);
});
test('Table 707.3.10 ratings: H-1/H-2 4, F-1/H-3/S-1 3, A B E F-2 H-4 H-5 I M R S-2 2, U 1', () => {
  for (const [g, h] of [['H-1', 4], ['H-2', 4], ['F-1', 3], ['H-3', 3], ['S-1', 3], ['A-2', 2], ['B', 2], ['E', 2], ['F-2', 2], ['H-4', 2], ['H-5', 2], ['I-2', 2], ['M', 2], ['R-2', 2], ['S-2', 2], ['U', 1]]) assert.equal(requiredHours(g), h, g);
  assert.equal(requiredHours('F'), null); assert.equal(requiredHours('X'), null); assert.equal(TABLE_707_3_10.length, 4);
  assert.equal(tableGroup('Group A-3'), 'A'); assert.equal(tableGroup('s2'), 'S-2');
});
test('two S-1 zones: 3 hours separates, 2 hours does not', () => {
  assert.equal(run([z('a', 'S-1', 5000), z('b', 'S-1', 5000)], [{a: 'a', b: 'b', hours: 3}]).fireAreas.length, 2);
  const r = run([z('a', 'S-1', 5000), z('b', 'S-1', 5000)], [{a: 'a', b: 'b', hours: 2}]); assert.equal(r.fireAreas.length, 1); assert.equal(r.fireAreas[0].areaSf, 10000); assert.equal(r.boundaries[0].status, 'MERGES');
});
test('mixed occupancies use the highest value: S-1 with B needs 3 hours', () => {
  assert.equal(run([z('a', 'S-1', 100), z('b', 'B', 100)], [{a: 'a', b: 'b', hours: 2}]).boundaries[0].required, 3);
  assert.equal(run([z('a', 'S-1', 100), z('b', 'B', 100)], [{a: 'a', b: 'b', hours: 3}]).fireAreas.length, 2);
});
test('unrated pair (0 hours) merges; unknown rating is unresolved, never separate', () => {
  assert.equal(run([z('a', 'B', 100), z('b', 'B', 100)], [{a: 'a', b: 'b', hours: 0}]).fireAreas.length, 1);
  const r = run([z('a', 'B', 100), z('b', 'B', 100)], [{a: 'a', b: 'b'}]); assert.equal(r.boundaries[0].status, 'UNKNOWN'); assert.ok(r.fireAreas.every(f => f.status === 'UNRESOLVED'));
});
test('boundary list not confirmed complete: unresolved', () => assert.ok(run([z('a', 'B', 100), z('b', 'B', 100)], [{a: 'a', b: 'b', hours: 2}], {boundariesComplete: undefined}).fireAreas.every(f => f.status === 'UNRESOLVED')));
test('a missing area or group is unresolved', () => { assert.equal(run([z('a', 'B', null)], []).fireAreas[0].status, 'UNRESOLVED'); assert.equal(run([z('a', '', 100)], []).fireAreas[0].status, 'UNRESOLVED'); assert.equal(run([z('a', 'B', 100)], []).fireAreas[0].status, 'SEPARATE'); });
test('merging chains: A|B unrated, B|C rated -> two fire areas, A+B area adds', () => {
  const r = run([z('a', 'B', 100), z('b', 'B', 200), z('c', 'B', 300)], [{a: 'a', b: 'b', hours: 0}, {a: 'b', b: 'c', hours: 2}]);
  assert.equal(r.fireAreas.length, 2); assert.deepEqual(r.fireAreas.map(f => f.areaSf).sort(), [300, 300]);
});
test('example: warehouses separated by 3 hours, office merges with south warehouse', () => {
  const r = evaluate(EXAMPLE_INPUT); assert.equal(r.fireAreas.length, 2); const m = r.fireAreas.find(f => f.zones.length === 2); assert.equal(m.mixed, true);
});
test('Trigger Finder handoff: single group passes; mixed fire area leaves the group blank', () => {
  const t = toTriggerInput(evaluate(EXAMPLE_INPUT)); assert.equal(t.find(f => f.name === 'Warehouse N').group, 'S-1'); const mx = t.find(f => f.name.includes('+')); assert.equal(mx.group, undefined); assert.equal(mx.areaSf, 12000);
});
test('room schedule zones: same zone with two occupancies joins by an unrated boundary', () => {
  const o = zonesFromRooms([{name: '1', zone: 'North', occupancy: 'S-1', roomAreaSqft: 400}, {name: '2', zone: 'North', occupancy: 'B', roomAreaSqft: 100}, {name: '3', zone: 'North', occupancy: 'S-1', roomAreaSqft: 50}, {name: '4', occupancy: 'B'}, {name: '5', zone: 'S', occupancy: 'zzz'}]);
  assert.equal(o.zones.length, 2); assert.equal(o.zones.find(x => x.group === 'S-1').areaSf, 450); assert.equal(o.boundaries[0].hours, 0); assert.deepEqual(o.unplaced, ['4', '5']);
  assert.equal(evaluate({edition: '2024', boundariesComplete: true, zones: o.zones, boundaries: o.boundaries}).fireAreas.length, 1);
});
