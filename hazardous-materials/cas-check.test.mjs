import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkCas, partConc} from './cas-check.mjs';
const table = JSON.parse(readFileSync(new URL('cas-hazards.json', import.meta.url)));
assert.equal(table.codes['7664-93-9'], 'H314');
assert.match(table.codes['108-95-2'], /H301.*H314/);
const mat = (components, hazards = []) => ({name: 'X', cas: '', components, hazards, questions: [], reviewedBy: 'a', reviewedAt: 'b'});
const none = {type: 'No applicable code hazard identified', classification: 'Not applicable', codeReference: 'IFC'};
let p = mat('Phenol (CAS 108-95-2) 1-5%', [none]);
assert.ok(checkCas(p, table));
assert.ok(p.hazards.every(h => h.fromCasTable) && p.hazards.some(h => h.type === 'Corrosive') && p.sdsNone);
assert.match(p.questions[0], /Phenol 108-95-2 \(1-5%\)/);
assert.equal(p.reviewedBy, '');
assert.equal(checkCas(p, table), false, 'not repeated');
p = mat('Unlisted (CAS 7732-18-5)', [none]);
assert.equal(checkCas(p, table), false); assert.deepEqual(p.hazards, [none], 'never clears');
p = mat('Sulfuric acid (CAS 7664-93-9)', [{type: 'Corrosive', classification: 'liquid'}]);
assert.equal(checkCas(p, table), false, 'already on the SDS');
// Percentages printed before the CAS number, or after a bare one.
assert.equal(partConc('2-Butoxyethanol ≤5 (CAS 111-76-2)'), '≤5%');
assert.equal(partConc('Methanol Concentration [%] : 1.0 - 5.0 (CAS 67-56-1)'), '1.0 - 5.0%');
assert.equal(partConc('methyl alcohol 67-56-1 30-60 wt%'), '30-60%');
assert.equal(partConc('triethanol 5 - 10 (CAS 4719-04-4)'), '5 - 10%');
assert.equal(partConc('Fatty acids C10-16 (CAS 68603-42-9)'), '', 'a chain length is not a percentage');
assert.equal(partConc('Resin (CAS 25068-38-6) 700'), '700', 'a bare number stays without a % sign');
p = mat('2-Butoxyethanol ≤5 (CAS 111-76-2)', [none]);
checkCas(p, table);
assert.ok(!p.questions.length && p.casCleared.some(x => /too dilute/.test(x)), 'percentage before the CAS number is read');
// Rule R10: corrosive ingredients count at 5% in total, or 1% at extreme pH.
const sds = {type: 'Flammable liquid', classification: 'Class IC', codeReference: 'IFC'};
p = mat('Acetic acid (CAS 64-19-7) 1 - < 5%', [none]);
checkCas(p, table);
assert.ok(!p.hazards.some(h => h.type === 'Corrosive'), 'R10: under 5% is not corrosive');
p = {...mat('Acetic acid (CAS 64-19-7) 1 - < 5%', [none]), ph: '2'};
checkCas(p, table);
assert.ok(p.hazards.some(h => h.type === 'Corrosive'), 'R10: pH 2 keeps the 1% limit');
p = mat('Acetic acid (CAS 64-19-7) 1 - 5%', [none]);
checkCas(p, table);
assert.ok(p.hazards.some(h => h.type === 'Corrosive'), 'R10: a range that reaches 5% stays');
// Rule R11: a toxic or corrosive CAS printed outside Section 3 is under 1%.
const outside = extra => ({...mat('Ethanol (CAS 64-17-5) 5-10%', [sds]), cas: '64-17-5; 1310-73-2; 50-00-0', section3Cas: ['64-17-5'], ...extra});
p = outside({});
checkCas(p, table);
assert.ok(!p.hazards.some(h => h.type === 'Corrosive') && p.casCleared.some(x => /Rule R11/.test(x)), 'R11 clears sodium hydroxide outside Section 3');
assert.ok(p.hazards.some(h => h.type === 'Highly toxic'), 'R11 keeps highly toxic (formaldehyde H330)');
p = outside({section3Cas: undefined});
checkCas(p, table);
assert.ok(p.hazards.some(h => h.type === 'Corrosive'), 'R11 needs the ingredient section read by the app');
p = outside({section3Cas: ['64-17-5', '1310-73-2']});
checkCas(p, table);
assert.ok(p.hazards.some(h => h.type === 'Corrosive'), 'R11 does not apply when the CAS is printed in Section 3');
p = outside({components: '', section3Cas: [], section3Empty: true});
checkCas(p, table);
assert.ok(!p.hazards.some(h => h.type === 'Corrosive'), 'R11 applies when Section 3 says the product has no hazardous ingredients');
p = outside({components: '', section3Cas: []});
checkCas(p, table);
assert.ok(p.hazards.some(h => h.type === 'Corrosive'), 'an empty ingredient list without that statement proves nothing');
p = outside({questions: ['SDS Section 2 (Hazard identification) heading was not found. Enter the hazards by hand or check the document.']});
checkCas(p, table);
assert.ok(p.hazards.some(h => h.type === 'Corrosive'), 'R11 needs a clean hazard-section read');
console.log('cas-check tests passed');

