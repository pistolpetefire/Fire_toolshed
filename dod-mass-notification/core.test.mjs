import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, EXAMPLE_INPUT} from './core.mjs';
const P = (r, id) => r.provisions.find(p => p.id === id);
const ex = (o = {}) => ({...EXAMPLE_INPUT, ...o});
test('blank is unknown, never no', () => { const r = evaluate({}); assert.equal(r.answer, 'UNRESOLVED'); assert.equal(r.mnsRequiredValue, null); });
test('new inhabited DoD building: required', () => { const r = evaluate(ex()); assert.equal(r.answer, 'REQUIRED'); assert.equal(r.mnsRequiredValue, true); assert.equal(P(r, 'm-std-21').status, 'APPLIES'); });
test('10 people is low occupancy: not required', () => assert.equal(evaluate(ex({persons: 10})).answer, 'NOT_REQUIRED'));
test('11 people at 430 sq ft each is not dense enough; at 429 it is', () => {
  assert.equal(evaluate(ex({persons: 11, grossSqft: 11 * 430})).answer, 'NOT_REQUIRED');
  assert.equal(evaluate(ex({persons: 11, grossSqft: 11 * 429})).answer, 'REQUIRED');
});
test('finding explains the density', () => assert.ok(P(evaluate(ex()), 'm-def-inhabited').finding.includes('300 sq ft per person')));
test('unknown area keeps it unresolved', () => assert.equal(evaluate(ex({grossSqft: null})).answer, 'UNRESOLVED'));
test('existing building under 50%: not required, recommended', () => {
  const r = evaluate(ex({newConstruction: false}));
  assert.equal(r.answer, 'NOT_REQUIRED'); assert.equal(P(r, 'm-1-6-2-1-below').status, 'APPLIES');
});
test('existing building over 50%, or low to inhabited: required', () => {
  assert.equal(evaluate(ex({newConstruction: false, majorInvestment: true})).answer, 'REQUIRED');
  assert.equal(evaluate(ex({newConstruction: false, changeToInhabited: true})).answer, 'REQUIRED');
});
test('leased off installation: not this UFC', () => assert.equal(evaluate(ex({leasedOffInstallation: true})).answer, 'NOT_REQUIRED'));
test('temporary seven years or less: exempt from Standard 21', () => assert.equal(evaluate(ex({temporaryUnder7: true})).answer, 'NOT_REQUIRED'));
test('exceptions: family housing 12 units, parking, military protective', () => {
  for (const k of ['lowOccHousing', 'fisherHouse', 'townCenter', 'militaryProtective', 'parkingOnly']) assert.equal(evaluate(ex({[k]: true})).answer, 'NOT_REQUIRED', k);
});
test('high occupancy family housing (13 units) is inhabited', () => assert.equal(evaluate(ex({persons: null, grossSqft: null, housingUnits: 13})).answer, 'REQUIRED'));
test('enhanced use lease is a human decision', () => { const r = evaluate(ex({enhancedUseLease: true})); assert.equal(r.answer, 'UNRESOLVED'); assert.ok(P(r, 'm-1-7-5').review); });
test('expeditionary structure meeting occupancy: required', () => assert.equal(evaluate(ex({newConstruction: false, expeditionary: true})).answer, 'REQUIRED'));
test('bad numbers are errors', () => assert.ok(evaluate({persons: -1}).errors.length));
test('not evaluated list is always present', () => assert.ok(evaluate({}).notEvaluated.length >= 5));
