// Occupancy separations (IBC 508, Table 508.4), 2021 or 2024. No AI, no network. Blank = unknown, never zero or "no".
import {EDITIONS, editionLabel, sourceFor, FIELDS, GROUPS, TG, ORDER, TABLE_508_4, cellNotes, NOT_EVALUATED} from './data.mjs';
export {EDITIONS, FIELDS, GROUPS, TABLE_508_4, NOT_EVALUATED};
const tri = v => v === true || v === 'yes' ? true : v === false || v === 'no' ? false : null;
const num = v => (v === '' || v == null || !Number.isFinite(+v)) ? null : +v;
const st = t => t === true ? 'APPLIES' : t === false ? 'DOES_NOT_APPLY' : 'UNRESOLVED';
export const EXAMPLE_INPUT = {edition: '2024', sprinklered: false, groupsComplete: true, 'g_B': true, 'g_A': true, 'g_S-1': true, mainGroup: 'B', accessoryAreaSqft: 900, storyAreaSqft: 12000};
const tgOf = g => GROUPS.find(x => x[0] === g)[1];
const hrs = h => h === 'N' ? 'no separation required' : h === 'NP' ? 'not permitted in the same building' : `${h} hour${h > 1 ? 's' : ''}`;
const ok = (v) => v === 'N' ? 0 : v === 'NP' ? Infinity : v;
export function evaluate(input = {}) {
  const i = input, ed = EDITIONS.includes(String(i.edition)) ? String(i.edition) : null;
  const out = {edition: editionLabel(ed), source: sourceFor(ed), errors: [], provisions: [], pairs: [], notEvaluated: NOT_EVALUATED, summary: {applies: 0, unresolved: 0, exempt: 0, options: 0, doesNotApply: 0}};
  if (i.edition != null && i.edition !== '' && !ed) out.errors.push('edition must be 2021 or 2024.');
  for (const f of FIELDS) if (f.t === 'num' && i[f.k] != null && i[f.k] !== '' && (num(i[f.k]) == null || num(i[f.k]) < 0)) out.errors.push(`${f.k} must be a number of zero or more.`);
  if (i.mainGroup && !GROUPS.some(g => g[0] === i.mainGroup)) out.errors.push('mainGroup is not a listed group.');
  if (out.errors.length) return out;
  if (!ed) { out.message = 'Choose the IBC edition (2021 or 2024). Nothing is evaluated until you do.'; return out; }
  const P = out.provisions, spr = tri(i.sprinklered);
  const add = (id, section, title, t, detail, extra = {}) => P.push({id, section, title, status: extra.status || st(t), detail, ...(extra.finding ? {finding: extra.finding} : {}), ...(extra.exceptions ? {exceptions: extra.exceptions} : {})});
  const complete = tri(i.groupsComplete) === true;
  const present = GROUPS.map(([g]) => g).filter(g => tri(i['g_' + g]) === true), unknown = complete ? [] : GROUPS.map(([g]) => g).filter(g => tri(i['g_' + g]) !== true);
  const mixed = present.length >= 2, mixedT = mixed ? true : complete ? false : null;
  add('sep-508-1', '508.1', 'More than one occupancy group', mixedT,
    'Each portion of a building is classified individually (Section 302.1). Where the building has more than one occupancy group it complies with Section 508.2 (accessory), 508.3 (nonseparated), 508.4 (separated), 508.5 (live/work), or a combination. Incidental uses (Section 509) are part of their occupancy and do not make a mixed occupancy.',
    {finding: !complete ? 'The list of groups is not confirmed complete. Any group you left out is not evaluated; answer the completeness question to settle this.' : undefined});
  // 508.4 pairs (computed first, shown last: it is an option, not the default)
  const sel = spr === null ? null : spr ? 0 : 1;
  const names = [];
  for (let a = 0; a < present.length; a++) for (let b = a + 1; b < present.length; b++) {
    const ga = present[a], gb = present[b], ra = tgOf(ga), rb = tgOf(gb);
    let cell = sel === null ? null : TABLE_508_4[ra][rb][sel];
    let note = cellNotes(ra, rb);
    // Note d: same classification needs no separation; H-3 with H-4 are different classifications, so the table value stands.
    out.pairs.push({a: ga, b: gb, sprinkleredCell: TABLE_508_4[ra][rb][0], notSprinkleredCell: TABLE_508_4[ra][rb][1], required: cell, text: cell === null ? 'Enter whether the building is sprinklered throughout.' : hrs(cell), notes: note});
  }
  // Default answer: is any rated occupancy separation actually forced? Only H-2 to H-5 (508.2.4, 508.3.3), H-1 (detached), and dwelling or sleeping units (Section 420).
  const forced = out.pairs.filter(p => ['H-2', 'H-3', 'H-4', 'H-5'].includes(p.a) || ['H-2', 'H-3', 'H-4', 'H-5'].includes(p.b));
  const dwelling = present.some(g => ['I-1', 'R'].includes(g)) && mixed;
  const forcedT = !mixed ? mixedT : (present.includes('H-1') || forced.length || dwelling) ? true : false;
  add('sep-required', '508.2.4, 508.3.3', 'Is a rated occupancy separation required?', forcedT,
    forcedT === false ? 'No. Under the accessory (508.2) and nonseparated (508.3) options no separation is required between occupancies, and these are the usual path for mixed-use buildings (for example Group B with A, M or S-1). You do not need to separate every occupancy. The cost of not separating is that the building follows the most restrictive Chapter 9 requirements, height, area and construction type of the occupancies present (508.3.1, 508.3.2). Other sections can still require a rated wall for their own reasons (corridors, shafts, exits, fire areas under Table 707.3.10).'
    : 'A rated separation is forced only for Group H-2, H-3, H-4 and H-5 (508.2.4 and 508.3.3), Group H-1 (a detached building, Table 415.6.5 and Section 415), and dwelling and sleeping units in Groups I-1, R-1, R-2, R-3 (Section 420, not evaluated here). Everything else is the designer\'s choice.',
    {finding: present.includes('H-1') ? 'Group H-1 cannot share a building with other occupancies.' : forced.length ? `Required: ${forced.map(p => `${p.a} / ${p.b}: ${p.text}`).join('; ')}.` : dwelling ? 'Dwelling and sleeping units in Group I-1 or R are separated from other occupancies and from each other under Section 420 (rated walls and floors). Section 420 is not evaluated here; read it.' : undefined});
  // H-1 with itself is not a pair; H-1 present with anything is NP via table.
  const np = out.pairs.filter(p => p.required === 'NP');
  const need = out.pairs.filter(p => p.required !== 'N' && p.required !== null && p.required !== 'NP');
  const ex = out.pairs.map(p => ({text: `Group ${p.a} with Group ${p.b}: ${p.text}${p.required !== null && p.required !== 'N' && p.required !== 'NP' ? ' (fire barrier and horizontal assembly)' : ''}`, state: p.required === null ? 'UNKNOWN' : p.required === 'NP' ? 'NOT_MET' : 'MET'}));
  add('sep-508-4', '508.4, Table 508.4', 'Optional: separated occupancies (only if you choose to separate)', mixed ? (sel === null ? null : true) : mixedT,
    `Use this only if you choose the separated option (for example to gain area or height under 508.4.2 and 508.4.3). It is not required, and most mixed-use buildings do not use it. If you separate, each pair of occupancy groups is separated by fire barriers (Section 707), horizontal assemblies (Section 711) or both, with the rating in Table 508.4 for a building ${spr === true ? 'sprinklered throughout (S column)' : spr === false ? 'not sprinklered throughout (NS column)' : 'sprinklered or not'}. "None" means no separation is required; "not permitted" means the two occupancies cannot be in the same building under that sprinkler condition. Separations are complete, horizontally and vertically (508.4.4.1).`,
    {exceptions: ex, finding: np.length ? `If you choose the separated option, not permitted in the same building: ${np.map(p => `Group ${p.a} with Group ${p.b}`).join('; ')}. The nonseparated option does not use this table.` : need.length ? `If you choose the separated option, rated separations would be: ${need.map(p => `${p.a} / ${p.b}: ${p.text}`).join('; ')}.` : undefined});
  // Table notes that apply to present groups
  const noteSet = [...new Set(out.pairs.flatMap(p => p.notes))];
  if (mixed) add('sep-508-4-notes', 'Table 508.4 notes', 'Table notes that apply to these pairs', true, noteSet.join(' '));
  // 508.3 nonseparated, 508.2 accessory
  const hSep = out.pairs.filter(p => ['H-2', 'H-3', 'H-4', 'H-5'].includes(p.a) || ['H-2', 'H-3', 'H-4', 'H-5'].includes(p.b));
  const h1 = present.includes('H-1');
  add('sep-508-3', '508.3, 508.3.3', 'Nonseparated occupancies', mixedT, 'No separation is required between nonseparated occupancies, but the building complies throughout with the most restrictive height, area, type of construction and Chapter 9 requirements of the occupancies (508.3.1, 508.3.2). Exceptions: Group H-2, H-3, H-4 and H-5 are separated from all other occupancies as Table 508.4 says, and dwelling and sleeping units in Groups I-1, R-1, R-2 and R-3 are separated under Section 420.',
    {finding: h1 ? 'Group H-1 is not allowed with other occupancies (Table 508.4 and Section 415).' : hSep.length ? `Still separated under 508.4: ${hSep.map(p => `${p.a} / ${p.b}: ${p.text}`).join('; ')}.` : undefined});
  // 508.2 accessory
  const acc = num(i.accessoryAreaSqft), story = num(i.storyAreaSqft), tab = num(i.accessoryTabularSqft), pct = acc != null && story ? acc / story * 100 : null;
  const main = i.mainGroup || null, others = present.filter(g => g !== main);
  const hIn = others.filter(g => ['H-1', 'H-2', 'H-3', 'H-4', 'H-5'].includes(g));
  const exA = [{text: pct == null ? 'Enter the accessory area and the story area to test the 10 percent limit.' : `Aggregate accessory area is ${pct.toFixed(1)} percent of the story (limit 10 percent)`, state: pct == null ? 'UNKNOWN' : pct <= 10 ? 'MET' : 'NOT_MET'},
    {text: tab == null ? 'Enter the Table 506.2 tabular nonsprinklered area to test each accessory occupancy against it (no frontage increase, 508.2.3).' : `Accessory area ${acc == null ? '(unknown)' : acc + ' sq ft'} against tabular area ${tab} sq ft`, state: tab == null || acc == null ? 'UNKNOWN' : acc <= tab ? 'MET' : 'NOT_MET'}];
  add('sep-508-2', '508.2', 'Accessory occupancies', mixed && main ? true : mixed ? null : mixedT,
    'Accessory occupancies are ancillary to the main occupancy. They are classified individually, but height and area follow the main occupancy. Aggregate accessory occupancies do not exceed 10 percent of the floor area of the story and do not exceed the Table 506.2 tabular values for nonsprinklered buildings. No separation is required, except that Group H-2, H-3, H-4 and H-5 are separated under 508.4 and dwelling and sleeping units under Section 420. Group H-1 cannot be accessory.',
    {exceptions: mixed && main ? exA : undefined, finding: mixed && !main ? 'Choose the main occupancy to test the accessory option.' : pct != null && pct > 10 ? `Not an accessory condition: ${acc} sq ft is ${pct.toFixed(1)} percent of ${story} sq ft. Treat as nonseparated or separated.` : hIn.length ? `Group ${hIn.join(', ')} still needs a Table 508.4 separation under 508.2.4.` : undefined});
  for (const p of P) if (['sep-508-2', 'sep-508-3', 'sep-508-4', 'sep-508-4-notes'].includes(p.id) && p.status === 'APPLIES') p.status = 'OPTION';
  const sp2 = P.find(p => p.id === 'sep-508-2'); if (sp2 && sp2.exceptions && sp2.exceptions.some(e => e.state === 'NOT_MET')) sp2.status = 'DOES_NOT_APPLY';
  const ordr = ['sep-required', 'sep-508-1', 'sep-508-3', 'sep-508-2', 'sep-508-4', 'sep-508-4-notes']; P.sort((a, b) => ordr.indexOf(a.id) - ordr.indexOf(b.id));
  for (const p of P) out.summary[{APPLIES: 'applies', UNRESOLVED: 'unresolved', EXEMPT: 'exempt', OPTION: 'options', DOES_NOT_APPLY: 'doesNotApply'}[p.status]]++;
  out.caveat = 'Text is a short paraphrase of the IBC, not the code. Read each section. The code official decides compliance.';
  return out;
}
// Normalize an occupancy classification as typed in a Revit schedule ("A-3", "R-2", "S-1", "B") to a group in this tool, or null.
export function groupOf(text) {
  const t = String(text || '').toUpperCase().replace(/\s+/g, '').replace(/^GROUP/, '');
  const m = t.match(/^(A|E|R|B|M|U)(-?\d)?$/); if (m) return m[1];
  const m2 = t.match(/^(F|S)-?([12])$/) || t.match(/^(F|S)([12])$/); if (m2) return `${m2[1]}-${m2[2]}`;
  const m3 = t.match(/^(I|H)-?([1-5])$/); if (m3) return `${m3[1]}-${m3[2]}`;
  return null;
}
// From a room schedule (see incidental-uses parseRoomSchedule): which groups are present, and the area of each. Rooms with an unreadable group are listed, never dropped.
export function groupsFromRooms(rooms) {
  const area = {}, unmatched = [];
  for (const r of rooms) { const g = groupOf(r.occupancy); if (!g || !GROUPS.some(x => x[0] === g)) { unmatched.push(r.name || ''); continue; } area[g] = (area[g] || 0) + (Number(r.roomAreaSqft) || 0); }
  return {area, unmatched};
}