// Low-concentration swallowing rule: dilute CAS hits default to not toxic.
{
  const {checkCas, upperPercent} = await import('./cas-check.mjs');
  const {components} = await import('./sds-reader.mjs');
  const eq = (a, b, why) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(why + ': ' + JSON.stringify(a)); };
  const table = {version: 't', source: 't', codes: {'69-72-7': 'H302', '108-95-2': 'H301 H314', '7732-18-5': 'H300', '67-56-1': 'H301 H311'}};
  const run = (components) => {
    const p = {name: 'X', cas: '', components, questions: [], hazards: [{type: 'No applicable code hazard identified', codeReference: 'IBC'}]};
    checkCas(p, table); return p.hazards.map(h => h.type).sort().join('|');
  };
  const NONE = 'No applicable code hazard identified';
  eq(run('A (CAS 69-72-7) < 0.5%'), NONE, 'dilute H302');
  eq(run('A (CAS 7732-18-5) 0.005%'), NONE, 'dilute H300');
  eq(run('A (CAS 7732-18-5) 0.1%'), 'Highly toxic', 'at the limit stays');
  eq(run('A (CAS 7732-18-5) < 0.1%'), NONE, 'below the limit clears');
  eq(run('A (CAS 7732-18-5)'), 'Highly toxic', 'no percentage stays');
  eq(run('A (CAS 108-95-2) 3'), 'Corrosive|Toxic', 'number without % stays');
  eq(run('A (CAS 108-95-2) 1%'), NONE, 'corrosive under 5% clears (rule R10)');
  eq(run('A (CAS 108-95-2) 5%'), 'Corrosive', 'corrosive at 5% stays');
  eq(run('A (CAS 67-56-1) 1%'), NONE, 'dilute skin hit clears');
  eq(run('A (CAS 108-95-2) 15%; B (CAS 69-72-7) 40%').includes('Toxic'), true, 'ingredients add up');
  eq(upperPercent('>= 1 - < 5%'), {value: 5, below: true}, 'range upper');
  eq(upperPercent('> 5%'), null, 'open ended');
  eq(components('Phenol 108-95-2 >=1 - <25%')[0].conc, '>=1 - <25%', 'EU range read in full');
  eq(components('Phenol 108-95-2 3')[0].conc, '3', 'no invented percent');
  console.log('ok low concentration rule');
}

