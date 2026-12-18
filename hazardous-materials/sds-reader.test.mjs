import test from 'node:test';
import assert from 'node:assert/strict';
import {readSds, splitSections, flashPoint, boilingPointF, phOf, components} from './sds-reader.mjs';

const pg = (...t) => t.map((text, i) => ({number: i + 1, text}));
const FILL = 'This safety data sheet is provided for the product named above. '.repeat(8);

const acetone = pg(
`SAFETY DATA SHEET
SECTION 1: IDENTIFICATION
Product identifier: Acetone, ACS grade
${FILL}
SECTION 2: HAZARDS IDENTIFICATION
GHS Classification
Flammable liquids (Category 2)
Serious eye irritation (Category 2A)
Specific target organ toxicity - single exposure (Category 3)
Hazard statements
H225 Highly flammable liquid and vapour.
H319 Causes serious eye irritation.
H336 May cause drowsiness or dizziness.
SECTION 3: COMPOSITION/INFORMATION ON INGREDIENTS
Chemical name              CAS No.        Concentration
Acetone                    67-64-1        >99 %`,
`SECTION 7: HANDLING AND STORAGE
Conditions for safe storage: Store in a cool, well-ventilated place. Keep container tightly closed.
SECTION 9: PHYSICAL AND CHEMICAL PROPERTIES
Physical state: Liquid
pH: Not applicable
Initial boiling point and range: 56 °C (133 °F)
Flash point: -20 °C (-4 °F) closed cup
SECTION 10: STABILITY AND REACTIVITY
Incompatible materials: Strong oxidizers, strong acids, strong bases
SECTION 14: TRANSPORT INFORMATION
UN number: UN1090
Proper shipping name: Acetone
Class: 3
Packing group: II
SECTION 15: REGULATORY INFORMATION`);

test('acetone: flammable liquid Class IB from flash point and boiling point, with page evidence', () => {
  const r = readSds(acetone, {basis: 'IBC Chapter 3', edition: '2024'});
  const h = r.hazards.find(h => h.type === 'Flammable liquid');
  assert.equal(h.classification, 'Class IB');
  assert.equal(h.category, 'Physical');
  assert.match(h.sdsEvidence, /Section 2 \(p\.1\).*H225/);
  assert.match(h.sdsEvidence, /Section 9 \(p\.2\)/);
  assert.ok(!r.hazards.some(x => x.category === 'Health'), 'eye irritation is not an IBC health hazard');
  assert.equal(r.components, 'Acetone (CAS 67-64-1) >99%');
  assert.equal(r.physicalState, 'Liquid');
  assert.match(r.generalNotes, /UN1090/);
  assert.match(r.incompatibilities, /Strong oxidizers/);
});

test('flash point rules: IA, IB, IC, II, IIIA, IIIB by flash and boiling point', () => {
  const cls = (fp, bp) => readSds(pg(`SECTION 2: HAZARDS IDENTIFICATION\n${FILL}\nH225\nSECTION 9: PHYSICAL AND CHEMICAL PROPERTIES\nPhysical state: Liquid\nBoiling point: ${bp} °F\nFlash point: ${fp} °F`), {}).hazards[0].classification;
  assert.equal(cls(20, 90), 'Class IA');
  assert.equal(cls(60, 150), 'Class IB');
  assert.equal(cls(80, 300), 'Class IC');
  assert.equal(cls(110, 300), 'Class II');
  assert.equal(cls(150, 400), 'Class IIIA');
  assert.equal(cls(250, 600), 'Class IIIB');
  assert.equal(cls(99.9, 300), 'Class IC');
  assert.equal(cls(100, 300), 'Class II');
  assert.equal(cls(140, 400), 'Class IIIA');
  assert.equal(cls(200, 600), 'Class IIIB');
});

test('an oil that says "not classified" is still a combustible liquid by flash point', () => {
  const r = readSds(pg(`2. Hazard identification\n${FILL}\nNot classified as hazardous according to OSHA HCS 2012.\n9. Physical and chemical properties\nPhysical State: Liquid\nFlashpoint: (Cleveland Open Cup) 200 °C (392 °F) (Minimum)`), {});
  assert.deepEqual(r.hazards.map(h => [h.type, h.classification]), [['Combustible liquid', 'Class IIIB']]);
});

test('corrosive acid liquid, toxic, oxidizer solid, highly toxic', () => {
  const sec = (h, state, extra = '') => pg(`SECTION 2 - HAZARD(S) IDENTIFICATION\n${FILL}\n${h}\nSECTION 9 - PHYSICAL AND CHEMICAL PROPERTIES\nPhysical state: ${state}\npH: 0.5 ${extra}`);
  const acid = readSds(sec('H290 H314 Causes severe skin burns and eye damage.', 'Liquid'), {});
  assert.ok(acid.hazards.some(h => h.type === 'Corrosive' && h.classification === 'liquid'));
  assert.equal(acid.ph, '0.5');
  const tox = readSds(sec('H301 H311', 'Liquid'), {});
  assert.ok(tox.hazards.some(h => h.type === 'Toxic' && h.classification === 'liquid'));
  const ox = readSds(sec('Oxidizing solids (Category 2)\nH272 May intensify fire; oxidiser.', 'Solid'), {});
  assert.ok(ox.hazards.some(h => h.type === 'Oxidizer' && h.classification === 'Class 2'));
  const ht = readSds(sec('H300 Fatal if swallowed', 'Solid'), {});
  assert.ok(ht.hazards.some(h => h.type === 'Highly toxic' && h.classification === 'solid'));
});

