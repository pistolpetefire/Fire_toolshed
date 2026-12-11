// Settles "harmful if swallowed" (H302) with numbers. The fire code's toxic limit is a rat oral LD50 of 500 mg/kg or less.
// Order: the product value printed on the SDS, then the OSHA 1910.1200 Appendix A mixture formula using measured rat values
// (oral-ld50.json). Anything the numbers cannot settle stays with a person.
import {upperPercent} from './cas-check.mjs?v=20261211e';

const NONE = 'No applicable code hazard identified';
const WATER = '7732-18-5';
const LIMIT = 500;          // IFC 202 toxic, oral
const CLEAR = 900;          // a calculated value must beat the limit by the study-to-study scatter of rat LD50 results
const LABEL = 2000;         // top of GHS Category 4: the listed ingredients must be able to explain the H302 on the SDS
const POINT = {H300: 5, H301: 100, H302: 500}; // OSHA point estimates for a classified ingredient
const Q = 'H302 (harmful if swallowed)';

/** Works out the mixture value. Returns {safe, ate} or {safe: false, why}. */
export function mixtureOral(p, table, ld50) {
  const parts = String(p.components || '').split('; ').map(x => ({
    name: x.split(' (CAS ')[0], cas: x.match(/\(CAS ([^)]*)\)/)?.[1], conc: x.match(/\(CAS [^)]*\)\s*(.+)$/)?.[1] || ''
  })).filter(x => x.cas);
  if (!parts.length) return {safe: false, why: 'no ingredients with CAS numbers were read'};
  let measured = 0, label = 0, unknown = 0, assumed = false;
  const used = [], missing = [];
  for (const i of parts) {
    if (i.cas === WATER) continue;
    const percent = upperPercent(i.conc)?.value ?? 100;
    const codes = (table.codes[i.cas] || '').split(' ').filter(Boolean);
    const listed = codes.map(c => POINT[c]).filter(Boolean);
    let value = ld50.mgkg[i.cas];
    if (!value && (codes.includes('H300') || codes.includes('H301'))) return {safe: false, why: i.name + ' ' + i.cas + ' is listed as toxic by swallowing and has no measured value'};
    if (!value && codes.includes('H302')) { value = 300; assumed = true; } // low end of Category 4; a guess, not a measurement
    let bound = false;
    if (!value && !codes.length && ld50.over?.[i.cas]) { value = ld50.over[i.cas]; bound = true; } // a study found it above this; the bound is the safe side
    if (value) { measured += percent / value; used.push(i.name + ' ' + (upperPercent(i.conc) ? i.conc : '(percentage not read, taken as 100%)') + ' at ' + (bound ? 'more than ' : '') + value + ' mg/kg'); }
    else if (!codes.length) { unknown += percent; missing.push(i.name + ' ' + i.cas); }
    const worst = Math.min(...listed, value || Infinity);
    if (worst < Infinity) label += percent / worst;
  }
  if (unknown > 10) return {safe: false, why: 'no measured value for ' + missing.join(', ')};
  const ate = measured ? Math.round(100 / measured) : Infinity;
  if (ate <= CLEAR) return {safe: false, ate, assumed, why: 'the calculated value is about ' + ate + ' mg/kg, too close to or under the 500 limit (' + used.join('; ') + ')'};
  if (!label || 100 / label > LABEL) return {safe: false, why: 'the listed ingredients do not explain the H302 warning'};
  return {safe: true, ate, used};
}

/** Applies the result to a freshly read material (mutates it). `read` is the reader's result. */
export function settleOral(p, read, table, ld50) {
  const q = p.questions.find(x => x.startsWith(Q));
  if (!q) return;
  const row = p.hazards.find(h => h.type === 'Toxic' && h.confirm);
  const drop = () => { p.questions = p.questions.filter(x => x !== q); };
  const notToxic = basis => {
    drop();
    p.oralSafe = true;
    p.oralNote = 'H302 not counted as toxic: ' + basis;
    if (!row) return;
    p.hazards = p.hazards.filter(h => h !== row);
    if (!p.hazards.length) p.hazards = [{type: NONE, classification: 'Not applicable', category: 'Not applicable', calculated: true,
      sdsEvidence: p.oralNote, codeReference: row.codeReference, rationale: 'Read by fixed rules from the SDS (no AI). ' + p.oralNote + ' Reviewer validation required.', databaseChecks: []}];
  };
  const own = read.productOral;
  if (own) {
    const shown = (own.over ? 'more than ' : '') + own.value + ' mg/kg';
    if (own.over ? own.value >= LIMIT : own.value > LIMIT) return notToxic('the SDS gives a product oral value of ' + shown + ', above the 500 mg/kg limit.');
    if (!own.over) {
      drop();
      if (row) { delete row.confirm; row.rationale += ' The SDS product oral value is ' + shown + ', within the toxic limit.'; }
      return;
    }
  }
  const why = read.secretIngredient ? {safe: false, why: 'Section 3 has a trade secret ingredient with no CAS number'} : mixtureOral(p, table, ld50);
  if (why.safe) return notToxic('calculated mixture value ' + (why.ate === Infinity ? 'far above' : 'about ' + why.ate + ' mg/kg, above') + ' the 500 mg/kg limit' + (why.used.length ? ' (' + why.used.join('; ') + ')' : '') + '.');
  if (why.ate <= LIMIT && !why.assumed && row) { // measured values alone put it at or under 500 mg/kg: toxic, and no person needs to decide
    drop(); delete row.confirm;
    row.rationale += ' Calculated mixture value about ' + why.ate + ' mg/kg from measured rat values, at or under the 500 mg/kg limit (OSHA 1910.1200 Appendix A).';
    p.oralNote = 'H302 counted as toxic: calculated mixture value about ' + why.ate + ' mg/kg.';
    return;
  }
  // Rule R9: H302 is GHS Category 4 (above 300 mg/kg). With no oral value at or under 500 anywhere on the SDS or in the ingredient data, and no ingredient listed as toxic
  // by swallowing, it is not counted as toxic. A calculated value close to the limit, or any printed value at or under 500, stays with a person.
  if (!why.ate && /^(?:no measured value|the listed ingredients do not explain|no ingredients with CAS numbers|Section 3 has a trade secret)/.test(why.why) && !(read.oralLow !== null && read.oralLow !== undefined && read.oralLow <= LIMIT))
    return notToxic('H302 is Category 4, above 300 mg/kg, and no oral value at or under 500 mg/kg was found on the SDS or in the ingredient data (rule R9).');
  p.questions = p.questions.map(x => x === q ? q + ' Not settled by calculation: ' + why.why + '.' : x);
}
