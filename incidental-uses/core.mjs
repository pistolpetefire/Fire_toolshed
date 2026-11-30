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
  out.requirement = requirementOf(opts, P[0].status);
  for (const p of P) out.summary[{APPLIES: 'applies', UNRESOLVED: 'unresolved', EXEMPT: 'exempt', DOES_NOT_APPLY: 'doesNotApply'}[p.status]]++;
  out.caveat = 'Text is a short paraphrase of the IBC, not the code. Read each section. The code official decides compliance.';
  return out;
}

// What the table asks for this row: rated construction and sprinklers, each REQUIRED, OPTIONAL (the table gives a choice), NOT_REQUIRED or UNKNOWN.
function requirementOf(opts, status) {
  if (status === 'DOES_NOT_APPLY') return {rated: 'NOT_REQUIRED', sprinkler: 'NOT_REQUIRED', text: 'Not an incidental use here.'};
  if (status !== 'APPLIES' || !opts) return {rated: 'UNKNOWN', sprinkler: 'UNKNOWN', text: status === 'UNRESOLVED' ? 'Needs facts.' : 'Not decided here.'};
  const rated = opts.every(o => o.h > 0) ? 'REQUIRED' : 'OPTIONAL';
  const need = o => o.s || o.h === 0, sprinkler = opts.every(need) ? 'REQUIRED' : opts.some(need) ? 'OPTIONAL' : 'NOT_REQUIRED';
  return {rated, sprinkler, text: opts.map(optText).join('; or ')};
}
// Short names so a room schedule's "Use" column can match without retyping.
const ALIASES = {furnace: ['furnace', 'furnace room'], boiler: ['boiler', 'boiler room'], refrigerant: ['refrigerant machinery room', 'refrigerant machinery', 'machinery room'], hydrogen: ['hydrogen fuel gas room', 'hydrogen room'],
  incinerator: ['incinerator', 'incinerator room'], paint: ['paint shop'], labE: ['lab e', 'laboratory group e', 'vocational shop', 'lab', 'laboratory'], labI2: ['lab i-2', 'laboratory group i-2'], labAmb: ['lab ambulatory', 'laboratory ambulatory'],
  laundry: ['laundry', 'laundry room'], laundryI2: ['laundry i-2', 'laundry room i-2'], padded: ['padded cell', 'padded room'], plantI2: ['physical plant', 'maintenance shop'],
  wasteAmbI2: ['waste and linen', 'linen collection', 'soiled linen'], wasteOther: ['waste room', 'trash room', 'waste collection', 'linen room'], storeAmbI2: ['storage', 'storage room'], electrical: ['electrical', 'transformer', 'electrical room']};
const norm = t => String(t || '').toLowerCase().replace(/[^a-z0-9. -]+/g, ' ').replace(/\s+/g, ' ').trim();
export function matchUse(text) {
  const t = norm(text); if (!t) return null;
  const hit = ROWS.find(r => r.k.toLowerCase() === t || norm(r.row) === t) || ROWS.find(r => (ALIASES[r.k] || []).includes(t));
  return hit ? hit.k : null;
}
// A whole room list in one pass. building = {edition, occupancy, ambulatory, storyAreaSqft, notGroupH, ...} defaults; each room can override.
export function evaluateRooms(building = {}, rooms = []) {
  const out = {edition: editionLabel(EDITIONS.includes(String(building.edition)) ? building.edition : null), errors: [], rooms: [], totals: {rated: 0, ratedOrSprinkler: 0, sprinklerOnly: 0, none: 0, unresolved: 0}};
  if (!EDITIONS.includes(String(building.edition))) { out.errors.push('Choose the IBC edition (2021 or 2024).'); return out; }
  for (const room of rooms) {
    const m = {...building, ...room}; let use = ROWS.some(r => r.k === room.use) ? room.use : matchUse(room.use);
    use = refine(use, room.use, m);
    const label = room.name || room.number || `Room ${out.rooms.length + 1}`;
    if (!use) { out.rooms.push({room: label, use: room.use || '', status: 'UNRESOLVED', rated: 'UNKNOWN', sprinkler: 'UNKNOWN', text: room.use ? 'Room use not matched to a Table 509.1 row. Name the row, or it is not an incidental use.' : 'No room use given.', provisions: []}); out.totals.unresolved++; continue; }
    const r = evaluate({...building, ...room, use});
    if (r.errors.length) { out.rooms.push({room: label, use, status: 'UNRESOLVED', rated: 'UNKNOWN', sprinkler: 'UNKNOWN', text: r.errors.join(' '), provisions: []}); out.totals.unresolved++; continue; }
    const q = r.requirement, p4 = r.provisions.find(p => p.id === 'inc-509-4'), p3 = r.provisions.find(p => p.id === 'inc-509-3');
    const status = r.provisions[0].status, findings = r.provisions.map(p => p.finding).filter(Boolean);
    const t = out.totals;
    if (status === 'UNRESOLVED' || status === 'EXEMPT') t.unresolved++; else if (status === 'DOES_NOT_APPLY') t.none++;
    else if (q.rated === 'REQUIRED') t.rated++; else if (q.rated === 'OPTIONAL' && q.sprinkler !== 'NOT_REQUIRED') t.ratedOrSprinkler++; else t.unresolved++;
    out.rooms.push({room: label, use, status, rated: q.rated, sprinkler: q.sprinkler, text: q.text, findings, provided: p4 ? p4.exceptions.map(e => e.state) : [], areaLimit: p3 ? p3.status : null, provisions: r.provisions});
  }
  return out;
}