test('missing information becomes a question, never a guess', () => {
  const noFp = readSds(pg(`SECTION 2: HAZARDS IDENTIFICATION\n${FILL}\nH226 Flammable liquid and vapour\nSECTION 9: PHYSICAL AND CHEMICAL PROPERTIES\nPhysical state: Liquid\nFlash point: No data available`), {});
  assert.match(noFp.questions.join(' '), /No flash point was read/);
  const blank = readSds(pg('x'), {});
  assert.match(blank.questions.join(' '), /OCR/);
  assert.equal(blank.hazards.length, 0);
});

test('parsers', () => {
  assert.equal(flashPoint('Flash point: 38 °C (100 °F)').f, 100);
  assert.equal(flashPoint('Flash point 60 C').f, 140);
  assert.equal(flashPoint('Flash point: Not applicable').f, null);
  assert.equal(phOf('pH: 5.5 - 7.0 (1% solution)'), '5.5-7.0');
  assert.equal(phOf('pH: Not applicable'), '');
  assert.equal(components('Water 7732-18-5 60 - 70 %\nEthanol 64-17-5 30-40%').length, 2);
  assert.deepEqual(Object.keys(splitSections(acetone)).map(Number), [1, 2, 3, 7, 9, 10, 14, 15]);
});

import { physicalStateOf } from './sds-reader.mjs';
import { identityFromFileName } from './bulk-core.mjs';
test('real-packet regressions: aspiration wording is not acute oral toxicity; environmental-only is no code hazard; state before label; split heading letters', () => {
  const pg = t => [{ number: 1, text: t }];
  const asp = readSds(pg('1. IDENTIFICATION\nProduct Name: OIL X\n2. HAZARDS IDENTIFI CATION\nHazard Statements:\nH304: May be fatal if swallowed and enters airways.\n3. COMPOSITION / IN FORMATION ON INGREDI ENTS\nMineral oil 64742-54-7 90-100%\n9. PHYSICAL AND CHEMICAL PROPERTIES\nFlash Point: 400 °F\n'), {});
  assert.ok(!asp.hazards.some(h => h.type === 'Highly toxic'));
  const env = readSds(pg('1. IDENTIFICATION\nProduct Name: GREASE\n2. HAZARDS IDENTIFICATION\nH412: Harmful to aquatic life with long lasting effects.\n' + 'Precautionary Statements: Avoid release to the environment. Dispose of contents and container in accordance with local regulations.\n'.repeat(12) + '3. COMPOSITION\n'), {});
  assert.equal(env.hazards[0]?.type, 'No applicable code hazard identified');
  assert.equal(physicalStateOf('Liquid. Physical state\nStraw yellow Color'), 'Liquid');
  assert.equal(physicalStateOf('white powder Appearance:'), 'Solid');
  assert.deepEqual(identityFromFileName('LOCTITE#U00ae 242#U00ae THREADLOCKER_Henkel Corp.pdf'), { name: 'LOCTITE® 242® THREADLOCKER', manufacturer: 'Henkel Corp' });
});

{
  const {flashPoint, boilingPointF} = await import('./sds-reader.mjs');
  const eq = (a, b, what) => { if (Math.round(a) !== b) throw Error(what + ': ' + a + ' != ' + b); };
  eq(flashPoint('Flash Point   -6.00 \u00baF [ Test Method: Closed Cup]').f, -6, 'look-alike degree sign');
  eq(flashPoint('Flammability: Supports Combustion   17 Flash Point, \u00b0C:').f, 63, 'value before label');
  eq(boilingPointF('Boiling Range, \u00b0C:   -18 - 2,980'), 0, 'unit in label');
  console.log('ok flash point layouts');
}

// Layouts found in real SDSs that were not being read.
{
  const {readSds} = await import('./sds-reader.mjs');
  const check = (name, ok) => { if (!ok) throw Error('FAIL ' + name); console.log('ok ' + name); };
  const pad = '\nHandle with care and keep the container closed. Store in a cool dry place with adequate ventilation. '.repeat(4);
  const types = text => readSds([{number: 1, text: text + pad}]).hazards.map(h => h.type);
  check('non-flammable aerosol class table', types('SECTION 2: Hazards identification\nAEROSOLS - Category 3\nSECTION 3: Composition').includes('Aerosol'));
  check('combustible dust', types('SECTION 2: Hazards identification\nHazard statements: May form combustible dust concentrations in air\nSECTION 3: Composition').includes('Combustible dust'));
  const old = readSds([{number: 1, text: '1. IDENTIFICATION\n2. COMPOSITION/INFORMATION ON INGREDIENTS\nOil\n3. HAZARDS IDENTIFICATION\nMay cause cancer.\n4. FIRST AID MEASURES' + pad}]);
  check('old layout without the word SECTION is read and flagged for review', old.questions.some(q => /pre-2012/.test(q)));
  const paint = readSds([{number: 1, text: 'SECTION 1 - PRODUCT\nEMERGENCY OVERVIEW:\nExtremely flammable. HARMFUL OR FATAL IF SWALLOWED.\nSECTION 2 - COMPOSITION INFORMATION' + pad}]);
  check('"harmful or fatal if swallowed" is not read as highly toxic', !paint.hazards.some(h => h.type === 'Highly toxic'));
  check('a flammable warning without a class is held', paint.questions.some(q => /flammable/.test(q)));
}

// Irritation alone does not hold a sheet; anything beyond it still does.
{
  const {readSds} = await import('./sds-reader.mjs');
  const pad = '\nHandle with care and keep the container closed. Store in a cool dry place with adequate ventilation. '.repeat(4);
  const q = words => readSds([{number: 1, text: '1. IDENTIFICATION\n2. COMPOSITION\nx\n3. HAZARDS IDENTIFICATION\n' + words + '\n4. FIRST AID MEASURES\n9. PHYSICAL AND CHEMICAL PROPERTIES\nPhysical state: solid' + pad}]).questions.some(x => /pre-2012/.test(x));
  if (q('Dust may irritate eyes.')) throw Error('irritant only should not be held');
  if (q('May cause an allergic skin reaction.')) throw Error('sensitizer only should not be held');
  if (!q('Dust may irritate eyes. May cause cancer.')) throw Error('more than irritation must stay held');
  console.log('ok irritant-only rule');
}

