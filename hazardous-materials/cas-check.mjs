// CAS hazard check against cas-hazards.json (EU CLP Annex VI Table 3). It only adds hazards for a person to decide; it never
// clears one, and a CAS that is not listed says nothing about safety.
import {casTokens, validCas} from './cas.mjs?v=20261203h';
import {H} from './sds-reader.mjs?v=20261203m';

// Health hits count only for corrosive, toxic and highly toxic (IBC Table 307.1(2), H-codes per 2024 IFC Table E104.2).
const entry = c => c !== 'H229' && H[c] ? {type: H[c][0], cls: H[c][1], category: H[c][2]} : null;
const NONE = 'No applicable code hazard identified';
const FIRE = /flammable|combustible/i;

/** Adds database hits to one material (mutates it). Returns true when something now needs a person. */
export function checkCas(p, table) {
  if (p.casChecked === table.version) return false;
  const list = casTokens(p.cas + '; ' + p.components).filter(validCas);
  if (!list.length) return false;
  p.casChecked = table.version;
  const parts = String(p.components || '').split('; ');
  const hits = [], add = new Map();
  for (const cas of list) {
    const codes = (table.codes[cas] || '').split(' ').filter(c => entry(c));
    const fresh = codes.filter(c => {
      const e = entry(c);
      return !p.hazards.some(h => !h.fromCasTable && (h.type === e.type || (FIRE.test(e.type) && FIRE.test(h.type))));
    });
    if (!fresh.length) continue;
    const part = parts.find(x => x.includes(cas)) || '';
    const conc = part.match(/\(CAS [^)]*\)\s*(.+)$/)?.[1] || 'percentage not read';
    const name = part.split(' (CAS ')[0] || p.name;
    hits.push(name + ' ' + cas + ' (' + conc + '): ' + fresh.map(c => c + ' ' + entry(c).type.toLowerCase()).join(', '));
    for (const c of fresh) {
      const e = entry(c), row = add.get(e.type) || {category: e.category, codes: new Set(), cas: new Set()};
      row.codes.add(c); row.cas.add(cas); add.set(e.type, row);
    }
  }
  if (!hits.length) return false;
  const none = p.hazards.find(h => h.type === NONE);
  if (none) { p.sdsNone = none; p.hazards = p.hazards.filter(h => h !== none); }
  for (const [type, r] of add) p.hazards.push({
    type, classification: [...r.codes].join(', ') + ' (ingredient CAS ' + [...r.cas].join(', ') + ')', category: r.category, fromCasTable: true,
    sdsEvidence: 'CAS list, not the SDS: ' + [...r.cas].join(', ') + ' is listed for ' + [...r.codes].join(', ') + '.',
    codeReference: p.hazards[0]?.codeReference || none?.codeReference || 'IBC/IFC',
    rationale: table.source + '. Reviewer validation required.', databaseChecks: []
  });
  p.questions = [...p.questions, 'CAS database hit not shown by the SDS result. Concentration decides: ' + hits.join('; ') + '.'];
  p.reviewedBy = ''; p.reviewedAt = '';
  return true;
}