// Several rows cover one room name and are told apart by occupancy (laundry in I-2, waste rooms, laboratories). Pick the row the building's facts select.
function refine(use, typed, m) {
  const occ = m.occupancy || null, amb = tri(m.ambulatory);
  if (use === 'laundry' && occ === 'I-2') return 'laundryI2';
  if (use === 'wasteOther' || use === 'wasteAmbI2') return occ === 'I-2' || amb === true ? 'wasteAmbI2' : amb === false ? 'wasteOther' : use;
  if (use === 'labE' && ['lab', 'laboratory'].includes(norm(typed))) return occ === 'E' ? 'labE' : occ === 'I-2' ? 'labI2' : amb === true ? 'labAmb' : occ ? null : use;
  return use;
}

// Parse a room schedule exported from Revit (or any CSV/TSV/semicolon text): header row of column names, one room per line.
// Revit habits handled: number and name in separate columns, areas written like "150 SF", tab or semicolon delimiters, a title line above the header, quoted cells.
const HEAD = {number: ['number', 'room number', 'no', 'room no'], name: ['name', 'room name', 'room'], use: ['use', 'room use', 'type', 'function', 'department', 'room type'], roomAreaSqft: ['area', 'area sf', 'area sqft', 'room area', 'area sq ft'],
  hoursProvided: ['rating', 'hours', 'fire rating', 'rated hours', 'wall rating'], roomSprinklered: ['sprinklered', 'sprinkler'], occupancy: ['occupancy', 'occupancy group', 'occupancy classification', 'use group', 'ibc occupancy'], level: ['level', 'floor', 'story'], zone: ['fire area', 'zone', 'fire zone', 'compartment', 'area name'], furnaceBtuh: ['btuh', 'btu', 'furnace btuh'], boilerPsi: ['psi'], boilerHp: ['hp', 'horsepower'], wasteCuFt: ['container volume', 'volume cu ft', 'waste volume']};
function splitLine(line, d) { const o = []; let c = '', q = false; for (const ch of line) { if (ch === '"') q = !q; else if (ch === d && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o.map(x => x.trim()); }
export function parseRoomSchedule(text) {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  const normH = h => h.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  for (let s = 0; s < Math.min(lines.length, 6); s++) {
    const d = ['\t', ';', ','].map(x => [x, lines[s].split(x).length]).sort((a, b) => b[1] - a[1])[0][0];
    const head = splitLine(lines[s], d).map(normH), col = {};
    for (const [k, names] of Object.entries(HEAD)) { const i = head.findIndex(h => names.includes(h)); if (i >= 0) col[k] = i; }
    if (col.name == null && col.use == null) continue;
    const rooms = [];
    for (const l of lines.slice(s + 1)) {
      const c = splitLine(l, d), r = {}, get = k => col[k] == null ? '' : (c[col[k]] || '');
      const name = get('name'), num = get('number');
      if (!name && !num && !get('use')) continue;
      r.name = [num, name].filter(Boolean).join(' ');
      r.use = matchUse(name) ? name : (matchUse(get('use')) ? get('use') : (name || get('use')));
      const area = parseFloat(get('roomAreaSqft').replace(/,/g, '')); if (Number.isFinite(area) && area >= 0) r.roomAreaSqft = area;
      for (const k of ['hoursProvided', 'furnaceBtuh', 'boilerPsi', 'boilerHp', 'wasteCuFt']) { const v = parseFloat(get(k).replace(/,/g, '')); if (Number.isFinite(v) && v >= 0) r[k] = v; }
      if (get('occupancy')) r.occupancy = get('occupancy'); if (get('level')) r.level = get('level'); if (get('zone')) r.zone = get('zone');
      const sp = get('roomSprinklered'); if (sp) r.roomSprinklered = /^(y|yes|true|1)/i.test(sp);
      rooms.push(r);
    }
    return rooms;
  }
  return [];
}
