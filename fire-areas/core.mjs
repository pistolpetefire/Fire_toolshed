// Fire areas (IBC 901.7, 707.3.10, Table 707.3.10), 2021 or 2024. No AI, no network. Blank = unknown, never zero or "no".
import {EDITIONS, editionLabel, sourceFor, TABLE_707_3_10, NOT_EVALUATED} from './data.mjs';
export {EDITIONS, TABLE_707_3_10, NOT_EVALUATED};
const num = v => (v === '' || v == null || !Number.isFinite(+v)) ? null : +v;
// Table 707.3.10 row for an occupancy group typed as in a schedule: "A-2" and "A" -> A; "R-2" -> R; "I-2" -> I; F-1, F-2, S-1, S-2, H-1..H-5, U as written.
export function tableGroup(text) {
  const t = String(text || '').toUpperCase().replace(/\s+/g, '').replace(/^GROUP/, '');
  let m;
  if ((m = t.match(/^(F|S)-?([12])$/))) return `${m[1]}-${m[2]}`;
  if ((m = t.match(/^H-?([1-5])$/))) return `H-${m[1]}`;
  if ((m = t.match(/^(A|B|E|I|M|R|U)(-?\d)?$/))) return m[1];
  return null;
}
export function requiredHours(group) { const g = tableGroup(group); if (!g) return null; const row = TABLE_707_3_10.find(r => r.groups.includes(g)); return row ? row.hours : null; }
export const EXAMPLE_INPUT = {edition: '2024', boundariesComplete: true,
  zones: [{name: 'Warehouse N', group: 'S-1', areaSf: 9000}, {name: 'Warehouse S', group: 'S-1', areaSf: 9000}, {name: 'Office', group: 'B', areaSf: 3000}],
  boundaries: [{a: 'Warehouse N', b: 'Warehouse S', hours: 3}, {a: 'Warehouse S', b: 'Office', hours: 1}]};
