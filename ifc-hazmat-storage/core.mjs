// IFC hazardous materials storage requirements (Chapter 50, Section 5004). 2024 loaded; 2021 is an empty, marked slot. No AI, no network.
// Blank = unknown, never zero or "no".
import {EDITIONS, editionLabel, sourceFor, FIELDS, NOT_EVALUATED, TABLE_5004_2_2} from './data.mjs';
import {RULES as RULES_2024} from './ifc-2024.mjs';
import * as IFC2021 from './ifc-2021.mjs';
export {EDITIONS, FIELDS, NOT_EVALUATED, TABLE_5004_2_2};
const tri = v => v === true || v === 'yes' ? true : v === false || v === 'no' ? false : null;
const num = v => (v === '' || v == null || !Number.isFinite(+v)) ? null : +v;
const any3 = a => a.includes(true) ? true : a.every(x => x === false) ? false : null;
const all3 = a => a.includes(false) ? false : a.every(x => x === true) ? true : null;
const not3 = x => x === null ? null : !x;
const st = t => t === true ? 'APPLIES' : t === false ? 'DOES_NOT_APPLY' : 'UNRESOLVED';
const s3 = t => t === true ? 'MET' : t === false ? 'NOT_MET' : 'UNKNOWN';
export const EXAMPLE_INPUT = {edition: '2024', exceedsMAQ: true, indoor: true, outdoor: false, storageAreaSqft: 600, hasLiquids: true, hasSolids: false, liqLargestGal: 55, liqAggGal: 1200, material: 'corrosive', incompatible: true, electricSystems: true, tempSensitive: false, pressureTanks: false};
export const LOADED = {2024: true, 2021: IFC2021.LOADED === true && IFC2021.RULES.length > 0};
const RULE_SETS = {2024: RULES_2024, 2021: IFC2021.RULES};
const tableFor = ed => (ed === '2021' && IFC2021.TABLE_5004_2_2_2021) || TABLE_5004_2_2;
const CHAP = {57: 'Chapter 57', 55: 'Chapter 55', 56: 'Chapter 56'};
function cellState(cell) { return cell === 'R' ? true : cell === 'N' || cell === 'A' ? false : null; }
export function evaluate(input = {}) {
  const i = input, ed = EDITIONS.includes(String(i.edition)) ? String(i.edition) : null;
  const out = {edition: editionLabel(ed), source: sourceFor(ed), editionStatus: ed ? (LOADED[ed] ? 'LOADED' : 'NOT_LOADED') : 'CHOOSE', errors: [], provisions: [], notEvaluated: NOT_EVALUATED};
  if (i.edition != null && i.edition !== '' && !ed) out.errors.push('edition must be 2021 or 2024.');
  for (const f of FIELDS) if (f.t === 'num' && i[f.k] != null && i[f.k] !== '' && (num(i[f.k]) == null || num(i[f.k]) < 0)) out.errors.push(`${f.k} must be a number of zero or more.`);
  if (i.material && !TABLE_5004_2_2.some(r => r.k === i.material)) out.errors.push('material is not a Table 5004.2.2 row.');
  if (out.errors.length) return out;
  out.summary = {applies: 0, unresolved: 0, exempt: 0, doesNotApply: 0};
  if (!ed) { out.message = 'Choose the IFC edition (2021 or 2024). Nothing is evaluated until you do.'; return out; }
  if (!LOADED[ed]) { out.message = `The ${ed} IFC is not loaded in this tool. The slot is ifc-hazmat-storage/ifc-2021.mjs; it is empty because the book was not available. Nothing is evaluated and nothing has been assumed from another edition.`; return out; }
  const exceeds = tri(i.exceedsMAQ), indoor = tri(i.indoor), outdoor = tri(i.outdoor), hasLiquids = tri(i.hasLiquids), hasSolids = tri(i.hasSolids);
  const gt = (v, lim) => num(v) == null ? null : num(v) > lim;
  const liqOver = any3([gt(i.liqLargestGal, 55), gt(i.liqAggGal, 1000)]), solOver = any3([gt(i.solLargestLb, 550), gt(i.solAggLb, 10000)]);
  // Table 5004.2.2 for the chosen material, indoor and outdoor, for the forms stored.
  const row = tableFor(ed).find(r => r.k === i.material), tableLines = [];
  let tableState = null, secThreshold = any3([all3([hasLiquids, liqOver]), all3([hasSolids, solOver])]);
  if (row) {
    if (row.verify) tableLines.push({text: `${row.row}: ${row.why} Confirm in the printed Table 5004.2.2.`, state: 'UNKNOWN'});
    else {
      const parts = [];
      for (const [loc, locT] of [['in', indoor], ['out', outdoor]]) for (const [form, formT] of [['Sol', hasSolids], ['Liq', hasLiquids]]) {
        const cell = row.cells[loc + form], s = cellState(cell);
        parts.push(all3([locT, formT, s]));
        if (locT !== false && formT !== false) tableLines.push({text: `${row.row}, ${loc === 'in' ? 'indoor' : 'outdoor'} ${form === 'Sol' ? 'solids' : 'liquids'}: ${cell === 'R' ? 'secondary containment required' : cell === 'N' ? 'not required' : cell === 'A' ? 'not applicable' : `see IFC ${CHAP[cell]}`}`, state: s3(all3([locT, formT, s]))});
      }
      tableState = any3(parts);
    }
  } else tableLines.push({text: 'Choose the material to check Table 5004.2.2.', state: 'UNKNOWN'});
  const why = [hasLiquids !== false && liqOver ? 'liquids over 55 gal in one vessel or 1,000 gal in all' : '', hasSolids !== false && solOver ? 'solids over 550 lb in one vessel or 10,000 lb in all' : ''].filter(Boolean).join(' and ');
  const c = {i, exceeds, indoor, outdoor, hasLiquids, hasSolids, liqOver, secThreshold, secWhy: why, tableState, tableLines,
    pallets: tri(i.palletsOutdoor), incompatible: tri(i.incompatible), electric: tri(i.electricSystems), failSafe: tri(i.failSafe), ventExempt: tri(i.ventExemptStorage),
    temp: tri(i.tempSensitive), pressure: tri(i.pressureTanks), weather: tri(i.weatherCover),
    tri, num, n: num, any3, all3, not3, state3: s3};
  for (const r of RULE_SETS[ed]) {
    const t = r.when(c); let status = st(t);
    if (status === 'APPLIES' && r.exemptWhen && r.exemptWhen(c) === true) status = 'EXEMPT';
    const finding = r.finding && status !== 'DOES_NOT_APPLY' ? r.finding(c) : undefined;
    out.provisions.push({id: r.id, section: r.section, title: r.title, status, detail: r.detail, ...(finding ? {finding} : {}), ...(r.exceptions && status !== 'DOES_NOT_APPLY' ? {exceptions: r.exceptions(c)} : {})});
  }
  for (const p of out.provisions) out.summary[{APPLIES: 'applies', UNRESOLVED: 'unresolved', EXEMPT: 'exempt', DOES_NOT_APPLY: 'doesNotApply'}[p.status]]++;
  out.caveat = 'Text is a short paraphrase of the IFC, not the code. Read each section. The code official decides compliance.';
  return out;
}
// Carry an H-Class Assigner result into this tool so nothing is retyped. Fills only what the assessment settles.
export function fromAssignment(r) {
  const fields = {}, filled = [];
  const set = (k, v, why) => { fields[k] = v; filled.push({k, why}); };
  if (!r || r.schema !== 'fireToolshed.hClassAssignment.v1' || !Array.isArray(r.areas) || !r.summary) return {error: 'This is not an H-Class Assigner result file.', fields, filled};
  if ((r.summary.groupsTriggered || []).length) set('exceedsMAQ', true, 'a Group H group is triggered, so a control area is over its maximum allowable quantity');
  return {fields, filled};
}