// Skin, corrosive, oxidizer and physical-state defaults.
{
  const {checkCas} = await import('./cas-check.mjs');
  const table = {version: 't', source: 't', codes: {'67-56-1': 'H311', '1310-73-2': 'H314', '7722-84-1': 'H271', '74-98-6': 'H220', '64-17-5': 'H225', '7732-18-5': 'H330'}};
  const run = (components, physicalState = 'Liquid', name = 'X') => {
    const p = {name, cas: '', components, physicalState, questions: [], hazards: [{type: 'No applicable code hazard identified', codeReference: 'IBC'}]};
    checkCas(p, table); return p.hazards.map(h => h.type === 'Oxidizer' ? h.classification.split(' (')[0] : h.type).sort().join('|');
  };
  const NONE = 'No applicable code hazard identified';
  const eq = (a, b, why) => { if (a !== b) throw Error(why + ': ' + a); };
  eq(run('A (CAS 67-56-1) 10%'), NONE, 'dilute skin');
  eq(run('A (CAS 67-56-1) 40%'), 'Toxic', 'strong skin');
  eq(run('A (CAS 1310-73-2) < 1%'), NONE, 'dilute corrosive');
  eq(run('A (CAS 1310-73-2) 1 - 5%'), 'Corrosive', 'corrosive stays');
  eq(run('A (CAS 7722-84-1) 3%'), NONE, 'weak peroxide');
  eq(run('A (CAS 7722-84-1) 35%'), 'Class 2', 'peroxide band');
  eq(run('A (CAS 74-98-6) 5%'), NONE, 'gas in a liquid');
  eq(run('A (CAS 74-98-6) 5%', 'Liquid', 'Liquefied petroleum'), 'Flammable gas', 'liquefied keeps');
  eq(run('A (CAS 64-17-5) 5%', 'Solid'), NONE, 'solvent in a solid');
  eq(run('A (CAS 64-17-5) 5%', 'Liquid'), NONE, 'SDS with no code hazard governs flammability');
  eq(run('A (CAS 7732-18-5) 0.5%'), 'Highly toxic', 'inhalation at 0.5% stays');
  console.log('ok other hazard defaults');
}

// Gels, pastes and greases are not treated as plain solids.
{
  const {checkCas} = await import('./cas-check.mjs');
  const {readSds} = await import('./sds-reader.mjs');
  const {needsRecheck} = await import('./bulk-auto.mjs');
  const table = {version: 't', source: 't', codes: {'64-17-5': 'H225'}};
  const run = (extra) => {
    const p = {name: 'X', cas: '', components: 'A (CAS 64-17-5) 40%', physicalState: 'Solid', questions: [], hazards: [], ...extra};
    checkCas(p, table); return p.hazards.map(h => h.type).join('|');
  };
  const eq = (a, b, why) => { if (a !== b) throw Error(why + ': ' + a); };
  eq(run({}), '', 'plain solid clears');
  eq(run({softSolid: true}), 'Flammable liquid', 'soft by SDS');
  eq(run({name: 'Pipe joint paste'}), 'Flammable liquid', 'soft by name');
  eq(readSds([{number: 1, text: 'SECTION 2: Hazards\nNot classified as hazardous.\nSECTION 9: Physical and chemical properties\nPhysical state: Gel' + '\nStore in a cool dry place with ventilation and keep closed.'.repeat(6)}]).softSolid, true, 'reader flags gel');
  eq(needsRecheck({reviewedBy: '', lowRule: 2, hazards: [], casCleared: ['A 64-17-5: H225 does not apply to a solid product']}), true, 'already cleared items are rechecked');
  console.log('ok soft solids');
}

