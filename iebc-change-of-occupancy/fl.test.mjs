// Florida layer: expected values typed from the FBC Existing Building 9th Edition (codes.iccsafe.org, FLEBC2026V1.1) and the Florida Building
// Commission's Analysis of Changes, 9th Edition (2026) FBC Existing Building, which lists what changed from the 8th Edition.
import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, flSection, EXAMPLE_INPUT} from './core.mjs';
const find = (arr, id) => arr.find(p => p.id === id);
const L2 = {alteration: true, levelTwoWork: true, levelTwoOnlyNonfixed: false, workAreaSf: 2000, buildingAreaSf: 10000};

test('Model IEBC result is unchanged when no Florida code is picked', () => {
  const o = evaluate({...EXAMPLE_INPUT});
  assert.equal(o.code, 'iebc');
  assert.equal(find(o.provisions, 'sprinklers').section, '1011.2.1');
  assert.ok(find(o.provisions, 'seismic'));
});
test('Florida section numbers: Chapter 10 from 1006 on, Chapter 4 from 405, Chapter 7 from 705, Chapter 8', () => {
  assert.equal(flSection('1011.2.1', 'fl9'), '1012.2.1');
  assert.equal(flSection('1006.1', 'fl9'), '1007.1');
  assert.equal(flSection('1005.1', 'fl9'), '1005.1');
  assert.equal(flSection('405.2.1', 'fl8'), '406.2.1');
  assert.equal(flSection('706.2', 'fl8'), '707.2');
  assert.equal(flSection('807.1', 'fl9'), '809.1');
  assert.equal(flSection('902.2', 'fl9'), '902.4');
  assert.equal(flSection('902.2', 'fl8'), '902.2');
});
test('1012.2.1: no IRC dwelling or townhouse exception in Florida', () => {
  const i = {...EXAMPLE_INPUT, ircDwelling: true};
  assert.equal(find(evaluate(i).provisions, 'sprinklers').status, 'EXEMPT'); // model 1011.2.1 exception
  for (const code of ['fl8', 'fl9']) assert.equal(find(evaluate({...i, code}).provisions, 'sprinklers').status, 'TRIGGERED');
});
test('Florida 1007 structural: no seismic or risk category IV access items', () => {
  const o = evaluate({...EXAMPLE_INPUT, code: 'fl9'});
  assert.equal(find(o.provisions, 'seismic'), undefined);
  assert.equal(find(o.provisions, 'access-rc4'), undefined);
  assert.equal(find(o.provisions, 'snow-wind').section, '1007');
});
test('805.4.2 door swing: 50 or more in the 9th, more than 50 in the 8th', () => {
  const i = {...L2, egressDoorOL: 50, sharedExitsTenants: true};
  assert.equal(find(evaluate({...i, code: 'fl9'}).level2Provisions, 'l2-swing').status, 'TRIGGERED');
  assert.equal(find(evaluate({...i, code: 'fl8'}).level2Provisions, 'l2-swing').status, 'NOT_TRIGGERED');
  assert.equal(find(evaluate({...i, code: 'fl9'}).level2Provisions, 'l2-swing').section, '805.4.2');
});
test('805.1: Level 2 egress rules need exits or corridors shared by more than one tenant', () => {
  const o = evaluate({...L2, code: 'fl9', sharedExitsTenants: false});
  assert.equal(find(o.level2Provisions, 'l2-lighting').status, 'NOT_TRIGGERED');
  assert.equal(find(evaluate({...L2, code: 'fl9', sharedExitsTenants: true}).level2Provisions, 'l2-lighting').status, 'TRIGGERED');
});
test('9th Edition single-exit table: R-2 4 units 125 ft; 8th Edition values not loaded (screen only)', () => {
  assert.match(find(evaluate({...L2, code: 'fl9'}).level2Provisions, 'l2-single').detail, /4 dwelling units, 125 ft/);
  const p8 = find(evaluate({...L2, code: 'fl8'}).level2Provisions, 'l2-single');
  assert.equal(p8.screenOnly, true);
});
test('804.2.2 covers all of Group I; there is no separate Florida I-2 sprinkler section', () => {
  const o = evaluate({...L2, code: 'fl9'});
  assert.equal(find(o.level2Provisions, 'l2-803-2-3'), undefined);
  assert.equal(find(o.level2Provisions, 'l2-803-2-2').section, '804.2.2');
  assert.equal(find(o.level2Provisions, 'l2-803-2-6').section, '804.2.4');
  assert.equal(find(o.level2Provisions, 'l2-803-2-4').section, '804.2.3');
});
test('707.3.2: deck removed over 30 percent and Vult over 115 mph; buildings permitted under the FBC are exempt; 707.3.1 is reserved', () => {
  const base = {alteration: true, levelTwoWork: false, workAreaSf: 100, buildingAreaSf: 10000, code: 'fl9', roofDeckRemovedOver30: true, vultOver115: true};
  const o = evaluate({...base, permittedUnderFbc: false});
  assert.equal(find(o.level1Provisions, 'l1-706-3-2').section, '707.3.2');
  assert.equal(find(o.level1Provisions, 'l1-706-3-2').status, 'TRIGGERED');
  assert.equal(find(evaluate({...base, permittedUnderFbc: true}).level1Provisions, 'l1-706-3-2').status, 'EXEMPT');
  assert.equal(find(evaluate({...base, vultOver115: false, permittedUnderFbc: false}).level1Provisions, 'l1-706-3-2').status, 'NOT_TRIGGERED');
  assert.equal(find(o.level1Provisions, 'l1-706-3-1'), undefined);
});
test('Repairs: receptacle, plug fuse and nongrounding rules deleted in the 9th, kept in the 8th as 407.1.x', () => {
  const r = {repair: true};
  assert.equal(find(evaluate({...r, code: 'fl9'}).repairProvisions, 'rp-406-1-1'), undefined);
  assert.equal(find(evaluate({...r, code: 'fl8'}).repairProvisions, 'rp-406-1-1').section, '407.1.1');
  assert.equal(find(evaluate({...r, code: 'fl9'}).repairProvisions, 'rp-405-2-2'), undefined); // no earthquake repair item
});
test('9th Edition additions: 1101.5, 1101.6 and 904.1.8; none in the 8th', () => {
  const o9 = evaluate({addition: true, code: 'fl9'}), o8 = evaluate({addition: true, code: 'fl8'});
  assert.equal(find(o9.additionProvisions, 'fl-1101-5').status, 'TRIGGERED');
  assert.equal(find(o8.additionProvisions, 'fl-1101-5'), undefined);
  assert.ok(find(evaluate({...EXAMPLE_INPUT, code: 'fl9'}).levelProvisions, 'fl-904-1-8'));
  assert.equal(find(evaluate({...EXAMPLE_INPUT, code: 'fl8'}).levelProvisions, 'fl-904-1-8'), undefined);
});
test('1001.2.2 recovery residence, and Chapter 12 left off the Florida result', () => {
  const o = evaluate({...EXAMPLE_INPUT, code: 'fl8', recoveryResidence: true, historic: true});
  assert.equal(find(o.provisions, 'fl-recovery').status, 'TRIGGERED');
  assert.equal(o.historicProvisions.length + o.historicFireProvisions.length, 0);
});
test('Unknown code is an error', () => {
  assert.equal(evaluate({code: 'fl7'}).errors.length, 1);
});