// A period for a hyphen is still a CAS number when the check digit agrees.
{
  const {dashCas} = await import('./cas.mjs');
  for (const [i, o] of [['7631.86-9', '7631-86-9'], ['7631.86.9', '7631-86-9'], ['1344-28-1', '1344-28-1'], ['7631.86-8', '7631.86-8'], ['section 10.12.1', 'section 10.12.1'], ['CAS 7631.86-9.', 'CAS 7631-86-9.']])
    if (dashCas(i) !== o) throw Error('dashCas ' + i + ' gave ' + dashCas(i));
  console.log('ok CAS with period');
}

// An ingredient hazard that the product does not show goes to a person; the decision is recorded.
{
  const {readSds} = await import('./sds-reader.mjs');
  const {reviewQueue, decideReview} = await import('./bulk-auto.mjs');
  const {freshWorkspace, newProduct} = await import('./bulk-core.mjs?v=20261218a');
  const pad = '\nHandle with care and keep the container closed. Store in a cool dry place with adequate ventilation. '.repeat(4);
  const r = readSds([{number: 1, text: 'SECTION 2: Hazards identification\nH319 Causes serious eye irritation.\nSECTION 3: Composition\nPhenol 108-95-2 <1% H301 H314\nSECTION 9: Physical and chemical properties\nPhysical state: solid' + pad}]);
  if (!r.questions.some(q => /Ingredient hazard to confirm.*H301.*108-95-2/.test(q))) throw Error('ingredient hazard not queued: ' + r.questions.join('|'));
  const w = freshWorkspace(), p = newProduct('MAT-1', 'X', []);
  Object.assign(p, {identityStatus: 'Confirmed', hazards: r.hazards, questions: r.questions}); w.products.push(p);
  let threw = false; try { decideReview(w, 'MAT-1', 'accept', ''); } catch { threw = true; }
  const next = decideReview(w, 'MAT-1', 'accept', 'Kev');
  if (!threw || reviewQueue(w).length !== 1 || reviewQueue(next).length !== 0 || next.products[0].reviewedBy !== 'Kev') throw Error('review decision');
  console.log('ok ingredient hazard queue and decision');
}

test('health hazards are only corrosive, toxic and highly toxic; H302 goes to a person', () => {
  const sheet = (hz, tox = '') => readSds([{number: 1, text: 'SECTION 1: Identification\nProduct name: X\nSECTION 2: Hazard(s) identification\n' + hz + '\nSECTION 3: Composition\nWater 7732-18-5 100%\nSECTION 9: Physical and chemical properties\nPhysical state: Liquid\nAppearance and odour: clear colourless liquid with a mild characteristic odour. pH is not determined. Boiling point is not determined. Vapour pressure is not determined. Relative density is about one. Soluble in water in all proportions.\nSECTION 11: Toxicological information\n' + tox + '\nSECTION 12: Ecological information\nNone known for this product at all.'}]);
  const carc = sheet('H350 May cause cancer.\nH360 May damage fertility.');
  assert.deepEqual(carc.hazards.map(h => h.type), ['No applicable code hazard identified']);
  const harm = sheet('H302 Harmful if swallowed.', 'Oral LD50 rat: 1200 mg/kg');
  assert.ok(harm.hazards.some(h => h.type === 'Toxic' && h.confirm));
  assert.match(harm.questions.join(' '), /H302.*1200 mg\/kg/);
});

test('European registry numbers are not read as percentages', () => {
  assert.equal(components('Ethanol 64-17-5 200-578-6 603-002-00-5 30 - 60')[0].conc, '30 - 60%');
  assert.equal(components('Acetone 67-64-1 01-2119471330-49 10 - 20 %')[0].conc, '10 - 20%');
  assert.equal(components('Ethanol 64-17-5\n200-578-6\n60-100%')[0].conc, '60-100%');
});

test('a percentage column ahead of the name is read when the headings say so', () => {
  const rows = components('% by Weight Ingredient CAS Number EC Number Index Number GHS Classification\n65-85 Methanol 67-56-1 200-659-6 603-001-00-X Flam. Liq. 2\nProprietary additive 67-63-0 200-661-7 Eye Irrit. 2');
  assert.deepEqual(rows.map(r => [r.name, r.conc]), [['Methanol', '65-85%'], ['Proprietary additive', '']]);
});

test('percentage between name and CAS, decimal commas, wrapped registry numbers', () => {
  const metco = components('Ingredient name % Identifiers\nnickel 94 7440-02-0\naluminium 4 - 5 7429-90-5');
  assert.deepEqual(metco.map(r => [r.name, r.conc]), [['nickel', '94%'], ['aluminium', '4 - 5%']]);
  assert.equal(components('Cumene hydroperoxide\n80-15-9\n0,1 - < 1 %')[0].conc, '0.1 - < 1%');
  assert.equal(components('EDTA Na4 64-02-8 200-573-9\n607-428-\n00-2\n10 - 25%')[0].conc, '10 - 25%');
});

test('"may be harmful if swallowed" is not H302, and "greater than 93 C" is Class IIIB', () => {
  const sheet = readSds(pg(`SECTION 2: HAZARDS IDENTIFICATION\nHighly flammable liquid and vapour\nMay be harmful if swallowed.\n${FILL}\nSECTION 9: PHYSICAL AND CHEMICAL PROPERTIES\nPhysical state: Liquid\nFlash point: > 93 °C`));
  assert.ok(!sheet.hazards.some(h => h.type === 'Toxic'));
  assert.equal(sheet.hazards.find(h => h.type === 'Combustible liquid').classification, 'Class IIIB');
});