// Trace ingredients do not hold a product the SDS says is not hazardous.
{
  const fs = await import('node:fs');
  const {checkCas} = await import('./cas-check.mjs');
  const real = JSON.parse(fs.readFileSync(new URL('./cas-hazards.json', import.meta.url)));
  const NONE = 'No applicable code hazard identified';
  const run = (components, extra = {}) => {
    const p = {name: 'Buffer', cas: '', physicalState: 'Liquid', components, questions: [], hazards: [{type: NONE, codeReference: 'IBC'}], ...extra};
    checkCas(p, real); return {types: p.hazards.map(h => h.type).sort().join('|'), q: p.questions.length};
  };
  const eq = (a, b, why) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(why + ': ' + JSON.stringify(a)); };
  const buffer = 'Methanol (CAS 67-56-1) <0.1%; Formaldehyde (CAS 50-00-0) <0.1%';
  eq(run(buffer), {types: NONE, q: 0}, 'the pH buffer clears');
  eq(run('Methanol (CAS 67-56-1) < 1%').types.includes('Flammable'), false, 'SDS not hazardous: flammable not counted');
  eq(run('Ethanol (CAS 64-17-5) 40%').types, NONE, 'flammable trusts the SDS');
  eq(run('Ethanol (CAS 64-17-5) 40%', {softSolid: true}).types, 'Flammable liquid', 'gel still reviewed');
  eq(run('Ethanol (CAS 64-17-5) 40%', {flashPointF: 90, physicalState: ''}).types, 'Flammable liquid', 'low flash point still reviewed');
  eq(run('Methanol (CAS 67-56-1) 15%').types, 'Toxic', 'H301 at 15% now reviewed');
  eq(run('Formaldehyde (CAS 50-00-0) 0.5%').types.includes('Highly toxic'), true, 'H330 at 0.5% still reviewed');
  const q = 'Ingredient hazard to confirm: Section 3 lists H330 (highly toxic), H225 (flammable liquid) for an ingredient, not shown for the product. Concentration decides.';
  eq(run(buffer, {questions: [q]}).q, 0, 'trace ingredient codes clear');
  eq(run('X (CAS 7732-18-5) <0.1%', {questions: [q]}).q, 1, 'codes with no known carrier stay held');
  eq(run('Methanol (CAS 67-56-1) 5%; Formaldehyde (CAS 50-00-0) 0.5%', {questions: [q]}).q >= 1, true, 'real amounts stay held');
  console.log('ok trace ingredients');
}

