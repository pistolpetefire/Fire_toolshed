import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scalePercent, scaleComponents, dilutionPercent, dilutedProduct, addDilution} from './dilution.mjs';

const concentrate = (extra = {}) => ({
  id: 'MAT-001', name: 'AC-103', manufacturer: 'Test', components: 'Sodium Hydroxide (CAS 1310-73-2) 30 - 60%; Water (CAS 7732-18-5) 40 - 70%',
  concentration: '30 - 60%', ph: '14', physicalState: 'Liquid', sdsIds: ['SRC-1'], reviewedBy: 'Cassie Joy', reviewedAt: '2026-12-01',
  identityStatus: 'Confirmed', hazards: [{type: 'Corrosive', classification: 'liquid', rationale: 'Hazard recognised as H314.', sdsEvidence: 'Section 2', codeReference: 'IFC'}],
  questions: [], ...extra,
});

test('percentages scale by the dilution and keep the shape of the range', () => {
  // Hand calc: 30% of a 2.5% solution is 0.75%, 60% is 1.5%.
  assert.equal(scalePercent('30 - 60%', 0.025), '0.75 - 1.5%');
  assert.equal(scalePercent('≤ 0.5%', 0.1), '≤ 0.05%');
  assert.equal(scalePercent('27.5%', 0.2), '5.5%');
  assert.equal(scalePercent('', 0.5), '');
});

test('components scale, and water becomes the balance of the solution', () => {
  const out = scaleComponents(concentrate().components, 0.025);
  assert.equal(out, 'Sodium Hydroxide (CAS 1310-73-2) 0.75 - 1.5%; Water (CAS 7732-18-5) (balance in the solution)');
});

test('an ingredient with no printed percentage is left alone', () => {
  assert.equal(scaleComponents('Trade secret (CAS 1310-73-2)', 0.1), 'Trade secret (CAS 1310-73-2)');
});

test('only a figure above 0 and below 100 is a dilution', () => {
  assert.equal(dilutionPercent('2.5'), 2.5);
  assert.equal(dilutionPercent('0.26%'), 0.26);
  for (const bad of ['0', '100', '120', '-5', '', 'half']) assert.equal(dilutionPercent(bad), null, String(bad));
});

test('the diluted record is its own material, unreviewed, with the SDS hazards carried over', () => {
  const d = dilutedProduct(concentrate(), 2.5, 'MAT-002');
  assert.equal(d.id, 'MAT-002');
  assert.equal(d.name, 'AC-103 (diluted to 2.5%)');
  assert.equal(d.dilutionOf, 'MAT-001');
  assert.equal(d.dilutionPercent, 2.5);
  assert.equal(d.components, 'Sodium Hydroxide (CAS 1310-73-2) 0.75 - 1.5%; Water (CAS 7732-18-5) (balance in the solution)');
  assert.equal(d.ph, '', 'the concentrate pH is not the solution pH');
  assert.equal(d.reviewedBy, '', 'a review of the concentrate is not a review of the solution');
  assert.equal(d.identityStatus, 'Proposed');
  assert.deepEqual(d.hazards.map(h => [h.type, h.classification]), [['Corrosive', 'liquid']]);
  assert.match(d.hazards[0].rationale, /Carried over to the 2\.5% solution/);
  assert.equal(d.questions.length, 1);
  assert.match(d.questions[0], /^In-use dilution: confirm the hazards of the 2\.5% solution/);
  assert.match(d.generalNotes, /GHS 3\.1\.3\.5\.2/);
  // The concentrate is untouched.
  assert.equal(concentrate().components, 'Sodium Hydroxide (CAS 1310-73-2) 30 - 60%; Water (CAS 7732-18-5) 40 - 70%');
});

test('a dilution of a dilution is refused, and so is a figure that is not one', () => {
  const d = dilutedProduct(concentrate(), 10, 'MAT-002');
  assert.throws(() => dilutedProduct(d, 10), /already a dilution/);
  assert.throws(() => dilutedProduct(concentrate(), 0), /above 0 and below 100/);
});

test('the record is added next to its concentrate, and not twice', () => {
  const w = {products: [concentrate(), {id: 'MAT-009', name: 'Other', hazards: [], questions: []}]};
  const made = addDilution(w, 'MAT-001', '2.5');
  assert.equal(w.products[1], made);
  assert.equal(w.products.length, 3);
  assert.throws(() => addDilution(w, 'MAT-001', '2.5'), /already exists/);
  assert.doesNotThrow(() => addDilution(w, 'MAT-001', '5'));
  assert.throws(() => addDilution(w, 'MAT-404', '5'), /not found/);
});

test('the scaled percentages reach the concentration rules', async () => {
  const {checkCas} = await import('./cas-check.mjs');
  const table = {version: 'test', codes: {'1310-73-2': 'H314'}};
  // 30 to 60 percent caustic is over the 5 percent corrosive mixture limit, so the concentrate is held for review.
  const strong = {...concentrate(), reviewedBy: '', hazards: [], questions: [], cas: '1310-73-2'};
  checkCas(strong, table);
  assert.ok(strong.questions.some(q => /Concentration decides/.test(q)), 'the concentrate asks');
  // Diluted to 2.5 percent it is 0.75 to 1.5 percent, under the limit, so the hit clears by rule.
  const weak = {...dilutedProduct(concentrate(), 2.5, 'MAT-002'), hazards: [], questions: [], cas: '1310-73-2'};
  checkCas(weak, table);
  assert.equal(weak.questions.filter(q => /Concentration decides/.test(q)).length, 0, 'the solution does not ask');
});
