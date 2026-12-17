// MAQ evaluation bridge for Hazardous Materials Assessor.
// The table below is IFC Table 5003.1.1(1) (physical hazards) and Table 5003.1.1(2) (health hazards), the same values as
// IBC Tables 307.1(1) and 307.1(2). It is kept identical to ../maq-control-area/assets/maq-engine.js, which is the verified
// source; maq-bridge.test.mjs fails if the two drift apart.
// Notes: d = +100% sprinklered throughout (IFC 903.3.1.1); e = +100% in approved cabinets, gas cabinets, exhausted enclosures
// or safety cans (5003.9.10), applied on top of d; f = not limited when sprinklered; g = allowed only when sprinklered;
// x = allowed only in approved exhausted gas cabinets or exhausted enclosures (health table note g); p = not tabulated.

const U = {gal: 'gal', lb: 'lb', cf: 'cu ft', ntp: 'cu ft (NTP)', lbl: 'lb'};
const M = (key, mat, cls, group, unit, storage, closed, open) => ({key, mat, cls, group, unit, storage, closed, open, table: '5003.1.1(1)', hazard: 'physical'});
const H = (key, mat, cls, unit, storage, closed, open) => ({key, mat, cls, group: 'H-4', unit, storage, closed, open, table: '5003.1.1(2)', hazard: 'health'});

