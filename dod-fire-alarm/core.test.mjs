import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, officeVisibleRule} from './core.mjs';
const P = (r, id) => r.provisions.find(p => p.id === id);
const base = (o = {}) => ({alarmRequired: true, ...o});

test('blank is unknown, never no', () => {
  const r = evaluate({});
  assert.equal(P(r, 'd-9-18-1').status, 'UNRESOLVED');
  assert.equal(P(r, 'd-9-18-7-4-1').status, 'UNRESOLVED');
});
test('no alarm required: rules do not apply', () => {
  assert.equal(P(evaluate({alarmRequired: false}), 'd-9-18-7-4-1').status, 'DOES_NOT_APPLY');
});
test('pull stations: at all exits within 5 ft, 200 ft rule not applicable, double-action addressable', () => {
  const r = evaluate(base());
  assert.ok(P(r, 'd-9-18-7-4-1').detail.includes('five feet') && P(r, 'd-9-18-7-4-1').detail.includes('does not apply'));
  assert.ok(P(r, 'd-9-18-7-4-2').detail.includes('double-action'));
});
test('mass notification forces voice evacuation and combined system', () => {
  assert.equal(P(evaluate(base({mnsRequired: true})), 'd-9-18-6-2').status, 'APPLIES');
  assert.equal(P(evaluate(base({mnsRequired: false})), 'd-9-18-6-2').status, 'DOES_NOT_APPLY');
  assert.equal(P(evaluate(base({mnsRequired: true})), 'd-9-18-1-2-1').status, 'APPLIES');
});
test('visible notification in offices: more than 4 persons, Air Force 2 or more', () => {
  assert.equal(officeVisibleRule(5, 'Army').required, true);
  assert.equal(officeVisibleRule(4, 'Army').required, false);
  assert.equal(officeVisibleRule(2, 'Air Force').required, true);
  assert.equal(officeVisibleRule(1, 'Air Force').required, false);
  assert.equal(P(evaluate(base({officePersons: 3, service: 'Air Force'})), 'd-9-18-6-3-i').status, 'APPLIES');
  assert.equal(P(evaluate(base({officePersons: 3, service: 'Army'})), 'd-9-18-6-3-i').status, 'DOES_NOT_APPLY');
  assert.equal(P(evaluate(base({officePersons: 3})), 'd-9-18-6-3-i').status, 'UNRESOLVED');
  assert.equal(P(evaluate(base({officePersons: 5})), 'd-9-18-6-3-i').status, 'APPLIES');
  assert.equal(P(evaluate(base({officePersons: 1})), 'd-9-18-6-3-i').status, 'DOES_NOT_APPLY');
});
test('sleeping and duty room smoke detectors, healthcare inpatient exempt', () => {
  assert.equal(P(evaluate(base({sleepingOrDuty: true})), 'd-9-18-7-5-1').status, 'APPLIES');
  assert.equal(P(evaluate(base({sleepingOrDuty: true, inpatientHealthcare: true})), 'd-9-18-7-5-1').status, 'EXEMPT');
  assert.equal(P(evaluate(base({sleepingOrDuty: false})), 'd-9-18-7-5-1').status, 'DOES_NOT_APPLY');
});
test('releasing panels: separate, combined with DFPE approval is exempt', () => {
  assert.equal(P(evaluate(base({releasingPanel: true})), 'd-9-18-12-1-1').status, 'APPLIES');
  assert.equal(P(evaluate(base({releasingPanel: true, smallFacilityCombined: true})), 'd-9-18-12-1-1').status, 'EXEMPT');
  assert.equal(P(evaluate(base({releasingPanel: false})), 'd-9-18-12-1-1').status, 'DOES_NOT_APPLY');
});
test('Army shop drawing stamp only for Army', () => {
  assert.equal(P(evaluate(base({newOrModified: true, service: 'Army'})), 'd-9-18-2-army').status, 'APPLIES');
  assert.equal(P(evaluate(base({newOrModified: true, service: 'Navy'})), 'd-9-18-2-army').status, 'DOES_NOT_APPLY');
  assert.equal(P(evaluate(base({newOrModified: true})), 'd-9-18-2-army').status, 'UNRESOLVED');
});
test('CO detection: required with fuel burning, not in ceilings over 12 ft', () => {
  assert.equal(P(evaluate({fuelBurning: true, largeOpenOver12: false}), 'd-9-19-2-1').status, 'APPLIES');
  assert.equal(P(evaluate({fuelBurning: true, largeOpenOver12: true}), 'd-9-19-2-1').status, 'DOES_NOT_APPLY');
  assert.equal(P(evaluate({fuelBurning: true, largeOpenOver12: true}), 'd-9-19-2-3').status, 'EXEMPT');
  assert.equal(P(evaluate({fuelBurning: false}), 'd-9-19-1-1').status, 'DOES_NOT_APPLY');
  assert.equal(P(evaluate({fuelBurning: true, voiceEvac: true}), 'd-9-19-3-1').status, 'APPLIES');
  assert.equal(P(evaluate({fuelBurning: true, voiceEvac: false}), 'd-9-19-3-2').status, 'APPLIES');
  assert.equal(P(evaluate({fuelBurning: true, voiceEvac: true}), 'd-9-19-3-2').status, 'DOES_NOT_APPLY');
});
test('surge suppression exemption for devices on a lightning-protected exterior', () => {
  assert.equal(P(evaluate(base({exteriorCircuits: true})), 'd-9-18-10').status, 'APPLIES');
  assert.equal(P(evaluate(base({exteriorCircuits: true, extDeviceLightningProtected: true})), 'd-9-18-10').status, 'EXEMPT');
});
test('detection beyond requirement needs an Exemption', () => {
  assert.ok(P(evaluate(base({detectionBeyondRequired: true, exemptionApproved: false})), 'd-9-18-5-1-1').finding);
  assert.equal(P(evaluate(base({detectionBeyondRequired: true, exemptionApproved: true})), 'd-9-18-5-1-1').finding, undefined);
});
test('notification circuit count follows floors; wireless is flagged', () => {
  assert.ok(P(evaluate(base({floors: 3})), 'd-9-18-6-3-a').finding.includes('3'));
  assert.equal(P(evaluate(base({wirelessInterior: true})), 'd-9-18-1-3').status, 'APPLIES');
});
test('Not evaluated names mass notification, Chapter 4, and the DoD-only basis', () => {
  const r = evaluate({});
  assert.ok(r.notEvaluated.some(n => n.includes('UFC 4-021-01')) && r.notEvaluated.some(n => n.includes('Chapter 4')));
  assert.ok(r.caveat.includes('not the IFC'));
});