test('heading and symbol variations are read', () => {
  const s = splitSections([{number: 1, text: '_... 2. HAZARDS IDENTIFICATION. ——\nWarning\nSECTION.3. COMPOSITION/INFORMATION ON INGREDIENTS\nSubstance/mixture :\nOil\nSECTION 9, PHYSICAL AND CHEMICAL PROPERTIES\nx'}]);
  assert.deepEqual(Object.keys(s), ['2', '3', '9']);
  assert.equal(Math.round(flashPoint('Flash Point (Seta Closed Cup): 53 ⁰ C (128 ⁰ F)').f), 128);
  assert.equal(physicalStateOf('Form: Slurry'), 'Liquid');
});

test('a real heading followed at once by another heading is kept, and "Hazard Information" / "Hazardous Composition" / "Physical Properties" are headings', () => {
  const s = splitSections([{number: 1, text: 'SECTION 2: HAZARD INFORMATION\nWarning\nSECTION 3: HAZARDOUS COMPOSITION\nOil\nSECTION 9: PHYSICAL PROPERTIES\nx'}]);
  assert.deepEqual(Object.keys(s), ['2', '3', '9']);
});

test('small-caps headings with a box dash are read', () => {
  const s = splitSections([{number: 1, text: 'S ECTION 2 C H AZARDS I DENTIFICATION\nWarning\nS ECTION 3 C C OMPOSITION\nOil'}]);
  assert.deepEqual(Object.keys(s), ['2', '3']);
});

test('a properties table printed after Section 10 is used for the flash point and state', () => {
  const sheet = readSds(pg(`SECTION 2: HAZARDS IDENTIFICATION\nNot classified as hazardous\n${FILL}\nSECTION 9: PHYSICAL AND CHEMICAL PROPERTIES\nSECTION 10: STABILITY AND REACTIVITY\nStable.\nPhysical state: Liquid\nFlash point: 240 °C`));
  assert.equal(sheet.hazards.find(h => h.type === 'Combustible liquid')?.classification, 'Class IIIB');
});

test('one-field-per-line ingredient tables keep each percentage with its CAS number', () => {
  const rows = components('Components:\nCAS: 7429-90-5\nEINECS: 231-072-3\naluminum\nsubstance with a Community workplace exposure limit\n34 - 39 %\nCAS: 7732-18-5\nEINECS: 231-791-2\nwater   3 - 12 %\nCAS: 7704-34-9\nEINECS: 231-722-6\nsulfur\nSkin Irrit. 2, H315\n<0.05%');
  assert.deepEqual(rows.map(r => [r.name, r.cas, r.conc]), [['aluminum', '7429-90-5', '34 - 39%'], ['water', '7732-18-5', '3 - 12%'], ['sulfur', '7704-34-9', '<0.05%']]);
});

test('"2 01 °F" spaced digits and "WHMIS Exempt" / "no substances ... hazardous" are read', () => {
  const sheet = readSds(pg(`SECTION 2: HAZARD IDENTIFICATION\nThe product contains no substances which at their given concentration, are considered to be hazardous to health.\n${FILL}\nSECTION 9: PHYSICAL AND CHEMICAL PROPERTIES\nPhysical state: Liquid\nFlash point: > 93 °C (> 2 01 °F)`));
  assert.ok(!sheet.questions.some(q => /No hazard statement/.test(q)));
});

test('a Section 2 heading stacked directly above Section 3 takes the block of text printed after the run', () => {
  const sheet = readSds(pg(`SECTION 1: IDENTIFICATION\nSection 2: Hazard(s) Identification\nSection 3: Composition\nProduct Name: Test powder\nCarcinogenicity   GHS Category 2\n${FILL}\nSection 4: First Aid`));
  assert.ok(sheet.hazards.length || !sheet.questions.some(q => /No hazard statement/.test(q)));
});

test('more "not hazardous" wordings, product oral values and a missing Section 9 heading', () => {
  const none = text => readSds(pg(`SECTION 2: HAZARDS IDENTIFICATION\n${text}\n${FILL}\nSECTION 3: COMPOSITION\nWater 7732-18-5 100%`)).questions.some(q => /No hazard statement/.test(q));
  for (const t of ['This product does not meet the criteria for classification in any hazard class.', 'Classification   Non hazardous', 'Not dangerous according to Directive 67/548/EEC', 'determined to not be classifiable as hazardous.', 'Hazard Statements:   None'])
    assert.equal(none(t), false, t);
  assert.ok(!readSds(pg(`SECTION 2: HAZARDS IDENTIFICATION\nMAY BE HARMFUL IF SWALLOWED.\nNot classified as hazardous\n${FILL}`)).hazards.some(h => h.type === 'Toxic'));
  const swallowed = lines => readSds(pg(`SECTION 2: HAZARDS IDENTIFICATION\nH302 Harmful if swallowed.\n${FILL}\nSECTION 11: TOXICOLOGICAL INFORMATION\n${lines}`)).productOral;
  assert.deepEqual(swallowed('Toxicological data: LD50 (Oral, Rat): 625 mg/kg\nLD50 (Dermal, Rabbit): 2110 mg/kg'), {value: 625, over: false, lone: true});
  assert.equal(swallowed('LD50 Oral Rat 11400 mg/kg'), null);
  assert.equal(swallowed('LD50 Oral Rat 600 mg/kg\nLD50 Oral Rat 900 mg/kg'), null);
  assert.equal(swallowed('Information on the product: Acute oral toxicity: ATE: 523.56 mg/kg,').value, 523.56);
  const sheet = readSds(pg(`SECTION 1: IDENTIFICATION\nSECTION 2: HAZARDS IDENTIFICATION\nNot classified as hazardous\n${FILL}\nPhysical state: Liquid\nFlash point: 120 °C`));
  assert.ok(!sheet.questions.some(q => /Section 9/.test(q)));
});

