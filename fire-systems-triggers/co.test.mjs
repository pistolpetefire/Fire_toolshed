// CO layer: expected results typed from NFPA 101-2021 and NFPA 101-2024 (NFPA LiNK, 12/28/2026) and F.S. 553.885 (Florida Senate, 2026 statutes).
import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, questions} from './core.mjs';
import {OCC} from './co.mjs';
const run = (edition, fa, building) => evaluate({edition, florida: true, fireAreas: [fa], building});
const st = (out, id) => { const r = out.results.find(x => x.id === id); return r ? r.status : 'ABSENT'; };
const NEW = {ffpcExisting: false}, OLD = {ffpcExisting: true, ffpcAddition: false};
const NOGAR = {ffpcGarage: 'no attached garage'};
const comm = (o = {}) => ({ffpcGarage: 'attached garage, communicating', ffpcGarageOpen: false, ffpcGarageMechVent: false, ...o});

test('Florida off: no CO rules and no CO summary', () => {
  const o = evaluate({edition: '2024', fireAreas: [{group: 'R-2', ffpcNfpaOcc: OCC.apartment, ffpcFuelInUnits: true}], building: NEW});
  assert.equal(o.results.filter(r => r.kind === 'co').length, 0);
  assert.equal(o.summary.co, undefined);
});
test('Existing educational: CO is new in NFPA 101-2024 15.3.4.4 (absent in the 8th Edition)', () => {
  const fa = {group: 'E', ffpcNfpaOcc: OCC.educational, ffpcFuel: true, ...NOGAR};
  assert.equal(st(run('2024', fa, OLD), 'NFPA 101 15.3.4.4.1'), 'TRIGGERED');
  assert.equal(st(run('2021', fa, OLD), 'NFPA 101 15.3.4.4.1'), 'ABSENT');
  assert.equal(st(run('2021', fa, NEW), 'NFPA 101 14.3.4.4.1'), 'TRIGGERED');
});
test('Educational garage triggers: communicating or gypsum-wall garage counts unless open or mechanically ventilated (14.3.4.4.3)', () => {
  const base = {group: 'E', ffpcNfpaOcc: OCC.educational, ffpcFuel: false};
  assert.equal(st(run('2024', {...base, ...comm()}, NEW), 'NFPA 101 14.3.4.4.1'), 'TRIGGERED');
  assert.equal(st(run('2024', {...base, ...comm({ffpcGarage: 'attached garage, separated by a gypsum-panel wall'})}, NEW), 'NFPA 101 14.3.4.4.1'), 'TRIGGERED');
  assert.equal(st(run('2024', {...base, ...comm({ffpcGarageOpen: true})}, NEW), 'NFPA 101 14.3.4.4.1'), 'NOT_TRIGGERED');
  assert.equal(st(run('2024', {...base, ...comm({ffpcGarageMechVent: true})}, NEW), 'NFPA 101 14.3.4.4.1'), 'NOT_TRIGGERED');
  assert.equal(st(run('2024', {...base, ...comm({ffpcGarage: 'attached garage, other separation'})}, NEW), 'NFPA 101 14.3.4.4.1'), 'NOT_TRIGGERED');
});
test('Day care occupancies: 16.3.4.5.1.1 and 17.3.4.5.1 only in the 9th Edition', () => {
  const fa = {group: 'I-4', ffpcNfpaOcc: OCC.dayCare, ffpcFuel: true, ...NOGAR};
  assert.equal(st(run('2024', fa, NEW), 'NFPA 101 16.3.4.5.1.1'), 'TRIGGERED');
  assert.equal(st(run('2024', fa, OLD), 'NFPA 101 17.3.4.5.1'), 'TRIGGERED');
  assert.equal(st(run('2021', fa, NEW), 'NFPA 101 16.3.4.5.1.1'), 'ABSENT');
});
test('Day-care home: client sleeping and fuel-fired equipment or an enclosed attached parking structure (16.6.3.4.6)', () => {
  const fa = {group: 'R-3', ffpcNfpaOcc: OCC.dayCareHome, ffpcSleeping: true, ffpcFuel: false, ffpcGarage: 'attached garage, other separation', ffpcGarageOpen: false};
  assert.equal(st(run('2021', fa, NEW), 'NFPA 101 16.6.3.4.6'), 'TRIGGERED');
  assert.equal(st(run('2021', {...fa, ffpcGarageOpen: true}, NEW), 'NFPA 101 16.6.3.4.6'), 'NOT_TRIGGERED');
  assert.equal(st(run('2021', {...fa, ffpcSleeping: false}, NEW), 'NFPA 101 16.6.3.4.6'), 'NOT_TRIGGERED');
  assert.equal(st(run('2021', fa, OLD), 'NFPA 101 17.6.3.4.6'), 'ABSENT');
  assert.equal(st(run('2024', fa, OLD), 'NFPA 101 17.6.3.4.6'), 'TRIGGERED');
});
test('Health care: new 18.3.4.6.2 in the 9th Edition only; fireplace rooms 18.5.2.3 and 19.5.2.3 in both', () => {
  const fa = {group: 'I-2', ffpcNfpaOcc: OCC.healthCare, ffpcFuel: true, ffpcHcFireplace: true, ffpcStatFacility: 'hospital'};
  assert.equal(st(run('2024', fa, NEW), 'NFPA 101 18.3.4.6.2'), 'TRIGGERED');
  assert.equal(st(run('2021', fa, NEW), 'NFPA 101 18.3.4.6.2'), 'ABSENT');
  assert.equal(st(run('2021', fa, NEW), 'NFPA 101 18.5.2.3'), 'TRIGGERED');
  assert.equal(st(run('2021', fa, OLD), 'NFPA 101 19.5.2.3'), 'TRIGGERED');
});
test('Ambulatory 20.3.4.5.2 and detention 22.3.4.5.1 / 23.3.4.5.1 are 9th Edition only', () => {
  assert.equal(st(run('2024', {group: 'B', ffpcNfpaOcc: OCC.ambulatory, ffpcFuel: true}, NEW), 'NFPA 101 20.3.4.5.2'), 'TRIGGERED');
  assert.equal(st(run('2021', {group: 'B', ffpcNfpaOcc: OCC.ambulatory, ffpcFuel: true}, NEW), 'NFPA 101 20.3.4.5.2'), 'ABSENT');
  const det = {group: 'I-3', ffpcNfpaOcc: OCC.detention, ffpcFuel: false, ...comm(), ffpcStatFacility: 'none of these'};
  assert.equal(st(run('2024', det, OLD), 'NFPA 101 23.3.4.5.1'), 'TRIGGERED');
  assert.equal(st(run('2021', det, OLD), 'NFPA 101 23.3.4.5.1'), 'ABSENT');
});
test('One- and two-family: new only in 2021, new and existing in 2024 (24.3.4.2.1)', () => {
  const fa = {group: 'R-3', ffpcNfpaOcc: OCC.oneTwo, ffpcFuel: true, ...NOGAR};
  assert.equal(st(run('2021', fa, NEW), 'NFPA 101 24.3.4.2.1'), 'TRIGGERED');
  assert.equal(st(run('2021', fa, OLD), 'NFPA 101 24.3.4.2.1'), 'NOT_TRIGGERED');
  assert.equal(st(run('2024', fa, OLD), 'NFPA 101 24.3.4.2.1'), 'TRIGGERED');
  assert.equal(st(run('2024', {...fa, ffpcFuel: false, ...comm({ffpcGarageMechVent: true})}, NEW), 'NFPA 101 24.3.4.2.1'), 'NOT_TRIGGERED');
});
test('Apartments: units and fuel outside units are separate checks; existing apartments only in 2024 (31.3.4.6)', () => {
  const fa = {group: 'R-2', ffpcNfpaOcc: OCC.apartment, ffpcFuelInUnits: false, ffpcFuelOutsideUnits: true, ...NOGAR};
  const o = run('2024', fa, NEW);
  assert.equal(st(o, 'NFPA 101 30.3.4.6.1'), 'NOT_TRIGGERED');
  assert.equal(st(o, 'NFPA 101 30.3.4.6.4'), 'TRIGGERED');
  assert.equal(st(run('2024', fa, OLD), 'NFPA 101 31.3.4.6.4'), 'TRIGGERED');
  assert.equal(st(run('2021', fa, OLD), 'NFPA 101 31.3.4.6.4'), 'ABSENT');
  assert.equal(st(run('2021', {...fa, ffpcFuelInUnits: true}, OLD), 'NFPA 101 29.3.4.6.1'), 'ABSENT'); // hotel rule does not run for an apartment
});
test('Existing hotels have CO in both editions (29.3.4.6)', () => {
  const fa = {group: 'R-1', ffpcNfpaOcc: OCC.hotel, ffpcFuelInUnits: true, ffpcFuelOutsideUnits: false, ...NOGAR};
  assert.equal(st(run('2021', fa, OLD), 'NFPA 101 29.3.4.6.1'), 'TRIGGERED');
  assert.equal(st(run('2024', fa, OLD), 'NFPA 101 29.3.4.6.1'), 'TRIGGERED');
});
test('F.S. 553.885: new building or addition with sleeping rooms and a CO source; alterations alone are out', () => {
  const fa = {group: 'R-3', ffpcNfpaOcc: OCC.oneTwo, ffpcFuel: false, ...comm({ffpcGarageMechVent: true})};
  assert.equal(st(run('2021', fa, NEW), 'F.S. 553.885(1)'), 'TRIGGERED'); // an attached garage counts for the statute even when ventilated
  assert.equal(st(run('2021', fa, OLD), 'F.S. 553.885(1)'), 'NOT_TRIGGERED');
  assert.equal(st(run('2021', fa, {ffpcExisting: true, ffpcAddition: true}), 'F.S. 553.885(1)'), 'TRIGGERED');
  assert.equal(st(run('2024', {group: 'B', ffpcNfpaOcc: OCC.other, ffpcSleeping: false}, NEW), 'F.S. 553.885(1)'), 'NOT_TRIGGERED');
});
test('F.S. 553.885: hospitals, inpatient hospice and nursing homes get the supervised detector rule, not the alarm rule', () => {
  const fa = {group: 'I-2', ffpcNfpaOcc: OCC.healthCare, ffpcFuel: true, ffpcHcFireplace: false, ffpcStatFacility: 'nursing home'};
  const o = run('2021', fa, NEW);
  assert.equal(st(o, 'F.S. 553.885(1) institutions'), 'TRIGGERED');
  assert.equal(st(o, 'F.S. 553.885(1)'), 'NOT_TRIGGERED');
  const p = run('2021', {group: 'I-3', ffpcNfpaOcc: OCC.detention, ffpcFuel: true, ...NOGAR, ffpcStatFacility: 'state correctional institution'}, NEW);
  assert.equal(st(p, 'F.S. 553.885(1) institutions'), 'TRIGGERED');
  assert.equal(st(p, 'F.S. 553.885(1)'), 'TRIGGERED'); // state prisons are not excluded from the alarm rule
});
test('Unknown occupancy: CO stays undecided and only the occupancy is asked', () => {
  const o = run('2024', {group: 'B'}, NEW);
  assert.equal(o.summary.co.status, 'UNRESOLVED');
  const q = questions([{group: 'B'}], '2024', true, NEW);
  const co = q.fireArea[0].keys.filter(k => k.startsWith('ffpcFuel') || k.startsWith('ffpcGarage') || k === 'ffpcNfpaOcc');
  assert.deepEqual(co, ['ffpcNfpaOcc']);
});
test('Storage and other groups skip the occupancy question; no sleeping rooms ends the CO questions', () => {
  const q = questions([{group: 'S-2', ffpcSleeping: false}], '2024', true, NEW);
  assert.ok(!q.fireArea[0].keys.includes('ffpcNfpaOcc'));
  assert.ok(!q.fireArea[0].keys.includes('ffpcGarage'));
  assert.equal(run('2024', {group: 'S-2', parkingType: 'open', ffpcSleeping: false, ffpcPrivateResGarage: false, ffpcCarport: false, areaSf: 5000}, NEW).summary.co.status, 'NOT_REQUIRED_BY_THESE_SECTIONS');
});
test('Addition question appears only for an existing building', () => {
  assert.ok(questions([{group: 'R-3', ffpcNfpaOcc: OCC.oneTwo}], '2024', true, {ffpcExisting: true}).building.includes('ffpcAddition'));
  assert.ok(!questions([{group: 'R-3', ffpcNfpaOcc: OCC.oneTwo}], '2024', true, {ffpcExisting: false}).building.includes('ffpcAddition'));
});
