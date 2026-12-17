import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {MATERIALS, matchHazard, evaluateGroup} from './maq-bridge.mjs';

const engine = createRequire(import.meta.url)('../maq-control-area/assets/maq-engine.js');

test('every row matches the verified MAQ engine table', () => {
  const theirs = new Map(engine.MATERIALS.map(m => [m.key, m]));
  assert.equal(MATERIALS.length, engine.MATERIALS.length, 'row count differs from maq-engine.js');
  for (const m of MATERIALS) {
    const t = theirs.get(m.key);
    assert.ok(t, 'maq-engine.js has no row ' + m.key);
    for (const k of ['mat', 'cls', 'unit', 'table', 'hazard']) assert.equal(m[k], t[k], m.key + ' ' + k);
    for (const k of ['storage', 'closed', 'open']) assert.deepEqual(m[k], t[k], m.key + ' ' + k);
    assert.equal(m.group, t.group, m.key + ' group');
  }
});

test('hazard labels the assessor writes map to the right table row', () => {
  const cases = [
    ['Flammable liquid — Class IA', 'fl-IA'], ['Flammable liquid — Class IB', 'fl-IBIC'], ['Flammable liquid — Class IC', 'fl-IBIC'],
    ['Combustible liquid — Class II', 'cl-II'], ['Combustible liquid — Class IIIA', 'cl-IIIA'], ['Combustible liquid — Class IIIB', 'cl-IIIB'],
    ['Flammable solid — Category 1 or 2', 'fsolid'], ['Combustible dust — Not tabulated by quantity', 'dust'],
    ['Corrosive — liquid', 'cor-l'], ['Corrosive — solid', 'cor-s'],
    ['Toxic — liquid', 'tox-l'], ['Toxic — solid', 'tox-s'], ['Highly toxic — liquid', 'ht-l'], ['Highly toxic — solid', 'ht-s'],
    ['Oxidizer — Class 1', 'ox-1'], ['Oxidizer — Class 2', 'ox-2'], ['Oxidizer — Class 3', 'ox-3'],
    ['Oxidizer — Class 4 (liquid)', 'ox-4-l'], ['Oxidizer — Class 4 (solid)', 'ox-4-s'],
    ['Oxidizing gas — Category 1', 'oxgas-gas'],
    ['Organic peroxide — Class I', 'op-I'], ['Organic peroxide — Class III', 'op-III'], ['Organic peroxide — Class IV', 'op-IV'],
    ['Organic peroxide — Class V', 'op-V'], ['Organic peroxide — UD', 'op-UD'],
    ['Pyrophoric — solid or liquid', 'pyro-sl'], ['Pyrophoric — gas', 'pyro-gas'],
    ['Water reactive — Class 1', 'wr-1'], ['Water reactive — Class 2', 'wr-2'], ['Water reactive — Class 3', 'wr-3'],
    ['Unstable (reactive) — Class 1', 'ur-1'], ['Unstable (reactive) — Class 2 (liquid)', 'ur-2-sl'],
    ['Unstable (reactive) — Class 3 (gas)', 'ur-3-gas'], ['Unstable (reactive) — Class 4 (solid)', 'ur-4-sl'],
    ['Explosive — Division 1.1', 'exp-1.1'], ['Explosive — Division 1.4', 'exp-1.4'],
    ['Cryogenic fluid — flammable', 'cryo-flam'], ['Cryogenic fluid — inert', 'cryo-inert'], ['Cryogenic fluid — oxidizing', 'cryo-ox'],
    ['Flammable gas — Category 1', 'fg-gas-high'], ['Flammable gas, liquefied — Category 1', 'fg-liq-high'],
    ['Inert gas, gaseous or liquefied — —', 'inert-gas'],
    ['Combustible fibers — Loose', 'fiber-loose'], ['Combustible fibers — Baled', 'fiber-baled'],
  ];
  for (const [label, key] of cases) assert.equal(matchHazard(label), key, label);
});

test('a label that does not carry an IFC class is not matched', () => {
  // A GHS category or type is not an IFC class, and an aerosol is quantified by IFC 5104, not Table 5003.1.1.
  for (const label of [
    'Organic peroxide — Type A', 'Organic peroxide — Type C to F', 'Water-reactive — Category 1', 'Water-reactive — Category 2 or 3',
    'Oxidizer — Class 4', 'Corrosive — Category 1', 'Toxic — Acute oral Category 3', 'Corrosive to metals — Category 1',
    'Flammable aerosol — Category 1', 'Aerosol — Pressurized container', 'Self-heating — Category 1',
    'Cryogenic fluid — Refrigerated liquefied gas', 'No applicable code hazard identified — Not applicable', 'UNCLASSIFIED',
  ]) assert.equal(matchHazard(label), null, label);
});

test('sprinkler and cabinet increases, and the notes that block or free a row', () => {
  const dry = {sprinkler: 'No'}, wet = {sprinkler: 'Yes'};
  // Class IB/IC: 120 gal base, note d doubles it sprinklered, note e doubles again in cabinets (storage column only).
  assert.equal(evaluateGroup('fl-IBIC', null, null, null, dry).storageMAQ, '120');
  assert.equal(evaluateGroup('fl-IBIC', null, null, null, wet).storageMAQ, '240');
  assert.equal(evaluateGroup('fl-IBIC', null, null, null, wet, {cabinet: true}).storageMAQ, '480');
  // Note f: Class IIIB is not limited when sprinklered. Note g: Class 4 oxidizer storage needs sprinklers at all.
  assert.equal(evaluateGroup('cl-IIIB', null, null, null, wet).storageMAQ, 'Not limited (sprinklered)');
  assert.equal(evaluateGroup('ox-4-s', null, null, null, dry).storageMAQ, 'Allowed only in a building sprinklered throughout');
  // Note x (health table note g): highly toxic gas needs an exhausted gas cabinet.
  assert.equal(evaluateGroup('ht-g', null, null, null, wet).storageMAQ, 'Allowed only in approved exhausted gas cabinets or enclosures');
  assert.equal(evaluateGroup('ht-g', null, null, null, wet, {cabinet: true}).storageMAQ, '40');
  // Combustible dust is not tabulated by quantity.
  assert.match(evaluateGroup('dust', 1000, null, null, wet).storageMAQ, /Not tabulated/);
  assert.equal(evaluateGroup('dust', 1000, null, null, wet).exceededFlag, 'NO');
});

test('exceeding a limit reports the occupancy group from the table', () => {
  const wet = {sprinkler: 'Yes'};
  const over = evaluateGroup('ox-2', 600, null, null, wet); // 250 lb doubled to 500
  assert.equal(over.exceededFlag, 'YES');
  assert.equal(over.hGroup, 'H-3');
  assert.equal(over.codeTable, 'IFC Table 5003.1.1(1)');
  const under = evaluateGroup('ox-2', 400, null, null, wet);
  assert.equal(under.exceededFlag, 'NO');
  assert.equal(under.hGroup, '');
  const health = evaluateGroup('cor-l', 2000, null, null, wet); // 500 gal doubled to 1000
  assert.equal(health.hGroup, 'H-4');
  assert.equal(health.codeTable, 'IFC Table 5003.1.1(2)');
});

test('an unknown key stays unassessed', () => {
  const r = evaluateGroup('not-a-key', 10, 10, 10, {sprinkler: 'Yes'});
  assert.equal(r.matched, false);
  assert.equal(r.exceededFlag, 'Not assessed');
});