test('rule R8: NFPA or HMIS flammability 4 with no flash point is Class IA; a flash point wins', () => {
  const sheet = extra => readSds(pg(`SECTION 2: HAZARDS IDENTIFICATION\nExtremely flammable liquid. Keep away from flames.\nHMIS Hazard Rating:   Health: 1   Fire:   4   Reactivity: 0\n${FILL}\nSECTION 9: PHYSICAL AND CHEMICAL PROPERTIES\nPhysical state: Liquid\n${extra}`));
  assert.equal(sheet('').hazards.find(h => h.type === 'Flammable liquid')?.classification, 'Class IA');
  assert.equal(sheet('Flash point: 20 °C (68 °F)\nBoiling point: 90 °C').hazards.find(h => h.type === 'Flammable liquid')?.classification, 'Class IB');
});

test('percentages: CAS-first rows with a trailing percentage, bare numbers that add up to 100, and an ingredient table printed far from its heading', () => {
  let rows = components('CAS number   %   Chemical name\n13463-67-7 Titanium dioxide   10 - 30\n21645-51-2 Aluminum hydroxide   0.5 - 1.5');
  assert.deepEqual(rows.map(r => [r.name, r.conc]), [['Titanium dioxide', '10 - 30%'], ['Aluminum hydroxide', '0.5 - 1.5%']]);
  rows = components('nickel   65   7440-02-0\nchromium   15   7440-47-3\ncobalt   10   7440-48-4\ntantalum   3.5   7440-25-7\naluminum   3.5   7429-90-5\nboron   2.5   7440-42-8');
  assert.deepEqual(rows.map(r => r.conc), ['65%', '15%', '10%', '3.5%', '3.5%', '2.5%']);
  assert.equal(rows[0].name, 'nickel');
  rows = components('nickel   30   7440-02-0\nchromium   15   7440-47-3');
  assert.ok(rows.every(r => !r.conc), 'numbers that do not add up to a whole composition are not percentages');
  const sheet = readSds(pg(`SECTION 2: HAZARDS IDENTIFICATION\nNot classified as hazardous\nSECTION 3: COMPOSITION/INFORMATION ON INGREDIENTS\nIngredients are listed per 29CFR 1910.1200.\nSECTION 4: FIRST AID MEASURES\nRinse.\nChemical Name   Synonyms   Trade Secret   CAS-No   Weight %\nEthanol   -   No   64-17-5   1 - 5\nSECTION 5: FIRE-FIGHTING MEASURES\nWater spray.`));
  assert.match(sheet.components, /64-17-5\) 1 - 5%/);
});
test('not-classified wordings, old wording, OCR heading', async () => { // "not classified" in other words, old risk-phrase wording, OCR'd headings
  const {readSds} = await import('./sds-reader.mjs');
  const sheet = s2 => readSds([{number: 1, text: 'SECTION 1: IDENTIFICATION\nProduct X\nSECTION 2: HAZARDS IDENTIFICATION\n' + s2 + '\nSECTION 3: COMPOSITION/INFORMATION ON INGREDIENTS\nWater 7732-18-5 100%\nSECTION 9: PHYSICAL AND CHEMICAL PROPERTIES\nPhysical state: Liquid\nSECTION 4: FIRST AID MEASURES\n' + 'Rinse with plenty of water and get medical advice if you feel unwell. '.repeat(6) + '\n'}]);
  const none = r => r.hazards.length === 1 && r.hazards[0].type === 'No applicable code hazard identified' && !r.questions.length;
  if (!none(sheet('Classification   Not Applicable\nSignal word   Not Applicable'))) throw Error('Classification: Not applicable');
  if (!none(sheet('Hazard statement(s)\nNot Applicable'))) throw Error('hazard statements on the next line');
  if (!none(sheet('No need for classification according to GHS for this product.'))) throw Error('no need for classification');
  if (none(sheet('Classification of the substance or mixture'))) throw Error('silence is not a finding');
  const old = readSds([{number: 1, text: 'SECTION 1 -- IDENTIFICATION\nProduct Y\nSECTION 3 -- HAZARDS IDENTIFICATION\nToxic by inhalation. Harmful if swallowed.\nSECTION 4 -- FIRST AID MEASURES\n' + 'Move to fresh air and get medical advice if you feel unwell. '.repeat(6) + '\n'}]);
  if (!old.hazards.some(h => h.type === 'Toxic')) throw Error('old wording: toxic by inhalation');
  const ocr = readSds([{number: 1, text: '1. Identification\nProduct Z\n2. Eazard(s) identification\nFlammable aerosols Category 1\n3. Composition/information on ingredients\n' + 'Propane 74-98-6 10-30%. Get medical advice if you feel unwell after use. '.repeat(6) + '\n'}]);
  if (!ocr.hazards.some(h => /aerosol/i.test(h.type))) throw Error('OCR heading Eazard(s)');
});
test('rule R16: a plain not-hazardous statement on a sheet with no readable hazard section', () => {
  const body = 'Rinse with plenty of water and get medical advice if you feel unwell. '.repeat(6);
  const r = readSds([{number: 1, text: '1 CHEMICAL PRODUCT AND COMPANY IDENTIFICATION\nGrease X\n' + body + '\nThis product is not hazardous according to the OSHA Hazard Communication Standard, 29 CFR 1910.1200.\n'}]);
  assert.equal(r.hazards[0]?.type, 'No applicable code hazard identified');
  assert.ok(!r.questions.some(q => /Section 2 \(Hazard identification\)/.test(q)));
  const t = readSds([{number: 1, text: '1 IDENTIFICATION\nGrease X\n' + body + '\nTransport: not classified as hazardous for transport.\n'}]);
  assert.ok(!t.hazards.length, 'a transport line is not a hazard finding');
  const e = readSds([{number: 1, text: '1 IDENTIFICATION\nTape X\n' + body + '\nBrazing tape is essentially non-hazardous.\n'}]);
  assert.ok(!e.hazards.length, 'hedged wording does not count');
});
test('H-code shorthand and per-row codes in Section 3', async () => {
  const {hCodes} = await import('./sds-reader.mjs');
  assert.deepEqual(hCodes('H225-319-332 and H302-312'), ['H225', 'H319', 'H332', 'H302', 'H312']);
  const body = 'Get medical advice if you feel unwell after use of this product. '.repeat(6);
  const r = readSds([{number: 1, text: 'SECTION 2: HAZARDS IDENTIFICATION\nFlammable liquid Category 3 H226\nSECTION 3: COMPOSITION/INFORMATION ON INGREDIENTS\nXylene   1330-20-7   10-25   H226-312-332\nMethyl Ethyl Ketoxime   96-29-7   0.1-1.0\nH302-312-331\nSECTION 4: FIRST AID MEASURES\n' + body}]);
  assert.deepEqual(r.section3Codes['96-29-7'], ['H302', 'H312', 'H331']);
  assert.ok(r.questions.some(q => /H331/.test(q)), 'a shorthand code is not missed');
});