export const MATERIALS = [
  M('dust', 'Combustible dust', '—', 'H-2', U.lb, ['NOTE', 'p'], ['NOTE', 'p'], ['NOTE', 'p']),
  M('fiber-loose', 'Combustible fibers', 'Loose', 'H-3', U.cf, [100, ''], [100, ''], [20, '']),
  M('fiber-baled', 'Combustible fibers', 'Baled', 'H-3', U.cf, [1000, ''], [1000, ''], [200, '']),
  M('cl-II', 'Combustible liquid', 'II', 'H-2 or H-3', U.gal, [120, 'de'], [120, 'd'], [30, 'd']),
  M('cl-IIIA', 'Combustible liquid', 'IIIA', 'H-2 or H-3', U.gal, [330, 'de'], [330, 'd'], [80, 'd']),
  M('cl-IIIB', 'Combustible liquid', 'IIIB', 'NA', U.gal, [13200, 'ef'], [13200, 'f'], [3300, 'f']),
  M('cryo-flam', 'Cryogenic, flammable', '—', 'H-2', U.gal, [45, 'd'], [45, 'd'], [10, 'd']),
  M('cryo-inert', 'Cryogenic, inert', '—', 'NA', U.ntp, ['NL', ''], ['NL', ''], ['NA', '']),
  M('cryo-ox', 'Cryogenic, oxidizing', '—', 'H-3', U.gal, [45, 'd'], [45, 'd'], [10, 'd']),
  M('exp-1.1', 'Explosives', 'Division 1.1', 'H-1', U.lb, [1, 'eg'], [0.25, 'g'], [0.25, 'g']),
  M('exp-1.2', 'Explosives', 'Division 1.2', 'H-1', U.lb, [1, 'eg'], [0.25, 'g'], [0.25, 'g']),
  M('exp-1.3', 'Explosives', 'Division 1.3', 'H-1 or H-2', U.lb, [5, 'eg'], [1, 'g'], [1, 'g']),
  M('exp-1.4', 'Explosives', 'Division 1.4', 'H-3', U.lb, [50, 'eg'], [50, 'g'], ['NA', '']),
  M('exp-1.4G', 'Explosives', 'Division 1.4G (consumer fireworks, net pyrotechnic wt.)', 'H-3', U.lb, [125, 'e'], ['NA', ''], ['NA', '']),
  M('exp-1.5', 'Explosives', 'Division 1.5', 'H-1', U.lb, [1, 'eg'], [0.25, 'g'], [0.25, 'g']),
  M('exp-1.6', 'Explosives', 'Division 1.6', 'H-1', U.lb, [1, 'eg'], ['NA', ''], ['NA', '']),
  M('fg-gas-high', 'Flammable gas, gaseous', '1A and 1B (High BV)', 'H-2', U.ntp, [1000, 'de'], [1000, 'de'], ['NA', '']),
  M('fg-gas-low', 'Flammable gas, gaseous', '1B (Low BV ≤ 10 cm/s)', 'H-2', U.ntp, [162500, 'de'], [162500, 'de'], ['NA', '']),
  M('fg-liq-high', 'Flammable gas, liquefied', '1A and 1B (High BV)', 'H-2', U.lb, [150, 'de'], [150, 'de'], ['NA', '']),
  M('fg-liq-low', 'Flammable gas, liquefied', '1B (Low BV ≤ 10 cm/s)', 'H-2', U.lb, [10000, 'de'], [10000, 'de'], ['NA', '']),
  M('fl-IA', 'Flammable liquid', 'IA', 'H-2 or H-3', U.gal, [30, 'de'], [30, 'd'], [10, 'd']),
  M('fl-IBIC', 'Flammable liquid', 'IB and IC', 'H-2 or H-3', U.gal, [120, 'de'], [120, 'd'], [30, 'd']),
  M('fsolid', 'Flammable solid', '—', 'H-3', U.lb, [125, 'de'], [125, 'd'], [25, 'd']),
  M('inert-gas', 'Inert gas, gaseous or liquefied', '—', 'NA', U.ntp, ['NL', ''], ['NL', ''], ['NA', '']),
  M('op-UD', 'Organic peroxide', 'UD', 'H-1', U.lb, [1, 'eg'], [0.25, 'g'], [0.25, 'g']),
  M('op-I', 'Organic peroxide', 'I', 'H-2', U.lb, [5, 'de'], [1, 'd'], [1, 'd']),
  M('op-II', 'Organic peroxide', 'II', 'H-3', U.lb, [50, 'de'], [50, 'd'], [10, 'd']),
  M('op-III', 'Organic peroxide', 'III', 'H-3', U.lb, [125, 'de'], [125, 'd'], [25, 'd']),
  M('op-IV', 'Organic peroxide', 'IV', 'NA', U.lb, ['NL', ''], ['NL', ''], ['NL', '']),
  M('op-V', 'Organic peroxide', 'V', 'NA', U.lb, ['NL', ''], ['NL', ''], ['NL', '']),
  M('ox-4-s', 'Oxidizer', '4 (solid)', 'H-1', U.lb, [1, 'g'], [0.25, 'g'], [0.25, 'g']),
  M('ox-4-l', 'Oxidizer', '4 (liquid)', 'H-1', U.lbl, [1, 'eg'], [0.25, 'g'], [0.25, 'g']),
  M('ox-3', 'Oxidizer', '3', 'H-2 or H-3', U.lb, [10, 'de'], [2, 'd'], [2, 'd']),
  M('ox-2', 'Oxidizer', '2', 'H-3', U.lb, [250, 'de'], [250, 'd'], [50, 'd']),
  M('ox-1', 'Oxidizer', '1', 'NA', U.lb, [4000, 'ef'], [4000, 'f'], [1000, 'f']),
  M('oxgas-gas', 'Oxidizing gas, gaseous', '—', 'H-3', U.ntp, [1500, 'de'], [1500, 'de'], ['NA', '']),
  M('oxgas-liq', 'Oxidizing gas, liquefied', '—', 'H-3', U.lb, [150, 'de'], [150, 'de'], ['NA', '']),
  M('pyro-sl', 'Pyrophoric', 'solid or liquid', 'H-2', U.lb, [4, 'eg'], [1, 'g'], [0, '']),
  M('pyro-gas', 'Pyrophoric', 'gas', 'H-2', U.ntp, [50, 'eg'], [10, 'eg'], ['NA', '']),
  M('ur-4-sl', 'Unstable (reactive)', '4 (solid or liquid)', 'H-1', U.lb, [1, 'eg'], [0.25, 'g'], [0.25, 'g']),
  M('ur-4-gas', 'Unstable (reactive)', '4 (gas)', 'H-1', U.ntp, [10, 'eg'], [2, 'eg'], ['NA', '']),
  M('ur-3-sl', 'Unstable (reactive)', '3 (solid or liquid)', 'H-1 or H-2', U.lb, [5, 'de'], [1, 'd'], [1, 'd']),
  M('ur-3-gas', 'Unstable (reactive)', '3 (gas)', 'H-1 or H-2', U.ntp, [50, 'de'], [10, 'de'], ['NA', '']),
  M('ur-2-sl', 'Unstable (reactive)', '2 (solid or liquid)', 'H-3', U.lb, [50, 'de'], [50, 'd'], [10, 'd']),
  M('ur-2-gas', 'Unstable (reactive)', '2 (gas)', 'H-3', U.ntp, [750, 'de'], [750, 'de'], ['NA', '']),
  M('ur-1', 'Unstable (reactive)', '1', 'NA', U.lb, ['NL', ''], ['NL', ''], ['NL', '']),
  M('wr-3', 'Water reactive', '3', 'H-2', U.lb, [5, 'de'], [5, 'd'], [1, 'd']),
  M('wr-2', 'Water reactive', '2', 'H-3', U.lb, [50, 'de'], [50, 'd'], [10, 'd']),
  M('wr-1', 'Water reactive', '1', 'NA', U.lb, ['NL', ''], ['NL', ''], ['NL', '']),
  H('cor-s', 'Corrosive', 'solid', U.lb, [5000, 'de'], [5000, 'd'], [1000, 'd']),
  H('cor-l', 'Corrosive', 'liquid', U.gal, [500, 'de'], [500, 'd'], [100, 'd']),
  H('cor-g', 'Corrosive', 'gas, gaseous', U.ntp, [810, 'de'], [810, 'de'], ['NA', '']),
  H('cor-lg', 'Corrosive', 'gas, liquefied', U.lb, [150, 'd'], [150, 'd'], ['NA', '']),
  H('ht-s', 'Highly toxic', 'solid', U.lb, [10, 'de'], [10, 'd'], [3, 'd']),
  H('ht-l', 'Highly toxic', 'liquid', U.lbl, [10, 'de'], [10, 'd'], [3, 'd']),
  H('ht-g', 'Highly toxic', 'gas, gaseous', U.ntp, [20, 'dx'], [20, 'dx'], ['NA', '']),
  H('ht-lg', 'Highly toxic', 'gas, liquefied', U.lb, [4, 'dx'], [4, 'dx'], ['NA', '']),
  H('tox-s', 'Toxic', 'solid', U.lb, [500, 'de'], [500, 'd'], [125, 'd']),
  H('tox-l', 'Toxic', 'liquid', U.lbl, [500, 'de'], [500, 'd'], [125, 'd']),
  H('tox-g', 'Toxic', 'gas, gaseous', U.ntp, [810, 'de'], [810, 'de'], ['NA', '']),
  H('tox-lg', 'Toxic', 'gas, liquefied', U.lb, [150, 'de'], [150, 'de'], ['NA', '']),
];

