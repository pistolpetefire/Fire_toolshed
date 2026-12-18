// Drafts HMIS room note text from the inventory and the code rules. No AI, no network. A reviewer completes and validates every room.
// Uses the MAQ engine (through the H-Class Assigner) and the Group H requirements rules (IBC Section 415). Nothing is guessed: what the
// data cannot settle is written as UNRESOLVED and keeps the template placeholder, so the room cannot be validated until a person answers it.
import {rowsFromAssessor, inputFromRows, assess} from '../h-class-assigner/core.mjs';
import {evaluate as evalH, fromAssignment} from '../h-occupancy-requirements/core.mjs';
import {evaluate as evalIfc} from '../ifc-hazmat-storage/core.mjs';
import {TOPICS, CONTAINMENT_KEYS} from './hmis.mjs?v=20261217b';
import {assessArea} from './containment.mjs?v=20261217b';
const PLACE = '[Complete or explain why not applicable.]';
/** The room's containment entries as numbers. A blank field stays null, so the containment module calls it unresolved. */
export function containmentInput(room = {}) {
  const n = k => { const v = String(room[k] ?? '').trim().replace(/,/g, ''); return v === '' || !Number.isFinite(Number(v)) ? null : Number(v); };
  const outdoor = /^out/i.test(String(room.exposure ?? '').trim());
  return {
    outdoor, openToWeather: !/^(y|yes|true)/i.test(String(room.weatherProtection ?? '').trim()),
    largestVesselGal: n('largestVesselGal'), aggregateGal: n('aggregateGal'),
    largestVesselLb: n('largestVesselLb'), aggregateLb: n('aggregateLb'),
    roomAreaSqft: n('floorArea'), designAreaSqft: n('designArea'), densityGpmSqft: n('sprinklerDensity'),
    safetyFactor: n('designAllowance') === null ? 0 : n('designAllowance') / 100,
    containmentAreaSqft: n('containmentArea') === null ? n('floorArea') : n('containmentArea'), rainfallInches: n('rainfall'),
  };
}
const q = (v, u) => v == null ? 'UNKNOWN' : `${v} ${u || ''}`.trim();
export function editionOf(project) { const m = String(project.edition || '').match(/\b(2021|2024)\b/); return m ? m[1] : null; }
export function sprinklerOf(project) { const s = String(project.sprinkler || '').trim(); return /^(yes|y|sprinklered|fully|throughout)/i.test(s) ? true : /^(no|none|unsprinklered)/i.test(s) ? false : null; }
export function isUntouched(notes) { return !String(notes || '').trim() || String(notes) === TOPICS.map(t => t + '\n' + PLACE).join('\n\n'); }
export function draftRoomNotes(engine, m, room) {
  const mats = m.materials.filter(r => r.roomId === room.id), ed = editionOf(m.project), spr = sprinklerOf(m.project);
  const unres = [], T = TOPICS.map(() => []);
  if (!mats.length) return {notes: TOPICS.map(t => t + '\n' + PLACE).join('\n\n'), unresolved: ['No inventory assigned to this room.'], groupH: [], provisions: []};
  const area = (room.controlArea || room.number || room.id).trim();
  let res = null, hres = null;
  if (!ed) unres.push('Governing edition is not 2021 or 2024 in the project: the MAQ evaluation and Section 415 rules were not run.');
  else {
    const rows = rowsFromAssessor(engine, {materials: mats.map(r => ({...r, location: area}))}, {edition: ed});
    const assumptions = [];
    if (spr === null) assumptions.push('Sprinkler status not stated; assumed not sprinklered (lower, more conservative limits).');
    const input = inputFromRows(engine, rows.rows, {project: {name: m.project.name, edition: ed, sprinklered: spr === true}});
    input.assumptions.push(...assumptions);
    if (input.areas.length) { res = assess(engine, input); hres = evalH({...fromAssignment(res).fields}); }
    for (const a of input.assumptions) unres.push(a);
  }
  const A = res && res.areas[0];
  // 1 Scope and operations
  T[0].push(`Room ${room.number} ${room.name}; control area / grouping: ${area}.`);
  for (const r of mats) T[0].push(`${r.name || r.id}: process or use ${r.process || 'UNRESOLVED'}; location ${r.location || 'UNRESOLVED'}.`);
  // 2 Inventory and hazards
  for (const r of mats) T[1].push(`${r.id} ${r.name || ''}: ${r.hazards.map(h => h.type + (h.classification ? ' ' + h.classification : '')).join('; ') || 'UNRESOLVED'}. Storage ${q(r.storage, r.unit)}, closed-system use ${q(r.closedUse, r.unit)}, open-system use ${q(r.openUse, r.unit)}. SDS ${r.sdsIds.join(', ') || 'UNRESOLVED'}.`);
  // 3 MAQ evaluation
  if (A) {
    T[2].push(`${ed} IBC and MAQ tables: ${A.decision.text}`);
    for (const d of A.drivers.slice(0, 6)) T[2].push(`${d.material}, ${d.mode}: ${d.qty} ${d.unit} against ${d.limit} ${d.unit} (${d.result}).`);
    for (const g of A.groups.filter(g => g.hGroup)) T[2].push(`${g.label}: ${g.hGroup.group}. ${g.hGroup.basis}`);
    if (A.unresolved.length) { T[2].push('UNRESOLVED: ' + A.unresolved.join('; ')); unres.push(...A.unresolved); }
  } else T[2].push('UNRESOLVED: MAQ evaluation not run (see unresolved list).');
  // provisions
  const P = id => hres && hres.provisions.find(p => p.id === id), ap = id => P(id) && P(id).status === 'APPLIES';
  const cite = ids => ids.filter(ap).map(id => `IBC ${P(id).section}: ${P(id).detail}`);
  const groups = res ? res.summary.groupsTriggered : [];
  // IFC Section 5004 (storage over the MAQ). Only the edition loaded in the IFC tool is applied; vessel sizes and indoor/outdoor are not in the inventory, so these stay open.
  const ifc = ed ? evalIfc({edition: ed, exceedsMAQ: groups.length ? true : null}) : null;
  const IP = id => ifc && ifc.provisions.find(p => p.id === id);
  const citeIfc = ids => ifc && ifc.editionStatus === 'LOADED' ? ids.map(IP).filter(p => p && p.status !== 'DOES_NOT_APPLY').map(p => `IFC ${p.section} (${p.status === 'APPLIES' ? 'applies' : 'applies if its conditions are met'}): ${p.detail}`) : ifc && ifc.editionStatus === 'NOT_LOADED' ? [`UNRESOLVED: the ${ed} IFC is not loaded in the Toolshed, so IFC Section 5004 was not applied.`] : [];
  // 4 Containers and liquid transfer
  T[3].push(...cite(['h-415-5-2']));
  T[3].push('UNRESOLVED: confirm whether NFPA 704 rank 3 or 4 materials are transported through corridors, stairs or exit passageways, and whether tanks are inside the building (Section 415.5.2 and 415.9.1).');
  // 5 Incompatibles
  T[4].push(...cite(['h-415-8-2', 'h-415-8-3', 'h-415-8-5']));
  T[4].push(...citeIfc(['ifc-5004-4']));
  T[4].push('UNRESOLVED: IFC incompatible-material separation is not evaluated by this tool; record the IFC section and the separation provided.');
  // 6 Spill control
  T[5].push(...cite(['h-415-9-1-4']));
  T[5].push(...citeIfc(['ifc-5004-2-1', 'ifc-5004-2-2']));
  // IFC 5004.2: the spill control check and the containment volume, from the room's own entries. Which classes need
  // containment at all is Table 5004.2.2, which this tool does not read, so that stays a reviewer item.
  // The sizing carries IFC section numbers, so it is written only for an edition the IFC tool has loaded. For any other
  // edition the "not loaded" line above already says why nothing is cited.
  if (ifc && ifc.editionStatus === 'LOADED') {
    const con = assessArea(containmentInput(room));
    T[5].push(con.spill.basis);
    if (con.threshold.basis) T[5].push(con.threshold.basis);
    if (con.volume.complete) T[5].push(`Containment volume required: ${con.volume.totalGal} gallons (${con.volume.parts.map(p => p.label.toLowerCase() + ' ' + p.gallons + ' gal').join(' plus ')}). ${con.volume.basis}`);
    for (const u of con.unresolved) { T[5].push('UNRESOLVED: ' + u); unres.push(u); }
    T[5].push('UNRESOLVED: Table 5004.2.2 decides which of these materials need secondary containment indoors and outdoors; record the row for each class, and the drainage and monitoring design (IFC 5004.2.2.5 and 5004.2.2.6).');
  } else T[5].push('UNRESOLVED: spill control, drainage and secondary containment under the IFC are not evaluated; record them.');
  // 7 Ventilation
  T[6].push(...cite(['h-415-9-1-7']));
  T[6].push(...citeIfc(['ifc-5004-3']));
  T[6].push('UNRESOLVED: ventilation requirements come from the IFC and the International Mechanical Code and are not evaluated; record them.');
  // 8 Signage
  T[7].push(...cite(['h-415-9-1-5']));
  T[7].push('UNRESOLVED: hazard identification signage comes from the IFC and NFPA 704 and is not evaluated; record it.');
  // 9 Fire protection and alarms
  T[8].push(...cite(['h-415-3', 'h-415-4', 'h-415-5-1', 'h-415-5-3', 'h-415-5-4']));
  T[8].push(...citeIfc(['ifc-5004-5', 'ifc-5004-9', 'ifc-5004-10']));
  T[8].push(groups.length ? `Group H triggered: ${groups.join(', ')}. Confirm storage of hazardous materials (415.5.1) and the fire alarm and detection design against these sections.` : 'No Group H triggered by the entered quantities; if the room is not Group H, state that Sections 415.3 to 415.5 do not apply.');
  // 10 Egress and other
  T[9].push(...cite(['h-415-6', 'h-415-6-5', 'h-415-6-5-1']));
  T[9].push('UNRESOLVED: egress (IBC Chapter 10), exterior wall percentage, setbacks and separation from adjacent occupancies (Table 508.4) need project facts; record them. Height and area limits are in IBC Chapter 5.');
  const body = T.map((lines, i) => {
    const has = lines.some(l => /^UNRESOLVED/.test(l));
    return TOPICS[i] + '\n' + lines.join('\n') + (has || !lines.length ? '\n' + PLACE : '');
  }).join('\n\n');
  const header = `DRAFT from code rules (${ed ? ed + ' IBC' : 'edition unresolved'}); a reviewer completes every UNRESOLVED item and validates the room.\n\n`;
  return {notes: header + body, unresolved: [...new Set(unres)], groupH: groups, provisions: hres ? hres.provisions.filter(p => p.status === 'APPLIES').map(p => p.section) : []};
}
