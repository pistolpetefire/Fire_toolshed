// Fire-resistance ratings (Table 601), exterior walls (Table 705.5) and exterior wall openings (Table 705.8 / 705.9). No AI, no network. Blank = unknown, never zero or "no".
import {EDITION, SOURCE, EDITIONS, editionLabel, sourceFor, TYPES, GROUPS, FIELDS, NOT_EVALUATED} from './data.mjs';
export {EDITION, SOURCE, EDITIONS, TYPES, GROUPS, FIELDS, NOT_EVALUATED};
const tri = v => v === true || v === 'yes' ? true : v === false || v === 'no' ? false : null;
const num = v => (v === '' || v == null || !Number.isFinite(+v)) ? null : +v;
const any3 = a => a.includes(true) ? true : a.every(x => x === false) ? false : null;
const all3 = a => a.includes(false) ? false : a.every(x => x === true) ? true : null;
const not3 = x => x === null ? null : !x;
const ex = (text, t) => ({text, state: t === true ? 'MET' : t === false ? 'NOT_MET' : 'UNKNOWN'});
export const hours = v => v === 'HT' ? 'heavy timber (HT)' : v === '1/HT' ? '1 hour, or heavy timber (HT) where permitted' : v === 'NP' ? 'not permitted' : v === 0 ? 'no rating (0 hours)' : `${v === 1.5 ? '1 1/2' : v} hour${v === 1 ? '' : 's'}`;
// Table 601: one value per type, in TYPES order, with footnote letters per type.
const T601 = {
  frame: {name: 'Primary structural frame', v: [3, 2, 1, 0, 1, 0, 3, 2, 2, 'HT', 1, 0], fn: ['ab', 'abc', 'bc', 'c', 'bc', '', 'a', 'a', 'a', '', 'bc', ''], note: 'f'},
  bearExt: {name: 'Bearing walls, exterior', v: [3, 2, 1, 0, 2, 2, 3, 2, 2, 2, 1, 0], fn: ['ef', 'ef', 'ef', 'ef', 'ef', 'ef', 'ef', 'ef', 'ef', 'ef', 'ef', 'ef']},
  bearInt: {name: 'Bearing walls, interior', v: [3, 2, 1, 0, 1, 0, 3, 2, 2, '1/HT', 1, 0], fn: ['a', 'a', '', '', '', '', '', '', '', 'g', '', '']},
  nonInt: {name: 'Nonbearing walls and partitions, interior', v: [0, 0, 0, 0, 0, 0, 0, 0, 0, 'see 2304.11.2', 0, 0], fn: ['d', 'd', 'd', 'd', 'd', 'd', 'd', 'd', 'd', 'd', 'd', 'd']},
  floor: {name: 'Floor construction and associated secondary members', v: [2, 2, 1, 0, 1, 0, 2, 2, 2, 'HT', 1, 0], fn: ['', '', '', '', '', '', '', '', '', '', '', '']},
  roof: {name: 'Roof construction and associated secondary members', v: [1.5, 1, 1, 0, 1, 0, 1.5, 1, 1, 'HT', 1, 0], fn: ['b', 'bc', 'bc', 'c', 'bc', '', '', '', '', '', 'bc', '']},
};
export const T601_FOOTNOTES = (ed) => ({
  a: 'Roof supports: the rating of the primary structural frame and bearing walls is permitted to be reduced by 1 hour where supporting a roof only.',
  b: `Except in Group F-1, H, M and S-1 occupancies, fire protection of structural members in roof construction is not required where every part of the roof construction is 20 feet or more above any floor${ed === '2024' ? ' or mezzanine' : ''} immediately below. Fire-retardant-treated wood members are allowed for such unprotected members.`,
  c: 'In all occupancies, heavy timber complying with Section 2304.11 is allowed for roof construction, including the primary frame, where a 1-hour or less rating is required.',
  d: 'Not less than the fire-resistance rating required by other sections of the code.',
  e: 'Not less than the fire-resistance rating based on fire separation distance (Table 705.5).',
  f: `Not less than the fire-resistance rating referenced in Section ${ed === '2024' ? '704.9' : '704.10'}.`,
  g: 'Heavy timber bearing walls supporting more than two floors, or more than a floor and a roof, have a fire-resistance rating of not less than 1 hour.',
});
// Table 705.5. Occupancy columns: H, FMS (F-1, M, S-1), OTH (A, B, E, F-2, I, R, S-2, U). Type bands.
const grp = g => /^H-/.test(g) ? 'H' : ['F-1', 'M', 'S-1'].includes(g) ? 'FMS' : 'OTH';
export function wall705_5(type, group, x) {
  const G = grp(group), A = ['IA', 'IVA'].includes(type), B = ['IA', 'IB', 'IVA', 'IVB'].includes(type), C = ['IIB', 'VB'].includes(type);
  if (x < 5) return {H: 3, FMS: 2, OTH: 1}[G];
  if (x < 10) return A ? {H: 3, FMS: 2, OTH: 1}[G] : {H: 2, FMS: 1, OTH: 1}[G];
  if (x < 30) return B ? {H: 2, FMS: 1, OTH: 1}[G] : C ? {H: 1, FMS: 0, OTH: 0}[G] : {H: 1, FMS: 1, OTH: 1}[G];
  return 0;
}
// Openings table: rows by fire separation distance; [UP,NS, UP,S, P]; 'NP' not permitted, 'NL' no limit.
const OPEN = [[0, 3, 'NP', 'NP', 'NP'], [3, 5, 'NP', 15, 15], [5, 10, 10, 25, 25], [10, 15, 15, 45, 45], [15, 20, 25, 75, 75], [20, 25, 45, 'NL', 'NL'], [25, 30, 70, 'NL', 'NL'], [30, Infinity, 'NL', 'NL', 'NL']];
export function openingsLimit(x, protectedOpenings, sprinklered, group) {
  const row = OPEN.find(r => x >= r[0] && x < r[1]); if (!row) return null;
  const hRow = /^H-[123]$/.test(group || '');
  const col = protectedOpenings === true ? 4 : protectedOpenings === false ? ((sprinklered === true && !hRow) ? 3 : sprinklered === false || hRow ? 2 : null) : null;
  return col == null ? null : row[col];
}
export function evaluate(input = {}) {
  const i = input, ed = EDITIONS.includes(String(i.edition)) ? String(i.edition) : null;
  const out = {edition: editionLabel(ed), source: sourceFor(ed), errors: [], provisions: [], notEvaluated: NOT_EVALUATED};
  if (i.edition != null && i.edition !== '' && !ed) out.errors.push('edition must be 2021 or 2024.');
  if (i.type != null && i.type !== '' && !TYPES.includes(i.type)) out.errors.push('Unknown type of construction.');
  if (i.group != null && i.group !== '' && !GROUPS.includes(i.group)) out.errors.push('Unknown occupancy group.');
  for (const k of ['fsd', 'openingPct']) if (i[k] != null && i[k] !== '' && (num(i[k]) == null || num(i[k]) < 0)) out.errors.push(`${k} must be a number of zero or more.`);
  if (out.errors.length) return out;
  const P = out.provisions, type = TYPES.includes(i.type) ? i.type : null, group = GROUPS.includes(i.group) ? i.group : null, fsd = num(i.fsd);
  const spr = tri(i.sprinklered), FN = T601_FOOTNOTES(ed);
  const add = (id, section, title, status, detail, extra = {}) => P.push({id, section, title, status, detail, ...extra});
  const t = type ? TYPES.indexOf(type) : -1;
  // Table 601
  for (const [k, row] of Object.entries(T601)) {
    if (k === 'bearExt') continue;
    const sec = `Table 601`;
    if (t < 0) { add('r-601-' + k, sec, row.name, 'UNRESOLVED', 'Choose the type of construction.'); continue; }
    const v = row.v[t], fns = row.fn[t].split('');
    let detail = `Type ${type}: ${hours(v)}.`, exceptions = [], status = 'APPLIES';
    if (k === 'frame' || k === 'bearInt') { /* footnote a */
      if (fns.includes('a')) { const r = tri(i.roofOnly); exceptions.push(ex('Supports a roof only: the rating is permitted to be reduced by 1 hour (footnote a)' + (typeof v === 'number' ? `, to ${hours(Math.max(v - 1, 0))}` : ''), r)); }
    }
    if (k === 'frame' || k === 'roof') {
      if (fns.includes('b')) exceptions.push(ex('Every part of the roof is 20 ft or more above the floor below: roof framing protection is not required, except in F-1, H, M and S-1 (footnote b)', all3([tri(i.roof20ft), group == null ? null : !['F-1', 'M', 'S-1'].includes(group) && !/^H-/.test(group)])));
      if (fns.includes('c')) exceptions.push(ex('Heavy timber (Section 2304.11) is allowed for the roof where 1 hour or less is required (footnote c)', all3([tri(i.htRoof), typeof v === 'number' ? v <= 1 : null])));
    }
    if (k === 'bearInt' && fns.includes('g')) exceptions.push(ex('Heavy timber bearing walls over two floors, or a floor and a roof: not less than 1 hour (footnote g)', tri(i.htBearingWalls)));
    const notes = fns.map(f => `Footnote ${f}: ${FN[f]}`);
    if (k === 'frame') notes.push('Footnote f: ' + FN.f);
    add('r-601-' + k, sec, row.name, status, detail + (notes.length ? ' ' + notes.join(' ') : ''), exceptions.length ? {exceptions} : {});
  }
  // Table 705.5
  const base = type && group && fsd != null ? wall705_5(type, group, fsd) : null;
  const e = [
    ex('Open parking garage complying with Section 406: no rating for cells marked footnote c', tri(i.openParking)),
    ex('Building contains only a Group U private garage or carport, fire separation distance 5 ft or more (footnote h): no rating', all3([tri(i.uGarageOnly), fsd == null ? null : fsd >= 5, group === 'U' ? true : group == null ? null : false])),
    ex('Group R-3 of Type IIB or VB with fire separation distance 5 ft or more (footnote i): no rating', all3([group == null ? null : group === 'R-3', type == null ? null : ['IIB', 'VB'].includes(type), fsd == null ? null : fsd >= 5])),
    ex(`Nonbearing exterior wall permitted unlimited unprotected openings (footnote g): 0 hours`, all3([tri(i.unlimitedOpeningsAllowed), not3(tri(i.bearing))])),
  ];
  const cellC = base === 1 && fsd != null && fsd >= 10 && fsd < 30 && group && grp(group) === 'OTH' && type && !['IIB', 'VB'].includes(type);
  const zero = any3([cellC ? tri(i.openParking) : false, e[1].state === 'MET', e[2].state === 'MET', e[3].state === 'MET'].map(x => x === 'MET' ? true : x));
  let st705 = base == null ? 'UNRESOLVED' : (zero === true ? 'EXEMPT' : 'APPLIES');
  add('r-705-5', 'Table 705.5', 'Exterior wall rating by fire separation distance', st705, base == null ? 'Enter the type of construction, the occupancy group and the fire separation distance.' : `Type ${type}, Group ${group}, fire separation distance ${fsd} ft: ${hours(base)}.${zero === true ? ' A footnote reduces this to no rating for the conditions you answered.' : ''} Table 705.5 footnote d: the rating is set by the wall's own fire separation distance and its story. Footnote a: load-bearing exterior walls also meet Table 601.${grp(group) === 'H' ? ' For special Group H requirements see Section 415.6.' : ''}`, {exceptions: e});
  // Bearing exterior wall governing
  const bt = t >= 0 ? T601.bearExt.v[t] : null, bearing = tri(i.bearing);
  add('r-601-bearExt', 'Table 601, Table 705.5', 'Bearing walls, exterior: governing rating', t < 0 ? 'UNRESOLVED' : bearing === false ? 'DOES_NOT_APPLY' : bearing === null ? 'UNRESOLVED' : base == null ? 'UNRESOLVED' : 'APPLIES',
    t < 0 ? 'Choose the type of construction.' : bearing === false ? 'The wall is nonbearing; Table 705.5 alone sets its rating.' : `Table 601 gives ${hours(bt)} for Type ${type} exterior bearing walls (footnote e: not less than the rating based on fire separation distance; footnote f: not less than Section ${ed === '2024' ? '704.9' : '704.10'}).` + (base != null && bearing === true ? ` Table 705.5 gives ${hours(base)}. The wall carries the greater: ${hours(Math.max(bt, base))}.` : ' Enter whether the wall is load-bearing, the group and the fire separation distance to settle the greater of the two.'));
  // Openings
  const pct = num(i.openingPct), prot = tri(i.openingsProtected), tbl = ed === '2024' ? 'Table 705.9' : ed === '2021' ? 'Table 705.8' : 'Table 705.8 (2021) / 705.9 (2024)';
  const lim = fsd != null && group ? openingsLimit(fsd, prot, spr, group) : null;
  let opSt = 'UNRESOLVED', opDetail = 'Enter the fire separation distance, the occupancy group, the sprinkler answer and whether the openings are protected.', finding;
  const ex2 = [];
  const isH23 = group && /^H-[23]$/.test(group), isR3 = group === 'R-3';
  if (lim != null) {
    let L = lim; const notes = [];
    if (isR3 && fsd >= 3 && fsd < 5 && typeof L === 'number') { L = Math.min(L, 25); notes.push('Footnote d: 25 percent maximum for Group R-3.'); }
    if (isR3 && fsd >= 5 && fsd < 30) { L = 'NL'; notes.push('Footnote f: not limited for Group R-3 with fire separation distance of 5 ft or more.'); }
    if (tri(i.openParking) === true && fsd >= 10) { L = 'NL'; notes.push('Footnote g: not limited in an open parking garage with fire separation distance of 10 ft or more.'); }
    if (tri(i.uGarageOnly) === true && group === 'U' && fsd >= 5) { L = 'NL'; notes.push('Footnote j: not limited for a building containing only a Group U private garage or carport with fire separation distance of 5 ft or more.'); }
    if (isH23 && prot === false && fsd < 15) { L = 'NP'; notes.push('Footnote e: unprotected openings are not permitted with fire separation distance under 15 ft for Group H-2 and H-3.'); }
    if (/^H-[123]$/.test(group) && spr === true && prot === false) notes.push('Footnote i: the sprinklered column does not apply to Group H-1, H-2 and H-3, so the nonsprinklered value is used.');
    if (fsd < 3 || (L === 'NP')) notes.push(fsd < 3 ? 'Footnotes b, c and k apply to fire separation distance under 3 ft (fire walls, same-lot buildings, S-2 garage to R-2).' : '');
    if (tri(i.r3Accessory) === true) notes.push('Footnote h: this footnote marks the unprotected, nonsprinklered 10 and 15 percent values and states it includes buildings accessory to Group R-3. Read the table.');
    opDetail = `${tbl}: fire separation distance ${fsd} ft, ${prot ? 'protected openings' : spr === true && !/^H-[123]$/.test(group) ? 'unprotected openings, sprinklered building' : 'unprotected openings, nonsprinklered building'}: ${L === 'NL' ? 'no limit' : L === 'NP' ? 'not permitted' : L + ' percent of the exterior wall area per story'}. ` + notes.filter(Boolean).join(' ');
    if (pct != null) { if (L === 'NP' && pct > 0) finding = `${pct}% openings entered where openings are not permitted.`; else if (typeof L === 'number' && pct > L) finding = `${pct}% openings exceeds the ${L}% limit.`; }
    opSt = 'APPLIES';
  } else if (fsd != null && group && prot == null) {
    const mk = c => openingsLimit(fsd, c.prot, c.spr, group), v = [mk({prot: true}), mk({prot: false, spr: true}), mk({prot: false, spr: false})];
    opDetail = `Enter whether the openings are protected and whether the building is sprinklered. Limits at ${fsd} ft: protected ${v[0] === 'NL' ? 'no limit' : v[0] === 'NP' ? 'not permitted' : v[0] + '%'}; unprotected sprinklered ${v[1] === 'NL' ? 'no limit' : v[1] === 'NP' ? 'not permitted' : v[1] + '%'}; unprotected nonsprinklered ${v[2] === 'NL' ? 'no limit' : v[2] === 'NP' ? 'not permitted' : v[2] + '%'} (before footnotes).`;
  }
  add('r-705-openings', tbl, 'Maximum area of exterior wall openings', opSt, opDetail, finding ? {finding} : {});
  const s = {applies: 0, doesNotApply: 0, unresolved: 0, exempt: 0};
  for (const p of P) s[p.status === 'APPLIES' ? 'applies' : p.status === 'DOES_NOT_APPLY' ? 'doesNotApply' : p.status === 'EXEMPT' ? 'exempt' : 'unresolved']++;
  out.summary = s;
  out.caveat = (ed ? '' : 'Choose the code edition (2021 or 2024). ') + `${editionLabel(ed)} only. Unknown inputs are never treated as no. Text is a short paraphrase; read the table and its footnotes.`;
  return out;
}
export const EXAMPLE_INPUT = {edition: '2024', type: 'IIB', group: 'B', sprinklered: true, roofOnly: false, roof20ft: false, htRoof: false, htBearingWalls: false, fsd: 12, bearing: false, openParking: false, uGarageOnly: false, unlimitedOpeningsAllowed: false, r3Accessory: false, openingsProtected: false, openingPct: 30};