test('Section 3 rows: percentages beside names, categories and registry numbers', () => {
  const one = t => components(t).map(c => c.name + ' | ' + c.conc);
  assert.deepEqual(one('CAS #   Hazardous Components (Chemical Name)   Concentration\n84852-15-3   Phenol, 4-nonyl-, branched   1.0 – 5.0%\n110-43-0   2-Heptanone   1.0 – 5.0%'),
    ['Phenol, 4-nonyl-, branched | 1.0 – 5.0%', '2-Heptanone | 1.0 – 5.0%'], 'a digit inside the name is not the percentage');
  assert.deepEqual(one("CAS number   % Chemical name\n111-46-6 Ethanol, 2,2'-oxybis-   5 - 10\n105-59-9 Ethanol, 2,2'-(methylimino)bis-   1 - 5"),
    ["Ethanol, 2,2'-oxybis- | 5 - 10%", "Ethanol, 2,2'-(methylimino)bis- | 1 - 5%"]);
  assert.deepEqual(one('- Dangerous components:\n124-07-2 octanoic acid\nSkin Corrosion 1C, H314\n5-10%\n141-43-5 2-aminoethanol\nSkin Corrosion 1B, H314; Acute Toxicity - Oral 4, H302;\n1-5%'),
    ['octanoic acid | 5-10%', '2-aminoethanol | 1-5%'], 'the percentage line under the classification belongs to the CAS above it');
  assert.deepEqual(one('Chemical Name   CAS#   EINECS#   CLP Annex VI Classification   %\nSodium Hydroxide   1310-73-2   215-185-5   Met. Corr. 1 (H290), Skin Corr. 1A\n(H314), Eye Dam. 1 (H318)\n<2\nSee Section 16'),
    ['Sodium Hydroxide | <2%'], 'a hazard category number is not a percentage');
  assert.deepEqual(components('%:   CAS-No.:   EC No.:   REACH Reg.\n5-<10   111-46-6   203-872-2   01-2119457857-\n21-xxxx').map(c => c.conc), ['5-<10%'], 'a wrapped REACH number is not a percentage');
  assert.equal(components('Ingredients   CAS#   Wt %   TLV\nThymol   89-83-8   0.23   N/A')[0].conc, '0.23%', 'a "CAS#  Wt %" heading marks the percentage column');
});

test('a "%:  CAS-No.:  EC No.:" table printed after Section 4 is read as the ingredient list', () => {
  const body = 'Rinse with plenty of water and get medical advice if you feel unwell after any contact with this product. '.repeat(6);
  const r = readSds([{number: 1, text: 'SECTION 2: HAZARDS IDENTIFICATION\nNot classified.\nSECTION 3: COMPOSITION/INFORMATION ON INGREDIENTS\nMixtures\nThe product contains: silica and water.\nSECTION 4: FIRST AID MEASURES\n' + body +
    '\nOSHA 2012:\n%:   CAS-No.:   EC No.:   REACH Reg.\nNo:\nChemical name:   Hazard classification:   Notes:\n<25   25322-68-3   500-038-2   -   Polyethylene glycol   -\n<0.0015   55965-84-9   611-341-5   -   A mixture of isothiazolinones\n100   1761-71-3   217-168-8   -   Amine   -\nSECTION 5: FIREFIGHTING MEASURES\n' + body}]);
  assert.equal(r.components, '(name not on same line) (CAS 25322-68-3) <25%; (name not on same line) (CAS 55965-84-9) <0.0015%; (name not on same line) (CAS 1761-71-3) 100%');
});

test('flash point layouts: ranges, split columns, Section 5 on older forms', () => {
  assert.equal(flashPoint('FLASH POINT:   375-410 ° F   LOWER EXPLOSIVE LIMIT: Not determined.').f, 375, 'a range is read from its lower end, not as a negative number');
  assert.equal(flashPoint('Octanol/H2O Coeff.:   ND   Flash Point:   14-23°F (-10 to -5°C)').f, 14);
  assert.equal(Math.round(flashPoint('Auto-ignition temperature\nFlash point\nNot available.\nClosed cup: 18.89°C (66°F)\nNot applicable.').f), 66, 'another row\'s "Not available." sits between the label and the value');
  assert.equal(flashPoint('Flash point Not available. Boiling point 100 °C').none, true);
  const body = 'Keep away from heat, sparks and open flames. Use only with adequate ventilation and wear gloves. '.repeat(6);
  const r = readSds([{number: 1, text: 'SECTION 2: HAZARDS IDENTIFICATION\nFlammable liquid Category 2 H225\nSECTION 3: COMPOSITION\nAcetone 67-64-1 60-80%\nSECTION 5: FIRE FIGHTING MEASURES\nFlash Pt:   1.00 F   Method Used:   Setaflash Closed Cup\nSECTION 9: PHYSICAL AND CHEMICAL PROPERTIES\nAppearance: clear liquid\n' + body}]);
  assert.equal(r.flashPointF, 1, 'an older form prints the flash point in Section 5');
});