/** The table row for a hazard label ("Corrosive — liquid", "Flammable liquid — Class IB"), or null when the label does not
 *  carry what the table needs. A GHS category is never read as an IFC class: only a class the assessor has already settled. */
export function matchHazard(label) {
  const l = String(label || '').toLowerCase();
  const gas = /\bgas(?:es|eous)?\b/.test(l), liquefied = /liquefied|liquified|refrigerated/.test(l);
  const solid = /\bsolid|powder|pellet|flake|granul/.test(l), liquid = /\bliquid|solution|aqueous/.test(l);
  const cls = n => new RegExp('(?:class|division|type)\\s*' + n + '\\b').test(l);

  if (/flammable liquid/.test(l)) return cls('ia') ? 'fl-IA' : cls('i[bc]') ? 'fl-IBIC' : null;
  if (/combustible liquid/.test(l)) return cls('iiia') ? 'cl-IIIA' : cls('iiib') ? 'cl-IIIB' : cls('ii') ? 'cl-II' : null;
  if (/combustible dust/.test(l)) return 'dust';
  if (/combustible fib(?:er|re)/.test(l)) return /baled/.test(l) ? 'fiber-baled' : 'fiber-loose';
  if (/flammable solid/.test(l)) return 'fsolid';
  if (/flammable aerosol|^aerosol/.test(l)) return null; // aerosols have their own tables (IFC 5104), not Table 5003.1.1
  if (/flammable gas/.test(l)) return /low bv/.test(l) ? (liquefied ? 'fg-liq-low' : 'fg-gas-low') : liquefied ? 'fg-liq-high' : 'fg-gas-high';
  if (/cryogenic/.test(l)) return /flammable/.test(l) ? 'cryo-flam' : /oxidi/.test(l) ? 'cryo-ox' : /inert/.test(l) ? 'cryo-inert' : null;
  if (/inert gas/.test(l)) return 'inert-gas';
  if (/oxidizing gas/.test(l)) return liquefied ? 'oxgas-liq' : 'oxgas-gas';
  if (/organic peroxide/.test(l)) {
    if (/\bud\b|unclassified detonable/.test(l)) return 'op-UD';
    for (const [n, key] of [['v', 'op-V'], ['iv', 'op-IV'], ['iii', 'op-III'], ['ii', 'op-II'], ['i', 'op-I']]) if (cls(n)) return key;
    return null; // a GHS Type (A to F) is not an IFC class
  }
  if (/oxidizer/.test(l)) {
    if (cls('4')) return solid ? 'ox-4-s' : liquid ? 'ox-4-l' : null;
    return cls('3') ? 'ox-3' : cls('2') ? 'ox-2' : cls('1') ? 'ox-1' : null;
  }
  if (/pyrophoric/.test(l)) return gas ? 'pyro-gas' : solid || liquid ? 'pyro-sl' : null;
  if (/unstable \(?reactive\)?/.test(l)) {
    if (cls('1')) return 'ur-1';
    const suffix = gas ? 'gas' : solid || liquid ? 'sl' : '';
    if (!suffix) return null;
    return cls('4') ? 'ur-4-' + suffix : cls('3') ? 'ur-3-' + suffix : cls('2') ? 'ur-2-' + suffix : null;
  }
  if (/water[- ]react/.test(l)) return cls('3') ? 'wr-3' : cls('2') ? 'wr-2' : cls('1') ? 'wr-1' : null;
  if (/explosive/.test(l)) {
    if (/1\.4g/.test(l)) return 'exp-1.4G';
    const d = l.match(/division\s*1\.(\d)/);
    return d && MATERIALS.some(m => m.key === 'exp-1.' + d[1]) ? 'exp-1.' + d[1] : null;
  }
  if (/corrosive to metals/.test(l)) return null; // a physical hazard with no MAQ row of its own
  if (/corrosive/.test(l)) return gas ? (liquefied ? 'cor-lg' : 'cor-g') : solid ? 'cor-s' : liquid ? 'cor-l' : null;
  if (/highly toxic/.test(l)) return gas ? (liquefied ? 'ht-lg' : 'ht-g') : solid ? 'ht-s' : liquid ? 'ht-l' : null;
  if (/\btoxic/.test(l)) return gas ? (liquefied ? 'tox-lg' : 'tox-g') : solid ? 'tox-s' : liquid ? 'tox-l' : null;
  return null;
}