export function evaluate(input = {}) {
  const ed = EDITIONS.includes(String(input.edition)) ? String(input.edition) : null;
  const out = {edition: editionLabel(ed), source: sourceFor(ed), errors: [], zones: [], boundaries: [], fireAreas: [], notEvaluated: NOT_EVALUATED, summary: {separate: 0, unresolved: 0}};
  if (input.edition != null && input.edition !== '' && !ed) out.errors.push('edition must be 2021 or 2024.');
  const zones = Array.isArray(input.zones) ? input.zones : [], bounds = Array.isArray(input.boundaries) ? input.boundaries : [];
  const seen = new Set();
  for (const z of zones) { if (!z.name) out.errors.push('Every zone needs a name.'); else if (seen.has(z.name)) out.errors.push(`Zone name "${z.name}" is used twice.`); seen.add(z.name); if (z.areaSf != null && z.areaSf !== '' && (num(z.areaSf) == null || num(z.areaSf) < 0)) out.errors.push(`Zone "${z.name}": area must be a number of zero or more.`); }
  for (const b of bounds) { if (!seen.has(b.a) || !seen.has(b.b)) out.errors.push(`Boundary ${b.a} / ${b.b}: both zones must be listed.`); else if (b.a === b.b) out.errors.push(`Boundary ${b.a}: a zone cannot border itself.`); if (b.hours != null && b.hours !== '' && (num(b.hours) == null || num(b.hours) < 0)) out.errors.push(`Boundary ${b.a} / ${b.b}: rating must be a number of zero or more.`); }
  if (out.errors.length) return out;
  if (!ed) { out.message = 'Choose the IBC edition (2021 or 2024). Nothing is evaluated until you do.'; return out; }
  const idx = new Map(zones.map((z, n) => [z.name, n])), parent = zones.map((_, n) => n);
  const find = n => parent[n] === n ? n : (parent[n] = find(parent[n]));
  const union = (a, b) => { parent[find(a)] = find(b); };
  const zinfo = zones.map(z => ({name: z.name, group: z.group || '', tableGroup: tableGroup(z.group), required: requiredHours(z.group), areaSf: num(z.areaSf), level: z.level || ''}));
  out.zones = zinfo;
  const touchUnknown = new Set();
  for (const b of bounds) {
    const za = zinfo[idx.get(b.a)], zb = zinfo[idx.get(b.b)];
    const ra = za.required, rb = zb.required, req = ra == null || rb == null ? null : Math.max(ra, rb), prov = num(b.hours);
    let status, why;
    if (req == null) { status = 'UNKNOWN'; why = `Occupancy group of ${ra == null ? b.a : b.b} is missing or not recognized for Table 707.3.10.`; }
    else if (prov == null) { status = 'UNKNOWN'; why = `Enter the rating of the barrier. ${req} hours is needed to make separate fire areas.`; }
    else if (prov >= req) { status = 'SEPARATES'; why = `${prov} hours meets the ${req} hours required (highest Table 707.3.10 value for the two occupancies).`; }
    else { status = 'MERGES'; why = `${prov === 0 ? 'No rated barrier' : prov + ' hours'} is under the ${req} hours required, so the two zones are one fire area.`; }
    out.boundaries.push({a: b.a, b: b.b, required: req, provided: prov, status, why});
    if (status === 'MERGES') union(idx.get(b.a), idx.get(b.b));
    if (status === 'UNKNOWN') { touchUnknown.add(idx.get(b.a)); touchUnknown.add(idx.get(b.b)); }
  }
  const complete = input.boundariesComplete === true || input.boundariesComplete === 'yes';
  const comps = new Map();
  zinfo.forEach((z, n) => { const r = find(n); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(n); });
  for (const members of comps.values()) {
    const zs = members.map(n => zinfo[n]), areas = zs.map(z => z.areaSf), area = areas.some(a => a == null) ? null : areas.reduce((s, a) => s + a, 0);
    const groups = [...new Set(zs.map(z => z.group).filter(Boolean))], unknown = members.some(n => touchUnknown.has(n)) || !complete || area == null || zs.some(z => !z.group);
    const reasons = [];
    if (!complete) reasons.push('Boundaries are not confirmed complete: a wall you did not list could join this to another fire area.');
    if (members.some(n => touchUnknown.has(n))) reasons.push('A boundary touching this area has no rating or group entered; it may join more areas.');
    if (area == null) reasons.push('Enter every zone area.'); if (zs.some(z => !z.group)) reasons.push('Enter every zone occupancy group.');
    out.fireAreas.push({name: zs.map(z => z.name).join(' + '), zones: zs.map(z => z.name), groups, areaSf: area, mixed: groups.length > 1, status: unknown ? 'UNRESOLVED' : 'SEPARATE', reasons});
    out.summary[unknown ? 'unresolved' : 'separate']++;
  }
  out.summary.fireAreaCount = out.fireAreas.length;
  out.caveat = 'Text is a short paraphrase of the IBC, not the code. Read each section. The code official decides compliance.';
  return out;
}
// Fire areas in the shape the Trigger Finder takes. A mixed-occupancy fire area leaves the group blank so the controlling group is chosen there, never guessed.
export function toTriggerInput(result) {
  return result.fireAreas.map(f => ({name: f.name, ...(f.groups.length === 1 ? {group: f.groups[0].toUpperCase()} : {}), ...(f.areaSf != null ? {areaSf: f.areaSf} : {})}));
}

// Zones from a room schedule (see incidental-uses parseRoomSchedule) with an Occupancy column and a Fire Area / Zone column.
// Rooms in one zone are one fire area by the schedule's own statement. A zone with two occupancies becomes two zones joined by an unrated boundary.
export function zonesFromRooms(rooms) {
  const key = r => r.zone || '', by = new Map(), unplaced = [];
  for (const r of rooms) {
    const g = r.occupancy ? String(r.occupancy).trim().toUpperCase() : '';
    if (!key(r) || !tableGroup(g)) { unplaced.push(r.name || ''); continue; }
    const k = key(r) + '\u0000' + g; if (!by.has(k)) by.set(k, {zone: key(r), group: g, areaSf: 0, level: r.level || ''});
    by.get(k).areaSf += Number(r.roomAreaSqft) || 0;
  }
  const perZone = new Map(); for (const v of by.values()) { if (!perZone.has(v.zone)) perZone.set(v.zone, []); perZone.get(v.zone).push(v); }
  const zones = [], boundaries = [];
  for (const [zone, list] of perZone) {
    const names = list.map(v => list.length > 1 ? `${zone} (${v.group})` : zone);
    list.forEach((v, n) => zones.push({name: names[n], group: v.group, areaSf: v.areaSf, level: v.level}));
    for (let n = 1; n < names.length; n++) boundaries.push({a: names[0], b: names[n], hours: 0});
  }
  return {zones, boundaries, unplaced};
}
