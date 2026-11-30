// Group H occupancy requirements, 2021 and 2024 IBC Section 415. No AI, no network. Blank = unknown, never zero or "no".
import {EDITION, SOURCE, EDITIONS, editionLabel, sourceFor, FIELDS, NOT_EVALUATED} from './data.mjs';
export {EDITION, SOURCE, EDITIONS, FIELDS, NOT_EVALUATED};
const tri = v => v === true || v === 'yes' ? true : v === false || v === 'no' ? false : null;
const num = v => (v === '' || v == null || !Number.isFinite(+v)) ? null : +v;
const any3 = a => a.includes(true) ? true : a.every(x => x === false) ? false : null;
const all3 = a => a.includes(false) ? false : a.every(x => x === true) ? true : null;
const not3 = x => x === null ? null : !x;
const st = t => t === true ? 'APPLIES' : t === false ? 'DOES_NOT_APPLY' : 'UNRESOLVED';
const ex = (text, t) => ({text, state: t === true ? 'MET' : t === false ? 'NOT_MET' : 'UNKNOWN'});
// Table 415.6.5: a detached building is required where the quantity exceeds the figure. 'maq' = the maximum allowable quantity per control area, Table 307.1(1).
export const TABLE_415_6_5 = [
  {k: 'expl_maq', row: 'Explosives, Divisions 1.1 to 1.6 (solids and liquids)', maq: true},
  {k: 'expl14c_tons', row: 'Explosives, Division 1.4C', limit: 1, unit: 'tons'},
  {k: 'ox4_maq', row: 'Oxidizers, Class 4', maq: true},
  {k: 'unstDet_maq', row: 'Unstable (reactive) detonable, Class 3 or 4', maq: true},
  {k: 'ox3_tons', row: 'Oxidizer liquids and solids, Class 3', limit: 1200, unit: 'tons'},
  {k: 'ox2_tons', row: 'Oxidizer liquids and solids, Class 2', limit: 2000, unit: 'tons'},
  {k: 'opDet_maq', row: 'Organic peroxides, detonable', maq: true},
  {k: 'opI_maq', row: 'Organic peroxides, Class I', maq: true},
  {k: 'opII_tons', row: 'Organic peroxides, Class II', limit: 25, unit: 'tons'},
  {k: 'opIII_tons', row: 'Organic peroxides, Class III', limit: 50, unit: 'tons'},
  {k: 'un3_tons', row: 'Unstable (reactive) nondetonable, Class 3, solids and liquids', limit: 1, unit: 'tons'},
  {k: 'un3_cf', row: 'Unstable (reactive) nondetonable, Class 3, gases', limit: 2000, unit: 'cubic feet'},
  {k: 'un2_tons', row: 'Unstable (reactive) nondetonable, Class 2, solids and liquids', limit: 25, unit: 'tons'},
  {k: 'un2_cf', row: 'Unstable (reactive) nondetonable, Class 2, gases', limit: 10000, unit: 'cubic feet'},
  {k: 'wr3_tons', row: 'Water reactives, Class 3', limit: 1, unit: 'tons'},
  {k: 'wr2_tons', row: 'Water reactives, Class 2', limit: 25, unit: 'tons'},
  {k: 'pyroGas_cf', row: 'Pyrophoric gases', limit: 2000, unit: 'cubic feet'},
];
// Table 508.4 rows for Group H: [S, NS] hours; 'NP' = not permitted; 'N' = no separation. Column order is the table's.
const COLS = {occAE: 'A, E', occI134: 'I-1, I-3, I-4', occI2: 'I-2', occR: 'R', occF2S2U: 'F-2, S-2, U', occBFMS1: 'B, F-1, M, S-1'};
export const TABLE_508_4 = {
  'H-1': {occAE: ['NP', 'NP'], occI134: ['NP', 'NP'], occI2: ['NP', 'NP'], occR: ['NP', 'NP'], occF2S2U: ['NP', 'NP'], occBFMS1: ['NP', 'NP']},
  'H-2': {occAE: [3, 4], occI134: [3, 'NP'], occI2: [3, 'NP'], occR: [3, 'NP'], occF2S2U: [3, 4], occBFMS1: [2, 3]},
  'H-3/H-4': {occAE: [2, 3], occI134: [2, 'NP'], occI2: [2, 'NP'], occR: [2, 'NP'], occF2S2U: [2, 3], occBFMS1: [1, 2]},
  'H-5': {occAE: [2, 'NP'], occI134: [2, 'NP'], occI2: [2, 'NP'], occR: [2, 'NP'], occF2S2U: [2, 'NP'], occBFMS1: [1, 'NP']},
};
export function evaluate(input = {}) {
  const i = input, ed = EDITIONS.includes(String(i.edition)) ? String(i.edition) : null;
  const out = {edition: editionLabel(ed), source: sourceFor(ed), errors: [], provisions: [], notEvaluated: NOT_EVALUATED};
  if (i.edition != null && i.edition !== '' && !ed) out.errors.push('edition must be 2021 or 2024.');
  for (const f of FIELDS) if (f.t === 'num' && i[f.k] != null && i[f.k] !== '' && (num(i[f.k]) == null || num(i[f.k]) < 0)) out.errors.push(`${f.k} must be a number of zero or more.`);
  if (out.errors.length) return out;
  const P = out.provisions;
  const add = (id, section, title, t, detail, extra = {}) => {
    const {exemptWhen, finding, ...rest} = extra; let status = st(t);
    if (status === 'APPLIES' && exemptWhen === true) status = 'EXEMPT';
    P.push({id, section, title, status, detail, ...(finding ? {finding} : {}), ...rest});
  };
  const h = {h1: tri(i.h1), h2: tri(i.h2), h3: tri(i.h3), h4: tri(i.h4), h5: tri(i.h5)};
  const anyH = any3(Object.values(h)), h23 = any3([h.h2, h.h3]), h34 = any3([h.h3, h.h4]);
  // Table 415.6.5
  const rows = TABLE_415_6_5.map(r => {
    const v = r.maq ? tri(i[r.k]) : num(i[r.k]) == null ? null : num(i[r.k]) > r.limit;
    return {...r, exceeded: v, entered: r.maq ? null : num(i[r.k])};
  });
  const detached = any3(rows.map(r => r.exceeded));
  const over = rows.filter(r => r.exceeded === true);
  const detachedFinding = over.length ? 'Over the Table 415.6.5 limit: ' + over.map(r => `${r.row}${r.maq ? ' (over the maximum allowable quantity)' : ` (${r.entered} ${r.unit} over ${r.limit})`}`).join('; ') + '.' : undefined;
  // 903.2.5 / 415.4
  add('h-415-4', '415.4, 903.2.5.1', 'Automatic sprinkler system', anyH, 'Group H occupancies are equipped throughout with an automatic sprinkler system in accordance with Section 903.2.5. Outside Group H-5 the system is required only in the areas that have the Group H classification (for example a 600 sq ft H-3 storage room in an 8,000 sq ft factory). Group H-5 is covered by Section 903.2.5.2.');
  // 508.4 separation
  const sprk = tri(i.sprinklered);
  const sepGroups = [['H-1', h.h1], ['H-2', h.h2], ['H-3/H-4', h34], ['H-5', h.h5]];
  const sepList = [], sepAny = [];
  for (const [g, present] of sepGroups) for (const [ck, cn] of Object.entries(COLS)) {
    const occ = tri(i[ck]), req = TABLE_508_4[g][ck];
    const cell = sprk === null ? null : req[sprk ? 0 : 1];
    const both = all3([present, occ]); sepAny.push(both);
    sepList.push({g, cn, both, cell});
  }
  const sepNeed = any3(sepAny);
  const sepEx = sepList.filter(x => x.both !== false).map(x => ex(`Group ${x.g} with Group ${x.cn}: ${x.cell === null ? 'enter whether the building is sprinklered' : x.cell === 'NP' ? 'not permitted in the same building' : x.cell === 'N' ? 'no separation required' : `${x.cell} hour fire barrier and horizontal assembly separation`}`, x.both));
  const np = sepList.filter(x => x.both === true && x.cell === 'NP');
  add('h-508-4', '508.4, Table 508.4', 'Required separation of Group H from other occupancies', sepNeed, 'A Group H occupancy is separated from other occupancies in the building by fire barriers and horizontal assemblies with the fire-resistance rating shown in Table 508.4, which depends on whether the building is sprinklered throughout (903.3.1.1). Some combinations are not permitted. Occupancy separations that define fire area limits for Chapter 9 also comply with Section 707.3.10 (Table 508.4 footnote f).', {exceptions: sepEx, ...(np.length ? {finding: 'Not permitted in the same building: ' + np.map(x => `Group ${x.g} with ${x.cn}`).join('; ') + '.'} : {})});
  add('h-415-3', '415.3', 'Automatic fire detection', anyH, 'Group H occupancies have an automatic fire detection system in accordance with Section 907.2 (Section 907.2.5 covers Group H).');
  // 415.5 emergency alarms
  add('h-415-5-1', '415.5.1', 'Storage: manual emergency alarm', all3([anyH, tri(i.storage)]), 'Provide an approved manual emergency alarm system in buildings, rooms or areas used for storage of hazardous materials. Install initiating devices outside each interior exit or exit access door of the storage building, room or area. Activation sounds a local alarm to alert occupants.');
  add('h-415-5-2', '415.5.2', 'Dispensing, use and handling: transport routes', all3([anyH, tri(i.rank34Transport)]), 'Where materials with an NFPA 704 hazard ranking of 3 or 4 are transported through corridors, interior exit stairways or ramps, or exit passageways, provide an emergency telephone system, a local manual alarm station or an approved alarm-initiating device at not more than 150 ft intervals and at each exit and exit access doorway along the route. The signal is relayed to an approved central, proprietary or remote station service or a constantly attended on-site location and initiates a local audible alarm.');
  const alarmNeeded = any3([all3([anyH, tri(i.storage)]), all3([anyH, tri(i.rank34Transport)])]);
  add('h-415-5-3', '415.5.3', 'Emergency alarm supervision', alarmNeeded, 'Emergency alarm systems required by 415.5.1 or 415.5.2 are electrically supervised and monitored by an approved central, proprietary or remote station service, or initiate an audible and visual signal at a constantly attended on-site location.');
  add('h-415-5-4', '415.5.4', 'Emergency alarm power', alarmNeeded, 'Emergency alarm systems required by 415.5.1 or 415.5.2 have emergency or standby power in accordance with Section 2702.2.');
  // 415.6 location
  const pct = num(i.perimeterExteriorPct), perimEx = any3([tri(i.exLiquidOpen500), tri(i.exLiquidClosed1000), tri(i.exSprayBooth)]);
  add('h-415-6', '415.6', 'Groups H-2 and H-3: exterior wall perimeter', h23, 'In Groups H-2 and H-3, not less than 25 percent of the perimeter wall of the occupancy is an exterior wall. Exceptions (415.6.1 to 415.6.3): small liquid use, dispensing or mixing rooms (500 sq ft or less, open systems) and liquid storage or closed-system rooms (1,000 sq ft or less) in accordance with the IFC and NFPA 30, and spray paint booths that comply with the IFC, need not be on the outer perimeter.', {exemptWhen: perimEx, ...(pct != null && pct < 25 ? {finding: `${pct}% exterior wall is under the 25% minimum.`} : {})});
  // 415.6.4 setbacks
  const sb = num(i.setbackFt), a2 = num(i.h2AreaSqft);
  const fnd = (need, label) => sb != null && sb < need ? {finding: `${sb} ft is under the ${need} ft ${label}.`} : {};
  add('h-415-6-4-1', '415.6.4.1', 'Group H-1: set back 75 ft', h.h1, 'Group H-1 occupancies are set back not less than 75 ft and not less than the IFC requires, measured from the walls enclosing the occupancy to lot lines, including those on a public way. Exceptions exist (for example fireworks manufacturing buildings separated in accordance with the IFC): read the section. These setbacks apply regardless of other provisions of the code.', fnd(75, 'minimum'));
  const h2Over = all3([h.h2, a2 == null ? null : a2 > 1000, not3(detached)]);
  add('h-415-6-4-2', '415.6.4.2', 'Group H-2: set back 30 ft', h2Over, 'Group H-2 occupancies are set back not less than 30 ft where the area of the occupancy is greater than 1,000 sq ft and it is not required to be in a detached building. Unless required by another section, the setback is for the occupancy walls; read the section for the full text.', fnd(30, 'minimum'));
  add('h-415-6-4-3', '415.6.4.3', 'Groups H-2 and H-3: set back 50 ft where detached', all3([h23, detached]), 'Group H-2 and H-3 occupancies are set back not less than 50 ft where a detached building is required by Table 415.6.5.', fnd(50, 'minimum'));
  add('h-415-6-4-4', '415.6.4.4', 'Explosive materials: separation per the IFC', all3([h23, tri(i.explosiveMaterials)]), 'Group H-2 and H-3 occupancies containing materials with explosive characteristics are separated as the IFC requires. Where the IFC specifies no separation, the distances are set by a technical report under Section 414.1.3.');
  // detached building
  add('h-415-6-5', '415.6.5, Table 415.6.5', 'Detached building for H-1, H-2 or H-3 over the Table 415.6.5 quantity', all3([any3([h.h1, h.h2, h.h3]), detached]), 'Storage or use of hazardous materials above the amounts in Table 415.6.5 is in a detached building in accordance with Sections 415.7 and 415.8. The table limits are tons for solids and liquids and cubic feet for gases, or the maximum allowable quantity per control area (Table 307.1(1)) where the table says so.', {...(detachedFinding ? {finding: detachedFinding} : {}), ...(ed === '2024' ? {note: '2024 IBC Table 415.6.5 footnote e: the Division 1.4 row does not apply to consumer fireworks, Division 1.4G.'} : {}), exceptions: rows.map(r => ex(`${r.row}: ${r.maq ? 'over the maximum allowable quantity' : `over ${r.limit} ${r.unit}`}`, r.exceeded))});
  add('h-415-6-5-1', '415.6.5.1', 'Detached building: no wall and opening protection by distance', all3([any3([h.h1, h.h2, h.h3]), detached]), 'Where a detached building is required by Table 415.6.5, wall and opening protection based on fire separation distance is not required.');
  add('h-415-7', '415.7', 'Group H-1: detached building', h.h1, 'Group H-1 occupancies are in detached buildings not used for other purposes. Roofs are of lightweight construction with suitable thermal insulation to prevent sensitive material from reaching its decomposition temperature. H-1 occupancies containing materials that are both physical and health hazards over the Table 307.1(2) maximum allowable quantity per control area also comply with the requirements for Group H-4. (The one-story limit on H-1 is in the height tables, not here.)');
  add('h-415-7-1', '415.7.1', 'H-1 storage floors', all3([h.h1, tri(i.floorMaterials)]), 'Floors in storage areas for organic peroxides, pyrophoric materials and unstable (reactive) materials are liquid-tight, noncombustible construction.');
  add('h-415-8', '415.8', 'Groups H-2 and H-3 over the Table 415.6.5 quantity', all3([h23, detached]), 'Group H-2 and H-3 occupancies with hazardous materials above the Table 415.6.5 quantities are in detached buildings used for manufacturing, processing, dispensing, use or storage of hazardous materials. Group H-1 materials (Section 307.3) are permitted in these detached buildings if the amount per control area does not exceed the maximum allowable quantity in Table 307.1(1).');
  add('h-415-8-2', '415.8.2', 'Incompatible materials', h23, 'Hazardous materials other than those in Table 415.6.5 are allowed in manufacturing, processing, dispensing, use or storage areas when separated from incompatible materials in accordance with the IFC.');
  add('h-415-8-3', '415.8.3', 'Water reactives: resist water penetration', all3([h23, tri(i.waterReactives)]), 'Group H-2 and H-3 occupancies containing water-reactive materials resist water penetration. Piping for conveying liquids does not run over or through areas containing water reactives unless isolated by approved liquid-tight construction. Exception: fire protection piping is permitted over or through these areas without isolation.');
  add('h-415-8-4', '415.8.4', 'H-2 and H-3 storage floors', all3([h23, tri(i.floorMaterials)]), 'Floors in storage areas for organic peroxides, oxidizers, pyrophoric materials, unstable (reactive) materials and water-reactive solids and liquids are liquid-tight, noncombustible construction.');
  add('h-415-8-5', '415.8.5', 'Waterproof room for water reactives', all3([h23, tri(i.waterReactives)]), 'Rooms or areas used for storage of water-reactive solids and liquids resist the penetration of water through waterproof materials. Piping carrying water, other than approved automatic sprinkler systems, is not within the room or area.');
  add('h-415-8-1', '415.8.1', 'Multiple hazards', all3([h23, tri(i.multipleHazards)]), 'Group H-2 or H-3 occupancies containing materials that are both physical and health hazards in quantities exceeding the maximum allowable quantities per control area in Table 307.1(2) also comply with the requirements for Group H-2, H-3 or H-4 as applicable.');
  // 415.9 H-2
  add('h-415-9', '415.9', 'Group H-2 construction', h.h2, 'Group H-2 occupancies are constructed in accordance with Sections 415.9.1 through 415.9.3 and the IFC.');
  const tanks = all3([any3([h.h2, h.h3]), tri(i.tanksInBuilding)]);
  add('h-415-9-1', '415.9.1', 'Flammable and combustible liquids', tanks, 'The storage, handling, processing and transporting of flammable and combustible liquids in Group H-2 and H-3 occupancies is in accordance with Sections 415.9.1.1 through 415.9.1.9, the International Mechanical Code and the IFC.');
  add('h-415-9-1-1', '415.9.1.1', 'Tank area in a building of mixed occupancies', all3([tanks, tri(i.tankMixedOcc)]), 'Where the storage tank area is in a building of two or more occupancies and the quantity of liquid exceeds the maximum allowable quantity for one control area, the use is completely separated from adjacent occupancies per Section 508.4.');
  add('h-415-9-1-1-1', '415.9.1.1.1', 'Height exception for tanks', all3([tanks, tri(i.tankOneStory)]), 'Where storage tanks are in a building not more than one story above grade plane, the height limitation of Section 504 does not apply for Group H.');
  add('h-415-9-1-2', '415.9.1.2', 'Tank protection', tanks, 'Storage tanks are noncombustible and protected from physical damage. Read Sections 415.9.1.2 to 415.9.1.5 for the full requirements.');
  add('h-415-9-1-3', '415.9.1.3', 'Approved tanks', tanks, 'Storage tanks are approved tanks conforming to the requirements of the IFC.');
  add('h-415-9-1-4', '415.9.1.4', 'Leakage containment', tanks, 'Provide a liquid-tight containment area compatible with the stored liquid. Spill control, drainage control and secondary containment are in accordance with the IFC. An exception for rooms with only double-wall tanks (Section 415.9.1.3) exists: read it.');
  add('h-415-9-1-5', '415.9.1.5', 'Leakage alarm', tanks, 'An approved automatic alarm indicates a leak in a storage tank and room. It sounds an audible signal 15 dBA above the ambient sound level at every point of entry to the room, and a sign is posted on every entry door to the tank storage room (or the sign states the required warning). The alarm is supervised under Chapter 9 to transmit a trouble signal.');
  add('h-415-9-1-6', '415.9.1.6', 'Tank vent', all3([tanks, tri(i.tankClassI_II_IIIA)]), 'Storage tank vents for Class I, II or IIIA liquids terminate to the outdoor air in accordance with the IFC.');
  add('h-415-9-1-7', '415.9.1.7', 'Tank room ventilation', all3([tanks, tri(i.tankClassI_II_IIIA)]), 'Storage tank areas storing Class I, II or IIIA liquids have mechanical ventilation in accordance with the International Mechanical Code and the IFC.');
  add('h-415-9-1-8', '415.9.1.8', 'Explosion venting', all3([tanks, tri(i.tankClassI)]), 'Where Class I liquids are stored, explosion venting is provided in accordance with the IFC.');
  add('h-415-9-1-9', '415.9.1.9', 'Tank openings other than vents', tanks, 'Tank openings other than vents, from tanks inside buildings, are designed so liquids or vapor concentrations are not released inside the building.');
  add('h-415-9-2', '415.9.2', 'Liquefied petroleum gas facilities', all3([anyH, tri(i.lpg)]), 'Construction and installation of liquefied petroleum gas facilities is in accordance with this code, the IFC, the International Fuel Gas Code, the International Mechanical Code and NFPA 58.');
  add('h-415-9-3', '415.9.3', 'Dry cleaning plants', all3([anyH, tri(i.dryCleaning)]), 'Construction and installation of dry cleaning plants is in accordance with this code, the International Mechanical Code, the International Plumbing Code and NFPA 32. Solvents and systems are classified in accordance with the IFC.');
  // 415.10 H-3 and H-4
  add('h-415-10', '415.10', 'Groups H-3 and H-4 construction', h34, 'Groups H-3 and H-4 are constructed in accordance with the applicable provisions of this code and the IFC.');
  add('h-415-10-1', '415.10.1', 'H-3 flammable and combustible liquids', all3([h.h3, tri(i.tanksInBuilding)]), 'Storage, handling, processing and transporting of flammable and combustible liquids in Group H-3 follows Section 415.9.1.');
  add('h-415-10-2', '415.10.2', 'Gas rooms', all3([h34, tri(i.gasRooms)]), 'Gas rooms are separated from other areas by not less than 1-hour fire barriers (Section 707) or horizontal assemblies (Section 711), or both.');
  add('h-415-10-3', '415.10.3', 'Storage floors: corrosive, highly toxic and toxic', all3([h34, tri(i.corrosiveToxicStorage)]), 'Floors in storage areas for corrosive liquids and highly toxic or toxic materials are liquid-tight, noncombustible construction.');
  add('h-415-10-4', '415.10.4', 'Highly toxic solids and liquids', all3([h34, tri(i.highlyToxicOpen)]), 'Highly toxic solids and liquids not in approved hazardous materials storage cabinets are isolated from other hazardous materials storage by not less than 1-hour fire barriers (Section 707) or horizontal assemblies (Section 711), or both.');
  add('h-415-11', '415.11', 'Group H-5', h.h5, 'In addition to the rest of the code, Group H-5 complies with Sections 415.11.1 through 415.11.12 and the IFC. Those sections are not loaded in this tool: read them.');
  const s = {applies: 0, doesNotApply: 0, unresolved: 0, exempt: 0};
  for (const p of P) s[p.status === 'APPLIES' ? 'applies' : p.status === 'DOES_NOT_APPLY' ? 'doesNotApply' : p.status === 'EXEMPT' ? 'exempt' : 'unresolved']++;
  out.summary = s; out.detachedBuildingRequired = detached;
  out.caveat = (ed ? '' : 'Choose the code edition (2021 or 2024). ') + `${editionLabel(ed)} Section 415 only. This is not the IFC. Unknown inputs are never treated as no. Text is a short paraphrase; read the section.`;
  return out;
}
export const EXAMPLE_INPUT = {edition: '2024', h1: false, h2: true, h3: false, h4: false, h5: false, sprinklered: true, occAE: false, occI134: false, occI2: false, occR: false, occF2S2U: false, occBFMS1: true, storage: true, rank34Transport: false, perimeterExteriorPct: 40, exLiquidOpen500: false, exLiquidClosed1000: false, exSprayBooth: false, setbackFt: 45, h2AreaSqft: 1500, explosiveMaterials: false, expl_maq: false, expl14c_tons: 0, ox4_maq: false, unstDet_maq: false, ox3_tons: 0, ox2_tons: 0, opDet_maq: false, opI_maq: false, opII_tons: 0, opIII_tons: 0, un3_tons: 0, un3_cf: 0, un2_tons: 0, un2_cf: 0, wr3_tons: 0, wr2_tons: 0, pyroGas_cf: 0, multipleHazards: false, waterReactives: false, floorMaterials: false, tanksInBuilding: false, lpg: false, dryCleaning: false, gasRooms: false, corrosiveToxicStorage: false, highlyToxicOpen: false};