function cellMAQ(cell, sprinklered, cabinet, storyPct = 100) {
  const [base, notes] = cell;
  if (base === 'NA') return {kind: 'NA', limit: null, text: 'NA'};
  if (base === 'NOTE') return {kind: 'NOTE', limit: null, text: 'Not tabulated; hazard analysis required (IFC 104.2.2)'};
  if (base === 'NL') return {kind: 'NL', limit: Infinity, text: 'Not limited'};
  if (notes.includes('f') && sprinklered) return {kind: 'NL', limit: Infinity, text: 'Not limited (sprinklered)'};
  if (notes.includes('g') && !sprinklered) return {kind: 'NOTALLOWED', limit: 0, text: 'Allowed only in a building sprinklered throughout'};
  if (notes.includes('x') && !cabinet) return {kind: 'NOTALLOWED', limit: 0, text: 'Allowed only in approved exhausted gas cabinets or enclosures'};
  if (typeof base !== 'number') return {kind: 'NOTE', limit: null, text: 'Not tabulated'};
  let factor = 1;
  if (notes.includes('d') && sprinklered) factor *= 2;
  if (notes.includes('e') && cabinet) factor *= 2;
  const limit = base * factor * (storyPct / 100);
  return {kind: 'num', limit, text: String(Math.round(limit * 1000) / 1000)};
}

export function evaluateGroup(key, storage, closed, open, project, opts = {}) {
  const m = MATERIALS.find(x => x.key === key);
  if (!m) return {matched: false, exceeded: false, storageMAQ: 'Not matched', closedMAQ: 'Not matched', openMAQ: 'Not matched', exceededFlag: 'Not assessed', hGroup: ''};
  const projectSprinklered = /yes|sprinkler/i.test(project.sprinkler || '');
  const sprinklered = opts.sprinkler !== undefined && opts.sprinkler !== null ? !!opts.sprinkler : projectSprinklered;
  const cabinet = !!opts.cabinet;
  const storyPct = 100;
  const sMAQ = cellMAQ(m.storage, sprinklered, cabinet, storyPct);
  const cMAQ = cellMAQ(m.closed, sprinklered, cabinet, storyPct);
  const oMAQ = cellMAQ(m.open, sprinklered, cabinet, storyPct);
  const sEx = sMAQ.limit != null && storage != null && storage > sMAQ.limit;
  const cEx = cMAQ.limit != null && closed != null && closed > cMAQ.limit;
  const oEx = oMAQ.limit != null && open != null && open > oMAQ.limit;
  const exceeded = sEx || cEx || oEx;
  return {
    matched: true,
    exceeded,
    storageMAQ: sMAQ.text,
    closedMAQ: cMAQ.text,
    openMAQ: oMAQ.text,
    exceededFlag: exceeded ? 'YES' : 'NO',
    hGroup: exceeded ? m.group : '',
    tableUnit: m.unit,
    codeTable: 'IFC Table ' + m.table,
    usedCabinet: cabinet,
    usedSprinkler: sprinklered,
  };
}
