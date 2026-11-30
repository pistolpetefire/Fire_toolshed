import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, visibleAlarmCount} from './core.mjs';
const P = (r, id) => r.provisions.find(p => p.id === id);
const base = (o = {}) => ({edition: '2024', alarmRequired: true, manualRequired: true, ...o});

test('only the 2024 edition is loaded', () => {
  assert.ok(evaluate({edition: '2021'}).errors.length);
  assert.equal(evaluate({}).errors.length, 0);
});
test('blank is unknown, never no', () => {
  const r = evaluate({});
  assert.equal(P(r, 'fa-907-5-1').status, 'UNRESOLVED');
  assert.equal(P(r, 'fa-907-4-2-2').status, 'UNRESOLVED');
});
test('no alarm required: system rules do not apply, fire safety function detectors still do', () => {
  const r = evaluate({alarmRequired: false, fsfDetectors: true});
  assert.equal(P(r, 'fa-907-6-6').status, 'DOES_NOT_APPLY');
  assert.equal(P(r, 'fa-907-3').status, 'APPLIES');
});
test('manual box rules and the 200 ft rule only when not sprinklered', () => {
  assert.equal(P(evaluate(base({sprinklered: false})), 'fa-907-4-2-1b').status, 'APPLIES');
  assert.equal(P(evaluate(base({sprinklered: true})), 'fa-907-4-2-1b').status, 'DOES_NOT_APPLY');
  assert.equal(P(evaluate(base({})), 'fa-907-4-2-1b').status, 'UNRESOLVED');
  assert.equal(P(evaluate(base({supervisedStation: false})), 'fa-907-4-2-4').status, 'APPLIES');
  assert.equal(P(evaluate(base({supervisedStation: true})), 'fa-907-4-2-4').status, 'DOES_NOT_APPLY');
  assert.equal(P(evaluate({manualRequired: false}), 'fa-907-4-2-1').status, 'DOES_NOT_APPLY');
});
test('control unit smoke detector needs an unoccupied location', () => {
  assert.equal(P(evaluate(base({facuNotContinuouslyOccupied: true})), 'fa-907-4-1').status, 'APPLIES');
  assert.equal(P(evaluate(base({facuNotContinuouslyOccupied: false})), 'fa-907-4-1').status, 'DOES_NOT_APPLY');
});
test('520 Hz applies to R-1, R-2 and I-1 only', () => {
  assert.equal(P(evaluate(base({occGroup: 'R-2'})), 'fa-907-5-2-1-3-1').status, 'APPLIES');
  assert.equal(P(evaluate(base({occGroup: 'B'})), 'fa-907-5-2-1-3-1').status, 'DOES_NOT_APPLY');
  assert.equal(P(evaluate(base({})), 'fa-907-5-2-1-3-1').status, 'UNRESOLVED');
});
test('visible alarms are exempt in an alteration with no new, upgraded or replaced system', () => {
  assert.equal(P(evaluate(base({alterationNoUpgrade: true})), 'fa-907-5-2-3').status, 'EXEMPT');
  assert.equal(P(evaluate(base({alterationNoUpgrade: false})), 'fa-907-5-2-3').status, 'APPLIES');
});
test('Table 907.5.2.3.2', () => {
  assert.equal(visibleAlarmCount(6).count, 2);
  assert.equal(visibleAlarmCount(25).count, 2);
  assert.equal(visibleAlarmCount(26).count, 4);
  assert.equal(visibleAlarmCount(120).count, 12);
  assert.equal(visibleAlarmCount(500).count, 22);
  assert.equal(visibleAlarmCount(600).exact, 30);
  assert.equal(visibleAlarmCount(1200).exact, 56);
  assert.deepEqual(visibleAlarmCount(3), visibleAlarmCount(5));
  assert.equal(visibleAlarmCount(null), null);
  assert.equal(evaluate(base({occGroup: 'R-1', sleepingUnits: 120})).visibleAlarms.count, 12);
  assert.equal(evaluate(base({occGroup: 'B', sleepingUnits: 120})).visibleAlarms, null);
});
test('EVACS captions need 15,000 seats and audible announcements', () => {
  assert.equal(P(evaluate({evacsRequired: true, seats: 15000, audiblePA: true}), 'fa-907-5-2-2-4').status, 'APPLIES');
  assert.equal(P(evaluate({evacsRequired: true, seats: 14999, audiblePA: true}), 'fa-907-5-2-2-4').status, 'DOES_NOT_APPLY');
});
test('device identification exceptions', () => {
  assert.equal(P(evaluate(base({stories: 1, floorAreaSf: 20000})), 'fa-907-6-3').status, 'EXEMPT');
  assert.equal(P(evaluate(base({stories: 1, floorAreaSf: 22500})), 'fa-907-6-3').status, 'APPLIES');
  assert.equal(P(evaluate(base({stories: 3, floorAreaSf: 20000, onlyManualWaterflow10: false, specialDevicesNoID: false, replacingEquipment: false})), 'fa-907-6-3').status, 'APPLIES');
  assert.equal(P(evaluate(base({replacingEquipment: true})), 'fa-907-6-3').status, 'EXEMPT');
});
test('zone limits are flagged when exceeded', () => {
  assert.ok(P(evaluate(base({zoneAreaSf: 23000})), 'fa-907-6-4').finding.includes('22,500'));
  assert.ok(P(evaluate(base({zoneLengthFt: 301})), 'fa-907-6-4').finding.includes('300'));
  assert.equal(P(evaluate(base({zoneAreaSf: 22500, zoneLengthFt: 300})), 'fa-907-6-4').finding, undefined);
});
test('high-rise zoning', () => {
  assert.equal(P(evaluate(base({highRise: true})), 'fa-907-6-4-2').status, 'APPLIES');
  assert.equal(P(evaluate(base({highRise: false})), 'fa-907-6-4-2').status, 'DOES_NOT_APPLY');
});
test('monitoring exceptions', () => {
  assert.equal(P(evaluate(base({onlySmokeAlarms: true})), 'fa-907-6-6').status, 'EXEMPT');
  assert.equal(P(evaluate(base({i3SmokeDetectors: true})), 'fa-907-6-6').status, 'EXEMPT');
  assert.equal(P(evaluate(base({})), 'fa-907-6-6').status, 'APPLIES');
});
test('ambient noise over 105 dBA is reported as a met exception, not a status change', () => {
  const p = P(evaluate(base({ambientDbA: 106})), 'fa-907-5-2-1-2');
  assert.equal(p.status, 'APPLIES'); assert.equal(p.exceptions[0].state, 'MET');
});
test('existing building points to Chapter 11 and the list names what is not evaluated', () => {
  const r = evaluate(base({existingBuilding: true}));
  assert.equal(P(r, 'fa-907-9').status, 'APPLIES');
  assert.ok(r.notEvaluated.some(n => n.includes('Chapter 11')));
});