// Powder-only metal hazards, ingredient-code holds, and bare percentage columns.
{
  const {checkCas} = await import('./cas-check.mjs');
  const {components} = await import('./sds-reader.mjs');
  const table = JSON.parse((await import('node:fs')).readFileSync(new URL('cas-hazards.json', import.meta.url)));
  const ok = (v, why) => { if (!v) throw Error(why); };
  const none = () => ({type: 'No applicable code hazard identified', codeReference: 'IBC'});
  const run = o => { const p = {name: 'X', manufacturer: '', cas: '', physicalState: 'Solid', questions: [], hazards: [none()], ...o}; checkCas(p, table); return p; };
  const al = 'Aluminum (CAS 7429-90-5) 5%';
  ok(!run({name: 'MIG welding wire', components: al}).questions.length, 'solid wire is not pyrophoric');
  ok(!run({name: 'Rod stock', physicalState: '', components: al}).questions.length, 'rod with no state read');
  ok(run({name: 'NiCrAlY GA', components: al}).hazards.some(h => h.type === 'Pyrophoric'), 'solid with no article form stays');
  for (const o of [{name: 'Aluminum powder'}, {name: 'Amdry 8670'}, {powderForm: true}, {physicalState: ''}, {physicalState: 'Solid', name: 'Aluminum flake'}, {physicalState: 'Liquid', components: 'Aluminum (CAS 7429-90-5) 60%'},
    {hazards: []}, {questions: ['SDS Section 2 (Hazard identification) heading was not found.']}])
    ok(run({components: al, ...o}).hazards.some(h => h.type === 'Pyrophoric'), 'metal hazard kept: ' + JSON.stringify(o));
  {
    const alloy = 'nickel (CAS 7440-02-0) 65%; chromium (CAS 7440-47-3) 15%; cobalt (CAS 7440-48-4) 10%; aluminum (CAS 7429-90-5) 3.5%';
    const has = o => run({name: 'Alloy blend X', physicalState: 'Solid', components: alloy, ...o}).hazards.some(h => h.type === 'Pyrophoric');
    ok(!has({}), 'rule R6: aluminum bound in a nickel alloy is not free powder');
    ok(has({components: alloy.replace('3.5%', '30%')}), 'alloy: more than 15% metal keeps the powder codes');
    ok(has({components: 'aluminum (CAS 7429-90-5) 3.5%; nickel (CAS 7440-02-0) 20%; iron (CAS 7439-89-6) 10%'}), 'alloy: other metals under half keeps the codes');
    ok(!has({components: 'aluminum (CAS 7429-90-5) 3.5%; nickel (CAS 7440-02-0) 96%'}), 'alloy: one base metal is enough (rule R13)');
    ok(has({components: alloy.replace('3.5%', '')}), 'alloy: unread percentage keeps the codes');
    ok(!has({name: 'Nickel anti-seize paste'}), 'rule R12: metal held in a paste');
  }
  ok(!run({name: 'Silver paint', components: al, physicalState: 'Liquid', hazards: [{type: 'Flammable liquid', classification: 'Class IB', calculated: false}]}).hazards.some(h => h.type === 'Pyrophoric'), 'rule R6: aluminum suspended in a liquid coating is not the dry powder');
  ok(run({components: 'Sodium (CAS 7440-23-5) 5%'}).hazards.some(h => h.type === 'Water-reactive'), 'sodium is reactive as a solid');

  const hold = (codes, o) => run({physicalState: 'Liquid', questions: ['Ingredient hazard to confirm: Section 3 lists ' + codes + ' for an ingredient, not shown for the product.'], ...o})
    .questions.some(q => q.startsWith('Ingredient'));
  const corrosive = [{type: 'Corrosive', codeReference: 'IBC'}];
  ok(!hold('H302 (toxic)', {hazards: corrosive, components: 'Ethylene glycol (CAS 107-21-1) 10%'}), 'dilute ingredient code');
  ok(hold('H302 (toxic)', {hazards: corrosive, components: 'Ethylene glycol (CAS 107-21-1) 90%'}), 'concentrated stays');
  ok(hold('H302 (toxic)', {hazards: corrosive, components: 'Ethylene glycol (CAS 107-21-1)'}), 'unread percentage stays');
  ok(!hold('H225 (flammable liquid)', {hazards: corrosive, components: 'Ethanol (CAS 64-17-5) 10%'}), 'mixture flash point trusted');
  ok(hold('H225 (flammable liquid)', {hazards: corrosive, flashPointF: 90, components: ''}), 'low flash point stays');
  ok(hold('H225 (flammable liquid)', {hazards: [], components: ''}), 'no product result stays');
  ok(hold('H314 (corrosive)', {components: 'Sodium hydroxide (CAS 1310-73-2) 5%'}), 'corrosive at 5% stays');

  const rows = t => components(t).map(c => c.conc).join(' ');
  ok(rows('Nickel 7440-02-0 60\nTungsten 7440-33-7 30\nCobalt 7440-48-4 10') === '60% 30% 10%', 'bare column adding to 100');
  ok(rows('Nickel 7440-02-0 1\nTungsten 7440-33-7 1\nCobalt 7440-48-4 5') === '1 1 5', 'footnote numbers stay bare');
}

{ // dilute cumene hydroperoxide is neither an organic peroxide nor corrosive; stronger is held
  const real = JSON.parse(readFileSync(new URL('cas-hazards.json', import.meta.url)));
  const make = conc => ({name: 'Threadlocker', cas: '80-15-9', components: 'Cumene hydroperoxide (CAS 80-15-9) ' + conc, physicalState: 'Liquid', questions: [], hazards: [{type: 'No applicable code hazard identified'}]});
  const weak = make('1 - 5%');
  checkCas(weak, real);
  assert.ok(!weak.hazards.some(h => h.type === 'Organic peroxide' || h.type === 'Corrosive'));
  const strong = make('10 - 20%');
  checkCas(strong, real);
  assert.ok(strong.hazards.some(h => h.type === 'Organic peroxide'));
  assert.ok(strong.hazards.some(h => h.type === 'Corrosive'));
}

