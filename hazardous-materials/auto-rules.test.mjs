import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyAutoRules, projectChecklist} from './auto-rules.mjs';
const table = JSON.parse(readFileSync(new URL('cas-hazards.json', import.meta.url)));
const mk = (o = {}) => ({name: 'X', components: '', physicalState: '', hazards: [{type: 'Toxic', classification: 'Acute oral Category 4', codeReference: 'IFC', rationale: 'Read by fixed rules (no AI).'}], questions: [], reviewedBy: '', ...o});

// R2: toxic with no state keeps the same limit for liquid and solid
let p = mk({questions: ['Toxic: the physical state was not read, so liquid or solid could not be chosen.']});
assert.deepEqual(applyAutoRules(p, table), ['R2']); assert.deepEqual(p.questions, []);
assert.match(p.hazards[0].classification, /^liquid or solid/); assert.match(p.hazards[0].rationale, /Rule R2/);
// R2: oral, dermal and inhalation toxic rows that end up in the same class merge into one row, keeping each code's evidence
p = mk({hazards: ['H302', 'H311', 'H331'].map(c => ({type: 'Toxic', classification: 'Acute Category ' + c, sdsEvidence: c, codeReference: 'IFC', rationale: 'Read.'})), questions: ['Toxic: the physical state was not read, so liquid or solid could not be chosen.']});
applyAutoRules(p, table); assert.equal(p.hazards.length, 1); assert.equal(p.hazards[0].sdsEvidence, 'H302 H311 H331');
// R2: corrosive with no state is the stricter liquid limit
p = mk({hazards: [{type: 'Corrosive', classification: 'Skin corrosion Category 1', rationale: ''}], questions: ['Corrosive hazard: the physical state was not read, so liquid or solid could not be chosen.']});
applyAutoRules(p, table); assert.match(p.hazards[0].classification, /^liquid \(state not read/); assert.deepEqual(p.questions, []);
// R2: a flash point with no state is counted as a liquid (stricter)
p = mk({hazards: [{type: 'Corrosive', classification: 'liquid', rationale: ''}], flashPointF: 110, questions: ['A flash point of 110 °F was read but the physical state was not. If this is a liquid it has a flammable or combustible liquid class: confirm.']});
applyAutoRules(p, table);
assert.deepEqual(p.questions, []); const fl = p.hazards.find(h => /liquid/.test(h.type)); assert.equal(fl.type, 'Combustible liquid'); assert.match(fl.classification, /^Class II /);
// ... and never for a gas or aerosol, nor without a number
p = mk({physicalState: 'Aerosol', flashPointF: 110, questions: ['A flash point of 110 °F was read but the physical state was not. If this is a liquid it has a flammable or combustible liquid class: confirm.']});
applyAutoRules(p, table); assert.equal(p.questions.length, 1);
// R3: IA ruled out only when every ingredient was read and none is H224
const iaQ = 'Flash point is below 73 °F but no boiling point was read: Class IA (boiling point below 100 °F) was not ruled out. Confirm the boiling point.';
p = mk({components: 'Acetone (CAS 67-64-1) 30-60%; Toluene (CAS 108-88-3) 10-30%', questions: [iaQ]});
assert.deepEqual(applyAutoRules(p, table), ['R3']); assert.deepEqual(p.questions, []);
const h224 = Object.keys(table.codes).find(c => table.codes[c].split(' ').includes('H224'));
p = mk({components: 'Something (CAS ' + h224 + ') 10%', questions: [iaQ]}); applyAutoRules(p, table); assert.equal(p.questions.length, 1, 'H224 ingredient keeps IA open');
p = mk({components: '', questions: [iaQ]}); applyAutoRules(p, table); assert.equal(p.questions.length, 1, 'no ingredients read keeps IA open');
p = mk({name: 'Light naphtha cleaner', components: 'Acetone (CAS 67-64-1) 50%', questions: [iaQ]}); applyAutoRules(p, table); assert.equal(p.questions.length, 1, 'volatile stream keeps IA open');
// R4: combustible dust goes to the owner
p = mk({questions: ['Combustible dust: confirm by test data or a dust hazard analysis for the way the material is used.']});
assert.deepEqual(applyAutoRules(p, table), ['R4']); assert.deepEqual(p.questions, []); assert.match(p.ownerItems[0], /dust hazard analysis/);
// R5: project notes leave the material and collect on the checklist
p = mk({questions: ['Confirm permit date, municipality/county/local amendments.', 'Before facility/MAQ/occupancy review, supply owner-confirmed quantities.', 'Complete reviewer validation of evidence.', 'Real question about this product.']});
applyAutoRules(p, table); assert.deepEqual(p.questions, ['Real question about this product.']); assert.equal(p.projectNotes.length, 3);
assert.equal(projectChecklist({products: [p, {...p}]})[0].count, 2);
// decided materials are never touched
p = mk({reviewedBy: 'Cassie Joy', questions: ['Combustible dust: confirm by test data.']}); assert.deepEqual(applyAutoRules(p, table), []); assert.equal(p.questions.length, 1);
console.log('auto-rules tests passed');

// R7: older or wording-only reads are accepted when nothing else is open.
{
  const mk = qs => ({name: 'Old oil', reviewedBy: '', questions: qs, hazards: [{type: 'Combustible liquid', classification: 'Class II', rationale: 'x'}], physicalState: 'Liquid'});
  const OLD = 'Older (pre-2012) MSDS: hazards were read from its Section 3 wording. Verify them, or get the current SDS from the manufacturer.';
  let p = mk([OLD]); assert.deepEqual(applyAutoRules(p, {codes: {}}), ['R7']); assert.deepEqual(p.questions, []); assert.match(p.hazards[0].rationale, /Rule R7/);
  p = mk([OLD, 'Combustible dust: confirm by test data.']); applyAutoRules(p, {codes: {}}); assert.deepEqual(p.questions, [], 'dust goes to the owner, the old-sheet caution still drops');
  p = mk([OLD, 'H302 (harmful if swallowed): toxic only if the oral LD50 is 500 mg/kg or less.']); applyAutoRules(p, {codes: {}}); assert.equal(p.questions.length, 2, 'another open question keeps the sheet held');
  p = mk(['This is the pre-2012 OSHA MSDS form (Sections I to VIII). Its layout is not read; enter the hazards by hand.']); applyAutoRules(p, {codes: {}}); assert.equal(p.questions.length, 1);
}

// R21: an aerosol with no stated level is Level 3.
{
  const p = {name: 'Spray paint', reviewedBy: '', physicalState: 'Aerosol', questions: ['Aerosol: the SDS gives no aerosol Level (1, 2 or 3). Determine it before using quantities.', 'Older (pre-2012) MSDS: hazards were read from its Section 3 wording. Verify them, or get the current SDS from the manufacturer.'],
    hazards: [{type: 'Flammable aerosol', classification: 'Level not determined', rationale: 'x', codeReference: 'IFC'}]};
  const fired = applyAutoRules(p, {codes: {}});
  assert.ok(fired.includes('R21') && fired.includes('R7'), 'R21 settles the level, then R7 accepts the older sheet');
  assert.deepEqual(p.questions, []);
  assert.deepEqual(p.hazards.map(h => h.type + ' ' + h.classification), ['Flammable aerosol Level 3']);
}
console.log('ok R21');
