import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appendixEClasses} from './appendix-e.mjs';

// Expected classes are the examples printed in IFC Appendix E: E102.1.11 names sodium hydroxide as water-reactive Class 1
// and sulfuric acid as Class 2; E102.1.10 names acetic acid and "hydrogen peroxide 35 percent to 52 percent" as unstable
// Class 1, styrene as Class 2 and "hydrogen peroxide (greater than 52 percent)" as Class 3; E102.1.8 gives peroxyacetic
// acid 43 percent as organic peroxide Class II.
const material = (components, extra = {}) => ({
  name: 'Test product', components, cas: '', physicalState: 'Liquid', hazards: [], questions: [], ...extra,
});

test('a Class 1 water-reactive example is recorded and asks nobody', () => {
  const r = appendixEClasses(material('Sodium hydroxide (CAS 1310-73-2) 5 - 10%'));
  assert.equal(r.questions.length, 0);
  assert.deepEqual(r.hazards.map(h => [h.type, h.classification]), [['Water reactive', 'Class 1']]);
  assert.match(r.hazards[0].rationale, /E102\.1\.11/);
  assert.match(r.hazards[0].rationale, /no quantity limit/);
});

test('a Class 2 water-reactive example asks, because the concentration decides', () => {
  const r = appendixEClasses(material('Sulfuric acid (CAS 7664-93-9) 90 - 98%'));
  assert.equal(r.hazards.length, 0);
  assert.equal(r.questions.length, 1);
  assert.match(r.questions[0], /^Water-reactive class to confirm/);
  assert.match(r.questions[0], /Class 2/);
});

test('an ingredient under 1 percent is below the disclosure floor and asks nothing', () => {
  assert.equal(appendixEClasses(material('Sulfuric acid (CAS 7664-93-9) 0.1 - 0.5%')).questions.length, 0);
  assert.equal(appendixEClasses(material('styrene (CAS 100-42-5) < 0.5%')).questions.length, 0);
  // At 1 percent and above it is disclosed, so it still goes to a person.
  assert.equal(appendixEClasses(material('styrene (CAS 100-42-5) 0.1 - 1%')).questions.length, 1);
});

test('hydrogen peroxide takes the unstable class the code states by concentration', () => {
  const low = appendixEClasses(material('Hydrogen peroxide (CAS 7722-84-1) 40%'));
  assert.deepEqual(low.hazards.map(h => [h.type, h.classification]), [['Unstable (reactive)', 'Class 1']]);
  assert.equal(low.questions.length, 0);
  const high = appendixEClasses(material('Hydrogen peroxide (CAS 7722-84-1) 60%'));
  assert.deepEqual(high.hazards.map(h => [h.type, h.classification]), [['Unstable (reactive)', 'Class 3 (solid or liquid)']]);
  assert.equal(high.questions.length, 0, 'the code gives the concentration, so nobody is asked');
  // Below 35 percent the appendix names nothing, so no class is given.
  assert.deepEqual(appendixEClasses(material('Hydrogen peroxide (CAS 7722-84-1) 27.5%')).hazards, []);
  assert.deepEqual(appendixEClasses(material('Hydrogen peroxide (CAS 7722-84-1) 27.5%')).questions, []);
});

test('an unstable gas takes the gas row of the table', () => {
  const r = appendixEClasses(material('Hydrogen peroxide (CAS 7722-84-1) 70%', {physicalState: 'Gas'}));
  assert.equal(r.hazards[0].classification, 'Class 3 (gas)');
});

test('peroxyacetic acid: Class II at 43 percent, a question below it when the SDS calls the product a peroxide', () => {
  const strong = appendixEClasses(material('Peroxyacetic acid (CAS 79-21-0) 43%'));
  assert.deepEqual(strong.hazards.map(h => [h.type, h.classification]), [['Organic peroxide', 'Class II']]);
  const weak = appendixEClasses(material('Peroxyacetic acid (CAS 79-21-0) 5%', {
    hazards: [{type: 'Organic peroxide', classification: 'Type C to F', rationale: '', sdsEvidence: '', codeReference: 'IFC'}],
  }));
  assert.equal(weak.hazards.length, 0);
  assert.equal(weak.questions.filter(q => /^Organic peroxide class to confirm/.test(q)).length, 1);
  // It is also an unstable (reactive) Class 4 example, which the concentration decides.
  assert.equal(weak.questions.filter(q => /^Unstable \(reactive\) class to confirm/.test(q)).length, 1);
});

test('a GHS type alone leaves the IFC peroxide class open', () => {
  const r = appendixEClasses(material('Dibenzoyl peroxide (CAS 94-36-0) 1 - 5%', {
    hazards: [{type: 'Organic peroxide', classification: 'Type B', rationale: '', sdsEvidence: '', codeReference: 'IFC'}],
  }));
  assert.equal(r.questions.length, 1);
  assert.match(r.questions[0], /GHS type, which is not an IFC class/);
});

test('a class the material already carries is not added twice', () => {
  const r = appendixEClasses(material('Sodium hydroxide (CAS 1310-73-2) 50%', {
    hazards: [{type: 'Water reactive', classification: 'Class 1', rationale: '', sdsEvidence: '', codeReference: 'IFC'}],
  }));
  assert.deepEqual(r.hazards, []);
  assert.deepEqual(r.questions, []);
});

test('a chemical the appendix does not name is left alone', () => {
  const r = appendixEClasses(material('Propylene glycol (CAS 57-55-6) 30 - 60%'));
  assert.deepEqual(r.hazards, []);
  assert.deepEqual(r.questions, []);
});