// Rule R1: the SDS classifies the product as a whole, so a small ingredient flammable code the product does not carry is not counted.
{
  const {checkCas} = await import('./cas-check.mjs');
  const table = JSON.parse((await import('node:fs')).readFileSync(new URL('cas-hazards.json', import.meta.url)));
  const run = (components, o = {}) => { const p = {name: 'X', manufacturer: '', cas: '', physicalState: 'Liquid', questions: [], hazards: [{type: 'Corrosive', classification: 'liquid', codeReference: 'IFC'}], components, ...o}; checkCas(p, table); return p; };
  let p = run('Phosphoric acid (CAS 7664-38-2) 10-30%; 2-Propanol (CAS 67-63-0) 0.1-1.0%');
  if (p.questions.length || !p.casCleared?.some(x => /^Rule R1.*H225/.test(x))) throw Error('R1 should clear a small flammable ingredient: ' + JSON.stringify(p.casCleared));
  p = run('Phosphoric acid (CAS 7664-38-2) 10-30%; 2-Propanol (CAS 67-63-0) 40%');
  if (!p.hazards.some(h => h.type === 'Flammable liquid')) throw Error('R1 must not clear a 40% flammable ingredient');
  p = run('Phosphoric acid (CAS 7664-38-2) 10-30%; 2-Propanol (CAS 67-63-0)');
  if (!p.hazards.some(h => h.type === 'Flammable liquid')) throw Error('R1 must not clear an unread percentage');
  p = run('Phosphoric acid (CAS 7664-38-2) 10-30%; 2-Propanol (CAS 67-63-0) 1%', {questions: ['No hazard statement, GHS class or hazard wording could be read from Section 2.']});
  if (!p.hazards.some(h => h.type === 'Flammable liquid')) throw Error('R1 needs a clean Section 2 read');
  console.log('ok rule R1');
}
// Metal powder rules R12-R15.
{
  const ok = (cond, why) => { if (!cond) throw Error(why); };
  const base = {name: 'X', cas: '', physicalState: 'Solid', hazards: [none], questions: [], reviewedBy: '', reviewedAt: ''};
  const run = extra => { const p = {...structuredClone(base), ...extra}; checkCas(p, table); return p; };
  const powder = p => p.hazards.some(h => /Flammable solid|Pyrophoric|Water-reactive/.test(h.type));
  ok(!powder(run({name: 'Anti-Seize Paste', softSolid: true, components: 'Grease (CAS 64742-65-0) 60%; Aluminum (CAS 7429-90-5) 1 - 5%'})), 'R12: aluminium in a paste');
  ok(powder(run({name: 'Aluminium Paste', softSolid: true, components: 'Aluminum (CAS 7429-90-5) 60 - 70%'})), 'R12: over 50% stays');
  ok(!powder(run({name: 'Nickel aluminium composite', powderForm: true, components: 'Nickel (CAS 7440-02-0) 94%; Aluminum (CAS 7429-90-5) 5%'})), 'R13: aluminium bound in a nickel alloy powder');
  ok(powder(run({name: 'Aluminium master alloy', powderForm: true, components: 'Chromium (CAS 7440-47-3) 30 - 96%; Aluminum (CAS 7429-90-5) 4-70%'})), 'R13: over 15% stays');
  const own = run({name: 'Alloy powder', powderForm: true, hazards: [{type: 'Water-reactive', classification: 'Class 1', codeReference: 'IFC'}], components: 'Silicon (CAS 7440-21-3) 12%; Aluminum (CAS 7429-90-5)'});
  ok(!own.hazards.some(h => h.fromCasTable && /Pyrophoric/.test(h.type)) && own.hazards.some(h => h.type === 'Water-reactive'), 'R13: the SDS powder classification stands, element codes are not added');
  ok(!powder(run({name: 'Alloy powder 304L', powderForm: true, cas: '7723-14-0', components: 'Chromium (CAS 7440-47-3) 10-25%; Nickel (CAS 7440-02-0) 10%; Manganese (CAS 7439-96-5) ≤ 2.5%'})), 'R14: trace phosphorus in an alloy');
  ok(powder(run({name: 'Red phosphorus', cas: '7723-14-0', components: 'Phosphorus (CAS 7723-14-0) 99%'})), 'R14: phosphorus itself stays');
  ok(!powder(run({name: 'Turbaloy 918', solidArticle: true, components: 'Cobalt (CAS 7440-48-4) 42; Aluminum (CAS 7429-90-5) 0.10'})), 'R15: the SDS says wire or rod');
  ok(!powder(run({name: 'Stainless', components: 'Iron (CAS 0007439-89-6) 50 - 75%; Chromium (CAS 0007440-47-3) 10 - 25%; Nickel (CAS 0007440-02-0) 10 - 25%; Aluminum (CAS 0007429-90-5) 1 - 5%; Calcium (CAS 7440-70-2) 1 - 5%'})), 'zero-padded CAS numbers and calcium in an alloy');
  console.log('ok metal powder rules R12-R15');
}
{ // the SDS's own row codes settle an ingredient-code hold; aerosols keep inhalation hits
  const q = 'Ingredient hazard to confirm: Section 3 lists H302 (toxic), H331 (toxic) for an ingredient, not shown for the product.';
  const base = {name: 'Paint', cas: '', physicalState: 'Liquid', reviewedBy: '', reviewedAt: '', components: 'Distillate (CAS 64742-47-8) 25-50%; Methyl Ethyl Ketoxime (CAS 96-29-7) 0.1-1.0%', section3Codes: {'96-29-7': ['H302', 'H312', 'H331']}};
  let p = {...base, hazards: [{type: 'Combustible liquid', classification: 'Class II'}], questions: [q]};
  checkCas(p, table);
  if (p.questions.some(x => x.startsWith('Ingredient'))) throw Error('row codes at 1% settle H302 and H331 in a liquid');
  p = {...base, hazards: [{type: 'Flammable aerosol', classification: 'Level 3'}], questions: [q]};
  checkCas(p, table);
  if (p.questions.some(x => x.startsWith('Ingredient'))) throw Error('rule R17: an aerosol spray takes the mist limits');
  p = {...base, physicalState: 'Gas', hazards: [{type: 'Compressed gas', classification: 'Liquefied'}], questions: [q]};
  checkCas(p, table);
  if (!p.questions.some(x => x.startsWith('Ingredient'))) throw Error('a gas product keeps its inhalation hit');
  console.log('ok row codes and aerosols');
}