test('a sign on the next row is not the flash point\'s', () => {
  assert.equal(flashPoint('Flash point   380°F\nEvaporation rate   Less than 0.01').op, '');
  assert.equal(flashPoint('Flash point: > 93 °C').op, '>');
});

test('R16 still applies when the only class read is a liquid class from the flash point', () => {
  const body = 'Wear gloves and eye protection. Wash hands after handling and keep the container closed when not in use. '.repeat(6);
  const r = readSds([{number: 1, text: 'SECTION 1: IDENTIFICATION\nProduct: Way oil\nHazard statements = This product does not meet the criteria for classification\nSECTION 3: COMPOSITION\nMineral oil\nSECTION 9: PHYSICAL AND CHEMICAL PROPERTIES\nPhysical state: liquid\nFlash Point: 400°F COC\n' + body}]);
  assert.ok(r.hazards.some(h => h.type === 'Combustible liquid'), 'the flash point class stays');
  assert.ok(!r.questions.some(q => /heading was not found|No hazard statement/.test(q)), 'the unread-section question is settled by R16');
});

test('a scan that loses the grey-band "2. Hazards identification" heading still reads Section 2 from "2.1 Classification of the substance or mixture"', () => {
  // OCR text of the MATinspired Chromium-6 Detection Fluid SDS (scanned). The white-on-grey section headings for 2 and 3 do not survive OCR.
  const p1 = '1.1 Product identifier: MATinspired Chromium-6 Detection Fluid - MQ\nSupplier: MATinspired B.V.\n1.2 Relevant identified uses of the substance or mixture and uses advised against\nDetection of chromium-6 in coatings and/or layers of paint\n' +
    '2.1 Classification of the substance or mixture\nClassification in accordance with Regulation (EC) No 1272/2008\nGHS05 — Corrosive\nSkin Corr. 1B. H314 Causes severe skin burns and eye damage\nH315 Causes skin irritation\nH319 Causes serious eye irritation\nSignal word\nDanger';
  const p2 = 'Code letter and hazard designation of the product:\nC Corrosive\nHazard-determining components of labeling:\nSulfuric acid\n3. Compesitianfinformation on ingrodients.\n3.1 Composition:\nChemical characterisation: Mixtures\nDescription: Aqueous mixture\n3.2 Dangerous components\nCAS: 7664-93-9 Sulfuric acid 5-10%\n' +
    '4.1 Description of first aid measures\nAfter skin contact: Rinse with plenty of water. Remove contaminated clothes.\nAfter eye contact: Rinse with plenty of water. Consult an eye doctor.';
  const p4 = '9.1 information on basic physical and chemical properties\nAppearance Colourless liquid\nOdour Odourless\nFlash point Not applicable\n10.1 Reactivity\nOxidants';
  const r = readSds([{number: 1, text: p1}, {number: 2, text: p2}, {number: 4, text: p4}]);
  assert.ok(!r.questions.some(q => /heading was not found/.test(q)), 'Section 2 is found from its 2.1 subsection');
  const c = r.hazards.find(h => /Corrosive/.test(h.type));
  assert.ok(c, 'the SDS states Skin Corr. 1B, H314: corrosive');
  assert.match(c.sdsEvidence, /Skin Corr\. 1B\. H314 Causes severe skin burns/, 'the evidence quotes the H314 line itself');
  assert.deepEqual(r.casSection3, ['7664-93-9'], 'Section 3 is found from 3.1 Composition');
  assert.equal(r.physicalState, 'Liquid');
});

test('a "2.1" subsection is not used when the main Section 2 heading is present', () => {
  const S = splitSections([{number: 1, text: 'SECTION 1: IDENTIFICATION\nProduct: X\nSECTION 2: HAZARDS IDENTIFICATION\nFlammable liquid Category 2 H225\n2.1 Classification of the substance or mixture\nFlam. Liq. 2\nSECTION 3: COMPOSITION\nAcetone 67-64-1 100%'}]);
  assert.match(S[2].text, /^Flammable liquid Category 2 H225/, 'Section 2 starts at its main heading');
});

// Stacked two-column rows from ExxonMobil EXXSOL D60 FLUID and ITW Acetone Section 9 (pdf.js text). The first value under
// "Auto-ignition temperature / Flash point" is the auto-ignition temperature; the "Closed cup" line is the flash point.
test('stacked auto-ignition and flash point rows: the closed cup value is the flash point', () => {
  const exxsol = 'Evaporation rate   0.04 (butyl acetate = 1) [In-house method]\nAuto-ignition temperature\nFlash point\n248°C (478.4°F) [ASTM E659]\nClosed cup: 64°C (147.2°F) [ASTM D-56]\n>4 [Estimated]';
  assert.equal(flashPoint(exxsol).f, 147.2);
  const acetone = 'Auto-ignition temperature\nFlash point\n465°C (869°F)\nClosed cup: -18°C (-0.4°F). (IP 170)';
  assert.equal(flashPoint(acetone).f, -0.4);
  const na = 'Auto-ignition temperature\nFlash point\nNot available.\nClosed cup: -29°C (-20.2°F) [Pensky-Martens Closed Cup]';
  assert.equal(flashPoint(na).f, -20.2);
  // The ordinary layout is unchanged.
  assert.equal(flashPoint('Flash point\nClosed cup: 64°C (147.2°F)').f, 147.2);
});

