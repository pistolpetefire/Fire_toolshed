// CAS hazard check against cas-hazards.json (EU CLP Annex VI Table 3). It only adds hazards for a person to decide; it never
// clears one, and a CAS that is not listed says nothing about safety.
import {casTokens, validCas} from './cas.mjs?v=20261203h';
import {H} from './sds-reader.mjs?v=20261203k';

// Not code hazards here: irritants, sensitizers, serious eye damage, pressurised-container wording.
const SKIP = new Set(['H229', 'H315', 'H317', 'H318', 'H319', 'H320', 'H334', 'H335']);
const HEALTH_OTHER = /^H(302|304|312|332|336|340|341|350|351|360|361|362|370|371|372|373)$/;
const entry = c => SKIP.has(c) ? null : H[c] ? {type: H[c][0], cls: H[c][1], category: H[c][2]} : HEALTH_OTHER.test(c) ? {type: 'Other health hazard', cls: c, category: 'Health'} : null;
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
      return !p.hazards.some(h => !h.fromCasTable && (e.type === 'Other health hazard' ? h.classification.includes(c) : h.type === e.type || (FIRE.test(e.type) && FIRE.test(h.type))));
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
