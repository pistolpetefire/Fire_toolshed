// Incidental uses (IBC 509, Table 509.1), 2021 or 2024. No AI, no network. Blank = unknown, never zero or "no".
import {EDITIONS, editionLabel, sourceFor, FIELDS, ROWS, OCCUPANCIES, NOT_EVALUATED} from './data.mjs';
export {EDITIONS, FIELDS, ROWS, NOT_EVALUATED};
const tri = v => v === true || v === 'yes' ? true : v === false || v === 'no' ? false : null;
const num = v => (v === '' || v == null || !Number.isFinite(+v)) ? null : +v;
const any3 = a => a.includes(true) ? true : a.every(x => x === false) ? false : null;
const all3 = a => a.includes(false) ? false : a.every(x => x === true) ? true : null;
const gt = (v, lim) => num(v) == null ? null : num(v) > lim;
const st = t => t === true ? 'APPLIES' : t === false ? 'DOES_NOT_APPLY' : 'UNRESOLVED';
const s3 = t => t === true ? 'MET' : t === false ? 'NOT_MET' : 'UNKNOWN';
export const EXAMPLE_INPUT = {edition: '2024', use: 'laundry', occupancy: 'R', ambulatory: false, dwellingUnit: false, roomAreaSqft: 150, storyAreaSqft: 5000, hoursProvided: 0, roomSprinklered: true};
// Options: each is {h: hours, s: sprinkler required}. A room complies if it meets any option. "or" = two options; "and" = one option with both.
const OR = (...o) => o;
const one = (h, s) => ({h, s});
// row -> {applies(c), options(c, ed)}
const RULE = {
  furnace: {applies: c => gt(c.i.furnaceBtuh, 400000), options: () => OR(one(1, false), one(0, true)), why: 'equipment over 400,000 Btu per hour input'},
  boiler: {applies: c => all3([gt(c.i.boilerPsi, 15), gt(c.i.boilerHp, 10)]), options: () => OR(one(1, false), one(0, true)), why: 'largest equipment over 15 psi and 10 horsepower (both)'},
  refrigerant: {applies: () => true, options: () => OR(one(1, false), one(0, true))},
  hydrogen: {applies: c => c.notH, options: c => c.occ == null ? null : ['B', 'F', 'M', 'S', 'U'].includes(c.occ) ? OR(one(1, false)) : ['A', 'E', 'I-1', 'I-2', 'I-3', 'I-4', 'R'].includes(c.occ) ? OR(one(2, false)) : null, note: 'Table 509.1 gives 1 hour in Group B, F, M, S and U and 2 hours in Group A, E, I and R. No sprinkler alternative.'},
  incinerator: {applies: () => true, options: () => OR(one(2, true))},
  paint: {applies: c => all3([c.notH, c.occ == null ? null : c.occ !== 'F']), options: () => OR(one(2, false), one(1, true))},
  labE: {applies: c => all3([c.notH, c.occ == null ? null : c.occ === 'E']), options: () => OR(one(1, false), one(0, true))},
  labI2: {applies: c => all3([c.notH, c.occ == null ? null : c.occ === 'I-2']), options: () => OR(one(1, true))},
  labAmb: {applies: c => all3([c.notH, c.amb]), options: () => OR(one(1, false), one(0, true))},
  laundry: {applies: c => gt(c.i.roomAreaSqft, 100), options: () => OR(one(1, false), one(0, true)), why: 'room over 100 sq ft', note: 'In Group I-2 the more specific I-2 laundry row also applies. Run that row too.'},
  laundryI2: {applies: c => all3([c.occ == null ? null : c.occ === 'I-2', gt(c.i.roomAreaSqft, 100)]), options: (c, ed) => ed === '2024' ? OR(one(1, true)) : OR(one(1, false)), why: 'Group I-2 laundry over 100 sq ft'},
  padded: {applies: c => c.padded, options: (c, ed) => ed === '2024' ? OR(one(1, true)) : OR(one(1, false))},
  plantI2: {applies: c => c.occ == null ? null : c.occ === 'I-2', options: (c, ed) => ed === '2024' ? OR(one(1, true)) : OR(one(1, false))},
  wasteAmbI2: {applies: (c, ed) => all3([any3([c.amb, c.occ == null ? null : c.occ === 'I-2']), gt(c.i.wasteCuFt, ed === '2024' ? 8.67 - 1e-9 : 10 - 1e-9)]), options: (c, ed) => ed === '2024' ? OR(one(1, true)) : OR(one(1, false)), why: 'aggregate container volume at or over the edition threshold (8.67 cu ft in 2024, 10 cu ft in 2021)'},
  wasteOther: {applies: c => all3([c.amb === null ? null : !c.amb, c.occ == null ? null : c.occ !== 'I-2', gt(c.i.roomAreaSqft, 100)]), options: () => OR(one(1, false), one(0, true)), why: 'room over 100 sq ft'},
  storeAmbI2: {applies: (c, ed) => all3([any3([c.amb, c.occ == null ? null : c.occ === 'I-2']), gt(c.i.roomAreaSqft, ed === '2024' ? 50 : 100)]), options: (c, ed) => ed === '2024' ? OR(one(1, true)) : OR(one(1, false)), why: 'room over 50 sq ft in 2024, over 100 sq ft in 2021'},
  electrical: {applies: () => null, options: () => null},
};
const hrs = h => h === 0 ? 'no rating' : `${h} hour${h > 1 ? 's' : ''}`;
const optText = o => o.h === 0 ? 'automatic sprinkler system (with smoke-resisting enclosure per 509.4.2)' : `${hrs(o.h)}${o.s ? ' and automatic sprinkler system' : ''}`;
export function evaluate(input = {}) {
  const i = input, ed = EDITIONS.includes(String(i.edition)) ? String(i.edition) : null;
  const out = {edition: editionLabel(ed), source: sourceFor(ed), errors: [], provisions: [], notEvaluated: NOT_EVALUATED, summary: {applies: 0, unresolved: 0, exempt: 0, doesNotApply: 0}};
  if (i.edition != null && i.edition !== '' && !ed) out.errors.push('edition must be 2021 or 2024.');
  for (const f of FIELDS) if (f.t === 'num' && i[f.k] != null && i[f.k] !== '' && (num(i[f.k]) == null || num(i[f.k]) < 0)) out.errors.push(`${f.k} must be a number of zero or more.`);
  if (i.use && !ROWS.some(r => r.k === i.use)) out.errors.push('use is not a Table 509.1 row.');
  if (i.occupancy && !OCCUPANCIES.includes(i.occupancy)) out.errors.push('occupancy is not a listed group.');
  if (out.errors.length) return out;
  if (!ed) { out.message = 'Choose the IBC edition (2021 or 2024). Nothing is evaluated until you do.'; return out; }
  if (!i.use) { out.message = 'Choose the incidental use to check.'; return out; }
  const c = {i, occ: i.occupancy || null, amb: tri(i.ambulatory), notH: tri(i.notGroupH), padded: tri(i.padded)};
  const P = out.provisions, r = ROWS.find(x => x.k === i.use), rule = RULE[i.use];
  const add = (id, section, title, t, detail, extra = {}) => P.push({id, section, title, status: extra.status || st(t), detail, ...(extra.finding ? {finding: extra.finding} : {}), ...(extra.exceptions ? {exceptions: extra.exceptions} : {})});
  const dwell = tri(i.dwellingUnit), rowApplies = rule.applies(c, ed);
  add('inc-509-1', '509.1, Table 509.1', r.row, dwell === true ? false : rowApplies,
    'Incidental uses are ancillary functions that generally pose a greater risk to the occupancy and are limited to those listed in Table 509.1. Uses within and serving a dwelling unit are excepted.',
    {exceptions: rowApplies !== false && dwell !== true ? [{text: 'Exception: the room is within and serves a dwelling unit (then Section 509 does not apply). Answer the dwelling unit question to settle it.', state: dwell === null ? 'UNKNOWN' : 'NOT_MET'}] : undefined, finding: rowApplies === true && rule.why ? `Listed because: ${rule.why}.` : i.use === 'electrical' ? 'Table 509.1 sends electrical installations to NFPA 70 (110.26 to 110.34 and 450.8 to 450.48). Not evaluated here.' : undefined});
  if (i.use === 'electrical') { P[0].status = 'UNRESOLVED'; }
  const active = P[0].status === 'APPLIES';
  add('inc-509-2', '509.2', 'Occupancy classification', active, 'An incidental use is not classified separately. It is part of the occupancy of the building it is in.');
  const ra = num(i.roomAreaSqft), sa = num(i.storyAreaSqft), pct = ra != null && sa ? ra / sa * 100 : null;
  add('inc-509-3', '509.3', 'Area limitation: 10 percent of the story', active === true ? (pct == null ? null : true) : active, 'Incidental uses do not occupy more than 10 percent of the building area of the story they are on.',
    {finding: pct != null && pct > 10 ? `Over the limit: ${ra} sq ft is ${pct.toFixed(1)} percent of ${sa} sq ft.` : undefined, exceptions: pct == null ? [{text: 'Enter the room area and the story area to check the 10 percent limit.', state: 'UNKNOWN'}] : [{text: `Room is ${pct.toFixed(1)} percent of the story`, state: s3(pct <= 10)}]});
  const opts = rule.options(c, ed);
  if (opts) {
    const h = num(i.hoursProvided), sp = tri(i.roomSprinklered);
    const okOpt = o => all3([h == null ? null : h >= o.h, o.h === 0 || o.s ? sp : true]);
    const met = any3(opts.map(okOpt));
    const ex = opts.map(o => ({text: `Option: ${optText(o)}`, state: s3(okOpt(o))}));
    add('inc-509-4', '509.4, Table 509.1', 'Required separation and protection', active, `${ed} IBC Table 509.1 requires, for this row: ${opts.map(optText).join('; or ')}.${rule.note ? ' ' + rule.note : ''} The separation is a fire barrier (Section 707), a horizontal assembly (Section 711), or both. A room that meets any one option complies.`,
      {exceptions: ex, finding: active === true && met === false ? 'What you entered does not meet any option for this row.' : undefined});
    if (active === true) {
      add('inc-509-4-1', '509.4.1', 'Fire-resistance-rated separation construction', opts.some(o => o.h > 0), 'Where a rated separation is provided it is a fire barrier built to Section 707 or a horizontal assembly built to Section 711, or both. Construction supporting 1-hour barriers or assemblies in Type IIB, IIIB and VB buildings need not be rated unless other sections require it.');
      add('inc-509-4-2', '509.4.2, 509.4.2.1', 'Sprinkler-only protection: smoke-resisting enclosure', opts.some(o => o.h === 0), 'Where the table lets a sprinkler system stand alone, the room is enclosed by construction that resists the passage of smoke. Walls run from the foundation or floor assembly below to the underside of the rated ceiling, floor or roof assembly, deck or slab above. Doors are self-closing or close automatically on smoke detection (716.2.6.6), have no air transfer openings and are not undercut beyond NFPA 80. Walls have no air transfer openings unless fitted with smoke dampers (710.8). Only the incidental use space need be sprinklered.');
    }
  } else if (i.use === 'hydrogen') {
    add('inc-509-4', '509.4, Table 509.1', 'Required separation and protection', active === false ? false : null, 'Choose the occupancy group to read the hydrogen fuel gas room row: 1 hour in Group B, F, M, S and U; 2 hours in Group A, E, I and R.');
  }
  for (const p of P) out.summary[{APPLIES: 'applies', UNRESOLVED: 'unresolved', EXEMPT: 'exempt', DOES_NOT_APPLY: 'doesNotApply'}[p.status]]++;
  out.caveat = 'Text is a short paraphrase of the IBC, not the code. Read each section. The code official decides compliance.';
  return out;
}
