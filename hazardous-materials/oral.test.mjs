import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {settleOral, mixtureOral} from './oral.mjs';
import {productOral} from './sds-reader.mjs';
import {checkCas} from './cas-check.mjs';
const load = f => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const table = load('cas-hazards.json'), ld50 = load('oral-ld50.json');
assert.ok(Object.keys(ld50.mgkg).length > 11000);
assert.equal(ld50.mgkg['111-76-2'], 470); // CATMoS said 1325; an ECHA study at 470 is under the 500 limit, so the lower value is used
assert.equal(ld50.lowered['111-76-2'], 1325);
assert.equal(ld50.mgkg['100-00-5'], 51);  // CATMoS values that no study contradicts are unchanged
assert.ok(Object.keys(ld50.mgkg).length > 14900);
assert.equal(ld50.mgkg['7631-86-9'], 3584.28);   // amorphous silica, from ToxValDB (ECHA IUCLID)
assert.equal(ld50.over['100-10-7'], 2000);      // only a lower bound exists for this one
assert.ok(!('100-10-7' in ld50.mgkg) && !Object.keys(ld50.over).some(c => c in ld50.mgkg));

const q = 'H302 (harmful if swallowed): toxic only if the oral LD50 is 500 mg/kg or less.';
const mat = components => ({name: 'X', cas: '', components, physicalState: 'Liquid', questions: [q], reviewedBy: '',
  hazards: [{type: 'Toxic', classification: 'liquid', confirm: true, codeReference: 'IFC', rationale: 'Read by fixed rules'}]});
const run = (components, read = {}) => { const p = mat(components); settleOral(p, read, table, ld50); return p; };
const types = p => p.hazards.map(h => h.type).join('|');

// Ethylene glycol: labelled H302, measured rat value far above the limit. The CAS check must not bring toxic back.
let p = run('Ethylene glycol (CAS 107-21-1) 90-100%');
assert.equal(types(p), 'No applicable code hazard identified'); assert.deepEqual(p.questions, []); assert.ok(p.hazards[0].calculated);
checkCas(p, table); assert.ok(!p.hazards.some(h => /toxic/i.test(h.type)));

// An ingredient with only a "more than" bound is counted at that bound and the result says so.
let m = mixtureOral({components: 'Mystery (CAS 100-10-7) 60%; Ethylene glycol (CAS 107-21-1) 40%'}, table, ld50);
assert.ok(m.safe && m.used.some(x => /more than 2000 mg\/kg/.test(x)), JSON.stringify(m));

// Glutaraldehyde at 100%: the measured values alone put it under 500, so it is toxic and nobody needs to decide.
p = run('Glutaraldehyde (CAS 111-30-8) 100%');
assert.equal(types(p), 'Toxic'); assert.deepEqual(p.questions, []); assert.ok(!p.hazards[0].confirm); assert.match(p.oralNote, /counted as toxic/);
// Between 500 and 900 a person still decides.
p = run('1,2-Dichloroethane (CAS 107-06-2) 100%');
assert.equal(types(p), 'Toxic'); assert.match(p.questions[0], /Not settled by calculation: the calculated value is about 725/);
// A value that is only a guess for an H302 ingredient never settles it.
// Rule R9: no oral value at or under 500 anywhere, and nothing listed as toxic by swallowing: H302 (Category 4, above 300) is not counted as toxic.
for (const c of ['Ethanol (CAS 64-17-5) 1-5%', 'Ethylene glycol (CAS 107-21-1) 30%; Mystery (CAS 9999999-99-9) 40%', '']) {
  p = run(c); assert.deepEqual(p.questions, [], c); assert.match(p.oralNote, /rule R9/, c);
}
p = run('Ethylene glycol (CAS 107-21-1) 50%', {secretIngredient: true}); assert.deepEqual(p.questions, []); assert.match(p.oralNote, /rule R9/);
// A printed oral value at or under 500 anywhere on the SDS keeps R9 away.
assert.match(run('Ethanol (CAS 64-17-5) 1-5%', {oralLow: 450}).questions[0], /do not explain/);
assert.match(run('', {oralLow: 300}).questions[0], /no ingredients/);
// A value above 500 does not.
assert.deepEqual(run('Ethanol (CAS 64-17-5) 1-5%', {oralLow: 1500}).questions, []);

// The product value on the SDS wins.
p = run('Glutaraldehyde (CAS 111-30-8) 100%', {productOral: {value: 1200, over: false}});
assert.deepEqual(p.questions, []); assert.ok(p.oralSafe);
p = run('Ethylene glycol (CAS 107-21-1) 50%', {productOral: {value: 450, over: false}});
assert.equal(types(p), 'Toxic'); assert.deepEqual(p.questions, []); assert.ok(!p.hazards[0].confirm);

assert.deepEqual(productOral('Acute oral toxicity : Acute toxicity estimate: > 2,000 mg/kg'), {value: 2000, over: true});
assert.deepEqual(productOral('ATEmix (oral) 1234 mg/kg'), {value: 1234, over: false});
assert.equal(productOral('Components:\nAcute oral toxicity : Acute toxicity estimate: 500 mg/kg'), null);
assert.equal(productOral('107-21-1\nATE oral 500 mg/kg'), null);
assert.equal(productOral('ATE (dermal) 1100 mg/kg'), null);
assert.equal(productOral('ATEmix (oral) 1.923 mg/kg'), null);
console.log('oral tests passed');