// Carry an H-Class Assigner result (schema fireToolshed.hClassAssignment.v1) into this tool so nothing is retyped.
// Fills only what the assessment settles; everything else stays blank (unknown) for the user to answer.
export function fromAssignment(r) {
  const fields = {}, filled = [];
  const set = (k, v, why) => { fields[k] = v; filled.push({k, why}); };
  if (!r || r.schema !== 'fireToolshed.hClassAssignment.v1' || !Array.isArray(r.areas) || !r.summary) return {error: 'This is not an H-Class Assigner result file.', fields, filled};
  const p = r.project || {}, complete = r.summary.unresolved === 0 && r.areas.length > 0;
  if (EDITIONS.includes(String(p.edition))) set('edition', String(p.edition), 'edition in the assessment');
  if (typeof p.sprinklered === 'boolean') set('sprinklered', p.sprinklered, 'sprinkler setting in the assessment (the MAQ increase condition)');
  const got = new Set((r.summary.groupsTriggered || []).map(g => String(g).toUpperCase()));
  for (const n of [1, 2, 3, 4, 5]) {
    if (got.has('H-' + n)) set('h' + n, true, `Group H-${n} triggered`);
    else if (complete) set('h' + n, false, `Group H-${n} not triggered, and every control area is fully answered`);
  }
  const trig = r.areas.filter(a => a.status === 'GROUP H TRIGGERED');
  const stor = trig.some(a => (a.groups || []).some(g => g.modes && g.modes.storage && Number(g.modes.storage.qty) > 0));
  if (stor) set('storage', true, 'a triggered control area has a storage quantity');
  const rowState = prefix => {
    const gs = r.areas.flatMap(a => (a.groups || []).filter(g => String(g.key).startsWith(prefix)));
    if (gs.some(g => g.status === 'FAIL')) return true;
    return complete && !gs.length ? false : null;
  };
  const ex = r.areas.flatMap(a => (a.groups || []).filter(g => /^exp-1\.[1-6]$/.test(g.key)));
  const exT = ex.some(g => g.status === 'FAIL') ? true : complete && !ex.length ? false : null;
  if (exT !== null) set('expl_maq', exT, exT ? 'an explosives row is over its maximum allowable quantity' : 'no explosives in the inventory');
  const oxT = rowState('ox-4');
  if (oxT !== null) set('ox4_maq', oxT, oxT ? 'a Class 4 oxidizer row is over its maximum allowable quantity' : 'no Class 4 oxidizers in the inventory');
  return {fields, filled};
}