// Wikoff AFA-6749 NP ACETATE Section 9 (pdf.js text): "Boiling Point/Range 78-121 °C" with "Flash point < 22 °C".
// The range starts at 78 °C = 78 x 9/5 + 32 = 172.4 °F (hand calc). Read as a minus sign it became -121 °C, which made a Class IB ink Class IA.
test('a boiling range is read from its initial (lower) boiling point, not as a negative number', () => {
  assert.equal(boilingPointF('Boiling Point/Range   78-121 °C'), 172.4);
  assert.equal(boilingPointF('Boiling point: -42 °C'), -42 * 9 / 5 + 32);
  const ink = pg(acetone[0].text.replace('Acetone, ACS grade', 'Solvent ink'),
    acetone[1].text.replace('Initial boiling point and range: 56 °C (133 °F)', 'Boiling Point/Range   78-121 °C').replace('Flash point: -20 °C (-4 °F) closed cup', 'Flash point   < 22 °C'));
  const r = readSds(ink);
  assert.equal(r.hazards.find(h => h.type === 'Flammable liquid').classification, 'Class IB', 'IFC 202: flash point under 73 °F with boiling point at or above 100 °F');
});

// Photo Systems PRO 14 Section 3 (pdf.js text): exposure-limit columns sit between the CAS number and a last "Weight %" column
// printed without % signs. The 2 of "2mg/m³" is an exposure limit, not the potassium hydroxide percentage (5-10).
test('a Weight % column printed last is read past the exposure-limit columns', () => {
  const rows = components('3. COMPOSITION/INFORMATION ON INGREDIENTS\nChemical Name   CAS   OHSA PEL   ACGIH TLV   Weight %\nPOTASSIUM SULFITE   10117-38-1   N.E.   N.E.   20-30\nPOTASSIUM HYDROXIDE   1310-58-3   N.E.   2mg/m³   5-10\nHYDROQUINONE   123-31-9   2mg/m³   2mg/m³   1-5\nDIETHANOLAMINE 85%   111-42-2   2ppm   1 ppm   1-5');
  assert.deepEqual(rows.map(r => r.conc), ['20-30%', '5-10%', '1-5%', '1-5%']);
  assert.equal(rows[1].name, 'POTASSIUM HYDROXIDE');
});

// Rule R25 (owner decision, 2026-12-17): a powder or dust that meets the code's definition is toxic. The conversion is the
// one in Kev's OSHA guide: a 4-hour dust LC50 times 4 is the one-hour value the IFC definition uses (over 2 to 20 mg/L toxic,
// 2 mg/L or less highly toxic). Category 4 dust is 1.0 to 5.0 mg/L over 4 hours, so 4 to 20 over one hour: toxic.
// Category 2 dust is 0.05 to 0.5, so 0.2 to 2 over one hour: highly toxic, not toxic.
const dustSheet = (hazardLines, stateLine = 'Physical state: Solid (powder)') => pg(
`SAFETY DATA SHEET
SECTION 1: IDENTIFICATION
Product identifier: Test powder
${FILL}
SECTION 2: HAZARDS IDENTIFICATION
${hazardLines}
${FILL}
SECTION 3: COMPOSITION/INFORMATION ON INGREDIENTS
Test substance 7439-98-7 100%
${FILL}
SECTION 9: PHYSICAL AND CHEMICAL PROPERTIES
${stateLine}
Odour: none
${FILL}
SECTION 10: STABILITY AND REACTIVITY
Stable.
${FILL}`);

test('R25: harmful if inhaled on a powder is a code toxic', () => {
  const r = readSds(dustSheet('H332 Harmful if inhaled.'));
  assert.equal(r.dustForm, true);
  const row = r.hazards.find(h => h.type === 'Toxic');
  assert.ok(row, 'expected a toxic row: ' + JSON.stringify(r.hazards.map(h => h.type)));
  assert.equal(row.classification, 'solid');
  assert.match(row.rationale, /Rule R25/);
  assert.match(row.rationale, /4 to 20 mg\/L over one hour/);
});

test('R25: harmful if inhaled on a liquid is still not a code hazard', () => {
  const r = readSds(dustSheet('H332 Harmful if inhaled.', 'Physical state: Liquid'));
  assert.equal(r.dustForm, false);
  assert.deepEqual(r.hazards.map(h => h.type), ['No applicable code hazard identified']);
});

test('R25: a solid article is not a dust', () => {
  const r = readSds(dustSheet('H332 Harmful if inhaled.', 'Physical state: wire\nThe product is supplied as a solid article.'));
  assert.equal(r.dustForm, false);
  assert.ok(!r.hazards.some(h => h.type === 'Toxic'));
});

test('R25: fatal if inhaled Category 2 stays highly toxic on a dust, toxic on a liquid', () => {
  const dust = readSds(dustSheet('Acute toxicity, inhalation (Category 2)\nH330 Fatal if inhaled.'));
  assert.ok(dust.hazards.some(h => h.type === 'Highly toxic'), JSON.stringify(dust.hazards.map(h => [h.type, h.classification])));
  const liquid = readSds(dustSheet('Acute toxicity, inhalation (Category 2)\nH330 Fatal if inhaled.', 'Physical state: Liquid'));
  const row = liquid.hazards.find(h => h.type === 'Toxic');
  assert.ok(row, JSON.stringify(liquid.hazards.map(h => [h.type, h.classification])));
  assert.equal(row.classification, 'liquid');
  assert.match(row.rationale, /Acute inhalation Category 2/);
  assert.ok(!liquid.hazards.some(h => h.type === 'Highly toxic'));
});

test('R25: a dust that already reads toxic from another route gains no second row', () => {
  const r = readSds(dustSheet('H301 Toxic if swallowed.\nH332 Harmful if inhaled.'));
  assert.equal(r.hazards.filter(h => h.type === 'Toxic').length, 1);
});