// Rule R18: hydrogen chloride's anhydrous-gas H331 is not counted; the acid's corrosive code still applies.
{
  const corrosive = {type: 'Corrosive', classification: 'liquid', codeReference: 'IFC'};
  let q = {...mat('Hydrochloric acid (CAS 7647-01-0) 35-38%', [corrosive]), physicalState: 'Liquid'};
  checkCas(q, table);
  assert.ok(!q.hazards.some(h => h.type === 'Toxic') && q.casCleared.some(x => /Rule R18/.test(x)), 'R18 drops H331 for hydrochloric acid');
  q = {...mat('Hydrochloric acid (CAS 7647-01-0) 3.65%', [{type: 'Corrosive to metals', classification: 'Category 1', codeReference: 'IFC'}]), physicalState: 'Liquid', ph: '0.5'};
  checkCas(q, table);
  assert.ok(q.hazards.some(h => h.type === 'Corrosive'), 'R18 leaves the corrosive limit in place');
}
// Rule R19: an ingredient with a health code that Section 3 does not list is taken as under 1%, also for its physical hits.
{
  const liquid = {type: 'Combustible liquid', classification: 'Class IIIB', codeReference: 'IFC'};
  const base = {...mat('Dipropylene glycol monobutyl ether (CAS 29911-28-2) 1-25%', [liquid]), cas: '29911-28-2; 7722-84-1', section3Cas: ['29911-28-2'], physicalState: 'Liquid'};
  let q = {...base};
  checkCas(q, table);
  assert.ok(!q.hazards.some(h => h.type === 'Oxidizer') && q.casCleared.some(x => /Rule R19/.test(x)), 'R19: hydrogen peroxide not in Section 3 is under 1%, so not an oxidizer');
  q = {...base, section3Cas: undefined};
  checkCas(q, table);
  assert.ok(q.hazards.some(h => h.type === 'Oxidizer'), 'R19 needs the ingredient section read');
}
console.log('ok rules R18-R19');
