// IEBC 2021 classification-of-work and change-of-occupancy screener. No AI, no network. Blank = unknown, never zero or "no".
import {EDITION, GROUPS, GROUP_LABEL, TABLES, FIELDS, NOT_EVALUATED} from './data.mjs';
export {EDITION, GROUPS, GROUP_LABEL, TABLES, FIELDS, NOT_EVALUATED};
const tri = v => v === true || v === 'yes' ? true : v === false || v === 'no' ? false : null;
const num = v => (v === '' || v == null || !Number.isFinite(+v)) ? null : +v;
const any3 = a => a.includes(true) ? true : a.every(x => x === false) ? false : null;
const all3 = a => a.includes(false) ? false : a.every(x => x === true) ? true : null;
const not3 = x => x === null ? null : !x;
const st = t => t === true ? 'TRIGGERED' : t === false ? 'NOT_TRIGGERED' : 'UNRESOLVED';
const fam = g => g ? String(g).replace(/-C[12]$/, '') : null;
const grp = v => { if (!v) return null; if (v === 'R-4') return 'R-4'; return GROUPS.includes(v) ? v : null; };

export function category(table, group) {
  const g = grp(group); if (!g) return null;
  if (g === 'R-4') { const a = TABLES[table].cat['R-4-C1'], b = TABLES[table].cat['R-4-C2']; return a === b ? a : null; }
  return TABLES[table].cat[g] ?? null;
}
// HIGHER = new use is a higher hazard (lower category number); null = cannot tell.
export function compare(table, oldG, newG) {
  const o = category(table, oldG), n = category(table, newG);
  if (o == null || n == null) return null;
  return n < o ? 'HIGHER' : n === o ? 'EQUAL' : 'LOWER';
}

export function classify(i) {
  const alt = tri(i.alteration), w = num(i.workAreaSf), b = num(i.buildingAreaSf);
  const out = {alteration: alt, ratio: null, level: null, possible: [], check: null};
  if (alt !== true) return out;
  const ratio = (w != null && b != null && b > 0) ? w / b : null; out.ratio = ratio;
  const two = tri(i.levelTwoWork), nf = tri(i.levelTwoOnlyNonfixed);
  const l2 = two === false ? false : two === true ? (nf === true ? false : nf === false ? true : null) : null;
  const big = ratio == null ? null : ratio > 0.5;
  let p;
  if (l2 === false) { p = [1]; if (big) out.check = 'Only Level 1 work, but the work area exceeds 50% of the building area. Section 604.1 reads on area; confirm with the AHJ whether Level 3 applies.'; }
  else if (l2 === true) p = big == null ? [2, 3] : big ? [3] : [2];
  else p = big == null ? [1, 2, 3] : big ? [1, 3] : [1, 2];
  out.possible = p; out.level = p.length === 1 ? p[0] : null;
  return out;
}

export function changeOfOccupancy(i) {
  const og = grp(i.oldGroup), ng = grp(i.newGroup);
  // 1011.1: a change of classification includes one within a group (for example a different Condition).
  const cc = og && ng ? ((og === 'R-4' || ng === 'R-4') && fam(og) === fam(ng) ? null : og !== ng) : tri(i.classChange);
  const any = any3([cc, tri(i.purposeChange), tri(i.useChange)]);
  const gr = tri(i.codeRequiresGreater);
  return {classChange: cc, anyChange: any, greater: gr, applies: all3([gr, any])};
}

export function evaluate(input = {}) {
  const i = input, errors = [];
  if (i.edition && String(i.edition) !== EDITION) return {edition: i.edition, errors: [`Only the ${EDITION} IEBC is loaded.`], chapters: [], provisions: [], notEvaluated: NOT_EVALUATED};
  const w = num(i.workAreaSf), b = num(i.buildingAreaSf);
  if (w != null && w < 0) errors.push('Work area cannot be negative.');
  if (b != null && b <= 0) errors.push('Building area must be greater than zero.');
  if (w != null && b != null && b > 0 && w > b) errors.push('Work area is larger than the building area; check the numbers.');
  for (const g of ['oldGroup', 'newGroup']) if (i[g] && i[g] !== 'R-4' && !GROUPS.includes(i[g])) errors.push(`Unknown group "${i[g]}".`);
  if (errors.length) return {edition: EDITION, errors, chapters: [], provisions: [], notEvaluated: NOT_EVALUATED};

  const cl = classify(i), coo = changeOfOccupancy(i);
  const alt = cl.alteration, add = tri(i.addition), rep = tri(i.repair), his = tri(i.historic);
  const P = cl.possible;
  const chapters = [];
  const ch = (chapter, section, title, t, detail) => chapters.push({chapter, section, title, status: st(t), detail});
  ch('7', '602 to 604', 'Alterations, Level 1 and up', alt, 'Every alteration level complies with Chapter 7.');
  ch('8', '603, 604', 'Alterations, Level 2 and up', alt === false ? false : alt === null ? null : P.every(l => l >= 2) ? true : P.every(l => l === 1) ? false : null, 'Level 2 and Level 3 comply with Chapter 8.');
  ch('9', '604', 'Alterations, Level 3', alt === false ? false : alt === null ? null : P.every(l => l === 3) ? true : !P.includes(3) ? false : null, 'Level 3 complies with Chapters 7, 8 and 9.');
  ch('10', '605', 'Change of occupancy', coo.applies, 'Change of occupancy follows Chapter 10.');
  ch('11', '606', 'Additions', add, 'Additions follow Chapter 11.');
  ch('12', '607', 'Historic buildings', his, 'Historic buildings follow Chapter 12.');
  ch('4', '601', 'Repairs', rep, 'Repairs follow Chapter 4 (as named in the chapter list).');

  const provisions = [];
  const cond = coo.applies !== true;
  const add1 = (id, section, title, t, detail, extra = {}) => {
    let status = st(t);
    if (coo.applies === false) status = 'NOT_TRIGGERED';
    provisions.push({id, section, title, status, detail, conditional: coo.applies === null, ...extra});
  };
  const ng = grp(i.newGroup), og = grp(i.oldGroup);
  const hz = {egress: compare('egress', og, ng), heightArea: compare('heightArea', og, ng), exterior: compare('exterior', og, ng)};
  const hzCat = k => ({old: category(k, og), new: category(k, ng)});

  // 1011.2 sprinklers and alarm
  const exempt = any3([tri(i.ircDwelling), tri(i.ircTownhouse)]);
  const gate = any3([coo.classChange, tri(i.differentThreshold)]);
  const sp = all3([gate, tri(i.ch9SprinklerNew)]);
  const al = all3([gate, tri(i.ch9AlarmNew)]);
  const spStatus = sp === true && exempt === true ? 'EXEMPT' : null;
  add1('sprinklers', '1011.2.1', 'Automatic sprinklers', sp === true && exempt === null ? null : sp === true && exempt === false ? true : sp,
    'Where triggered, install in the change area and in areas not separated from it by a nonrated partition plus horizontal assemblies, or a fire partition, smoke partition, smoke barrier, fire barrier or fire wall. Exceptions: one- or two-family dwelling per the IRC, townhouse per the IRC.', spStatus ? {forceStatus: 'EXEMPT'} : {});
  add1('alarm', '1011.2.2', 'Fire alarm and detection', al,
    tri(i.existingAlarm) === true ? 'Existing notification appliances must activate throughout the building.' : tri(i.existingAlarm) === false ? 'No existing system: notification appliances go in the change area per IBC 907.' : 'Existing system unknown: with a system, existing notification appliances activate throughout; with none, notification appliances go in the change area per IBC 907.');
  add1('finish', '1011.3', 'Interior finish', true, 'Interior finish complies with the IBC for the new occupancy.');
  const lvl3 = cl.alteration === false ? false : P.every(l => l === 3) ? true : !P.includes(3) ? false : null;
  add1('acoustics', '1011.4', 'Classroom acoustics (new in 2021)', ng ? (fam(ng) === 'E' ? lvl3 : false) : null, 'Group E with a Level 3 work area: classrooms of 20,000 cu ft or less meet ICC A117.1 Section 808.');

  // egress 1011.5
  const rel = (k, higherId, higherSec, lowerId, lowerSec, hTitle, lTitle, hDetail, lDetail, hExtra = {}) => {
    const r = hz[k]; const c = hzCat(k);
    const note = `${TABLES[k].section}: existing category ${c.old ?? '?'}, new category ${c.new ?? '?'} (1 is highest hazard).`;
    add1(higherId, higherSec, hTitle, r == null ? null : r === 'HIGHER', `${note} ${hDetail}`, {relation: r, ...hExtra});
    add1(lowerId, lowerSec, lTitle, r == null ? null : r !== 'HIGHER', `${note} ${lDetail}`, {relation: r});
  };
  const ogEnd = og === 'R-4' || ng === 'R-4' ? ' "R-4" needs a Condition (1 or 2) for Tables 1011.5 and 1011.6.' : '';
  rel('egress', 'egress-higher', '1011.5.1', 'egress-same', '1011.5.2', 'Egress, higher hazard', 'Egress, equal or lower hazard',
    'Means of egress complies with IBC Chapter 10. Seven exceptions (stair enclosure per 903.1, existing stairs and rails, replacement stairs, existing corridor walls, corridor openings, dead ends, operable window as escape opening) are for review.' + ogEnd,
    'Existing egress elements comply with Section 905 for the new occupancy; new or reconfigured egress follows IBC Chapter 10.',
    {exceptions: [{text: 'Seven 1011.5.1 exceptions, read the section', state: 'REVIEW'}]});
  add1('egress-capacity', '1011.5.3', 'Egress capacity', true, `Egress capacity meets or exceeds the new occupant load${num(i.occupantLoad) != null ? ' (' + num(i.occupantLoad) + ' entered)' : ' (occupant load not entered)'}.`);

  // heights and areas 1011.6
  const stories = num(i.stories), spr = tri(i.sprinklered), hr = tri(i.highRisePriorPermit);
  const hrRel = hz.heightArea;
  const fwAlt = ng ? !['H', 'F-1', 'S-1'].includes(ng) : null;
  rel('heightArea', 'ha-higher', '1011.6.1', 'ha-same', '1011.6.2', 'Heights and areas, higher hazard', 'Heights and areas, equal or lower hazard',
    'Building complies with IBC Chapter 5. Fire barriers and horizontal assemblies may replace fire walls (1011.6.1.1) only if sprinklered throughout per 903.3.1.1, area between barriers within the Chapter 5 allowable area without the Section 506 sprinkler increase, and ratings at least the Table 706.4 fire wall values; not for H, F-1 or S-1.',
    'Existing height and area are acceptable.',
    {exceptions: [
      {text: '1011.6.1.1 fire-wall alternative, group not H, F-1 or S-1', state: fwAlt == null ? 'UNKNOWN' : fwAlt ? 'MET' : 'NOT_MET'},
      {text: '1011.6.1.1 alternative, sprinklered throughout per 903.3.1.1', state: spr == null ? 'UNKNOWN' : spr ? 'MET' : 'NOT_MET'},
      {text: 'High-rise under a prior permit may keep the 403.2.1 construction-type reduction (must be sprinklered throughout)', state: hr == null ? 'UNKNOWN' : hr ? 'MET' : 'NOT_MET'}]});
  add1('ha-barriers', '1011.6.3', 'Fire barriers in separated mixed use, higher hazard', hrRel == null ? null : hrRel === 'HIGHER', 'Fire barriers follow the IBC. Where 1-hour is required, existing wood lath and plaster in good condition or 1/2-in gypsum wallboard is permitted (review).');

  // exterior walls 1011.7
  const exRel = hz.exterior;
  const ol = num(i.occupantLoad);
  let smallT = null;
  if (stories != null && stories > 3) smallT = false;
  else if (ng) {
    if (['B', 'F-1', 'F-2', 'M', 'S-1', 'S-2'].includes(ng)) smallT = stories == null ? null : true;
    else if (['A-2', 'A-3'].includes(ng)) smallT = stories == null || ol == null ? (ol != null && ol >= 300 ? false : null) : ol < 300;
    else smallT = false;
  }
  rel('exterior', 'ext-higher', '1011.7.1', 'ext-same', '1011.7.2', 'Exterior walls, higher hazard', 'Exterior walls, equal or lower hazard',
    'Exterior wall fire resistance and opening protectives follow the IBC.',
    'Existing exterior walls, including openings, are accepted.',
    {exceptions: [{text: '2-hour is allowed if 3 stories or fewer and B, F, M, S, or A-2 or A-3 with occupant load under 300', state: smallT == null ? 'UNKNOWN' : smallT ? 'MET' : 'NOT_MET'}]});
  const ex73 = any3([spr, tri(i.lotLine3ft), exRel == null ? null : exRel !== 'HIGHER']);
  add1('ext-openings', '1011.7.3', 'Exterior opening protectives', ex73 === true ? false : ex73 === false ? true : null, 'Where opening protectives are required for distance to the lot line, openings may not exceed 50% of the wall area per story. Exceptions: IBC permits more than 50%, Group R of 3 stories or less at least 3 ft from the lot line, sprinklered throughout, or equal or lower hazard (the IBC-permits-more exception is for review).');

  // shafts 1011.8
  add1('shafts', '1011.8', 'Vertical shafts', hz.egress == null ? null : hz.egress === 'HIGHER', 'Applies when changing to a higher hazard per Table 1011.5: stairways enclosed per the IBC (1011.8.2), other shafts enclosed per the IBC (1011.8.3, no enclosure for openings connecting fewer than six stories in non-Group I if sprinklered throughout), openings into existing shafts get 1-hour assemblies self-closing or smoke-detector closing (1011.8.4). Read the exceptions.',
    {exceptions: [{text: '1011.8.3 exception 2: non-Group I, fewer than six stories, sprinklered throughout', state: !ng || stories == null || spr == null ? 'UNKNOWN' : (fam(ng) !== 'I' && stories < 6 && spr) ? 'MET' : 'NOT_MET'}]});
  // plumbing / other
  add1('chem', '1009.4', 'Chemical wastes', tri(i.chemWaste), 'Neutralize chemical wastes or change piping; no discharge to the public sewer without approval.');
  add1('i2plumb', '1009.5', 'Group I-2 plumbing and medical gas', ng ? ng === 'I-2' : null, 'Plumbing and medical gas per the IPC.');
  add1('lightvent', '1010.1', 'Light and ventilation', true, 'Light and ventilation per the IBC for the new occupancy.');

  // Sections 1002 to 1009 (2021 text)
  const SU = ['S-1', 'S-2', 'U'];
  const fromSU = og && ng && og !== 'R-4' ? (SU.includes(og) && !SU.includes(ng)) : null;
  const pct = num(i.newAreaPct), rh = tri(i.riskHigher), r4 = tri(i.riskIV);
  const ex = (text, t) => ({text, state: t === true ? 'MET' : t === false ? 'NOT_MET' : 'UNKNOWN'});
  const lt = (v, n) => v == null ? null : v < n;
  add1('special-use', '1002.1', 'Special use or occupancy (IBC Chapter 4)', tri(i.specialUse), 'The building complies with all IBC Chapter 4 requirements for the special use or occupancy.');
  add1('incidental', '1002.2', 'Incidental uses', tri(i.incidentalUse), 'The incidental use complies with IBC Section 509.');
  const hc = ng ? ['I-1', 'I-2'].includes(ng) : null;
  const hcEx = og && ng ? og === 'I-2' && ng === 'I-1' : null;
  add1('health-care', '1002.3', 'Change of occupancy to Group I-2 or I-1', hc, 'The work area with the change of occupancy complies with the IBC. Exceptions: I-2 Condition 2 to I-2 Condition 1; I-2 to ambulatory health care; I-2 to I-1; I-1 Condition 2 to I-1 Condition 1. Conditions are not asked here, so only I-2 to I-1 is applied.',
    {exceptions: [ex('I-2 to I-1 (applied)', hcEx), {text: 'Condition 2 to Condition 1 and I-2 to ambulatory health care, for review', state: 'REVIEW'}], ...(hc === true && hcEx === true ? {forceStatus: 'EXEMPT'} : {})});
  add1('i2-storage', '1002.4', 'Group I-2 storage room', tri(i.storageRoom250), 'A room of 250 sq ft or less changing to a storage room is separated from the rest of the building by smoke-resisting construction per IBC 509.4.2.');
  add1('routes', '1003.1, 1004.1, 1005.1', 'Building elements, fire protection and egress route to Section 1011', true, 'Building elements and materials, fire protection (where the classification changes or the Chapter 9 threshold differs) and means of egress follow Section 1011.');
  add1('live-loads', '1006.1', 'Structural: live loads', true, 'Elements carrying tributary live loads from the changed area satisfy IBC 1607; other areas may use previously approved live loads.',
    {exceptions: [ex('Demand-capacity ratio no more than 5 percent above the ratio under previously approved live loads', tri(i.dcr5))], ...(tri(i.dcr5) === true ? {forceStatus: 'EXEMPT'} : {})});
  const small = lt(pct, 10);
  add1('snow-wind', '1006.2', 'Structural: snow and wind loads', rh, 'A higher risk category means the structure satisfies IBC 1608 and 1609 for the new risk category.',
    {exceptions: [ex('New occupancy area under 10 percent of the building area (count past changes)', small)], ...(rh === true && small === true ? {forceStatus: 'EXEMPT'} : {})});
  const seis = any3([rh, fromSU]);
  const exc1 = all3([tri(i.rc12to3), tri(i.sdsLow)]);
  const exc2 = all3([small, not3(fromSU), not3(r4)]);
  const exc4 = all3([fromSU, not3(rh)]);
  add1('seismic', '1006.3', 'Structural: seismic loads', seis, 'A higher risk category, or a change from Group S or U to any group other than S or U, means the building satisfies IBC 1613 for the new risk category using full seismic forces.',
    {exceptions: [ex('1. Risk category I or II to III by change of use, and SDS under 0.33', exc1), ex('2. New occupancy under 10 percent of building area, not from S or U, not risk category IV', exc2), {text: '3. Unreinforced masonry bearing wall, risk category III, SDC A or B: Appendix A1 allowed (review)', state: 'REVIEW'}, ex('4. From S or U with no change of risk category: reduced seismic forces permitted', exc4)],
     ...(seis === true && any3([exc1, exc2]) === true ? {forceStatus: 'EXEMPT'} : {})});
  add1('access-rc4', '1006.4', 'Structural: access to risk category IV', tri(i.operationalAccessRC4), 'The structure satisfies IBC 1608, 1609 and 1613 with full seismic forces. Where access is less than 10 ft from a lot line or another structure, protect against falling debris.');
  add1('special-occ', '1007.1', 'Electrical: special occupancies', tri(i.specialOcc70), 'Wiring and equipment of the changed area comply with NFPA 70. Health care facilities, including Group I-2, ambulatory health care and outpatient clinics, also comply with NFPA 99.');
  add1('electrical', '1007.2 to 1007.4', 'Electrical: unsafe conditions, service upgrade, outlets', true, 'Unsafe conditions are corrected without requiring the whole system to meet NFPA 70; the service is upgraded to NFPA 70 for the new occupancy; the number of outlets complies with NFPA 70 for the new occupancy.');
  add1('mechanical', '1008.1', 'Mechanical', tri(i.kitchenOrVent), 'The new occupancy complies with the IMC provisions for kitchen exhaust or mechanical ventilation.');
  const inc = num(i.occLoadIncreasePct), incHigh = inc == null ? null : inc > 20;
  add1('plumbing-demand', '1009.1', 'Plumbing: increased demand', tri(i.plumbingDifferent), 'The new occupancy complies with the intent of the IPC. Exception: only where the story occupant load rises by more than 20 percent, fixtures for the story follow the IPC for the increased load.',
    {exceptions: [ex('Occupant load of the story up by more than 20 percent', incHigh)], ...(tri(i.plumbingDifferent) === true && incHigh === false ? {forceStatus: 'EXEMPT'} : {})});
  add1('food', '1009.2', 'Plumbing: food-handling occupancies', tri(i.foodHandling), 'Existing sanitary waste lines above food or drink preparation or storage are panned or protected; new drainage lines are not installed above such areas.');
  add1('interceptor', '1009.3', 'Plumbing: interceptor', tri(i.greaseWaste), 'Interceptors are provided as the IPC requires for grease or oil-laden wastes.');
  // 1001.2 and 1001.2.1
  add1('certificate', '1001.2', 'Approval and certificate of occupancy', true, 'A change of occupancy, or a change within a space with a different Chapter 9 threshold, is not made without code official approval; a certificate of occupancy is issued once the change-of-occupancy requirements are met.');
  const useOnly = all3([not3(coo.classChange), tri(i.useChange), not3(tri(i.differentThreshold))]);
  add1('use-only', '1001.2.1', 'Change of use without a change of classification', useOnly, 'Work for a change of use that does not change the classification (or move to another group within a classification) conforms to the Chapter 6 work classification and Sections 1002 to 1010, not Section 1011. Exception: historic buildings per Section 1204.');
  const g1011 = any3([coo.classChange, tri(i.differentThreshold)]);
  // Chapter 9 (Level 3 alterations), partly loaded
  const levelProvisions = [];
  const l3 = (id, section, title, t, detail, extra = {}) => levelProvisions.push({id, section, title, status: st(t), detail, ...extra});
  const lv3 = cl.alteration === false ? false : cl.alteration === null ? null : P.every(l => l === 3) ? true : !P.includes(3) ? false : null;
  l3('l3-egress', '905.1', 'Level 3: means of egress', lv3, 'Means of egress comply with Section 804 (Chapter 8, not loaded) except as 905.2 and 905.3 require.');
  l3('l3-lighting', '905.2', 'Level 3: egress lighting', lv3, 'Means of egress from the highest work area floor to the floor of exit discharge has artificial lighting in the exit enclosure per the IBC.');
  l3('l3-signs', '905.3', 'Level 3: exit signs', lv3, 'Means of egress from the highest work area floor to the floor of exit discharge has exit signs per the IBC.');
  l3('l3-twoway', '905.4', 'Level 3: two-way communication (new in 2021)', all3([lv3, tri(i.elevatorService)]), 'In buildings with elevator service, provide a two-way communication system where IBC 1009.8 requires it (that IBC test is not evaluated).');
  const ss = tri(i.substantialStructural);
  l3('l3-lateral', '906.2', 'Level 3: lateral load-resisting system', all3([lv3, ss]), 'With a substantial structural alteration, the lateral system of the altered building is shown to satisfy IBC 1609 and 1613; reduced seismic forces are permitted. Exception 1 (Group R, five or fewer dwelling or sleeping units, conventional light-frame) was seen only in part; read the section.',
    {exceptions: [{text: 'Exceptions to 906.2, read the section', state: 'REVIEW'}]});
  for (const p of provisions) if (p.forceStatus && coo.applies !== false) p.status = p.forceStatus;
  for (const p of provisions) {
    if (!(p.section.startsWith('1011') || p.id === 'routes') || coo.applies === false) continue;
    if (g1011 === false) { p.status = 'NOT_TRIGGERED'; p.detail = 'No change of classification and no different Chapter 9 threshold, so Section 1011 is not reached (1001.2.1 sends this work to Sections 1002 to 1010). ' + p.detail; delete p.exceptions; }
    else if (g1011 === null) p.conditional = true;
  }
  const notes = [];
  if (ng === 'H') notes.push('New Group H: classify the hazard with the H-Class Assigner; Table 1011 puts H at category 1 in every table.');
  if (cl.check) notes.push(cl.check);
  const levelText = alt === false ? 'No alteration entered.' : alt === null ? 'Alteration not entered.' : cl.level ? `Level ${cl.level} alteration.` : `Level ${P.join(' or ')}; more facts needed.`;
  return {edition: EDITION, errors, classification: {...cl, text: levelText}, changeOfOccupancy: coo, hazard: {...hz}, chapters, provisions, levelProvisions, notes, notEvaluated: NOT_EVALUATED};
}

export const EXAMPLE_INPUT = {edition: EDITION, alteration: true, levelTwoWork: true, levelTwoOnlyNonfixed: false, addition: false, repair: false, historic: false,
  workAreaSf: 8000, buildingAreaSf: 12000, oldGroup: 'B', newGroup: 'A-2', purposeChange: true, useChange: false, codeRequiresGreater: true, differentThreshold: false,
  ch9SprinklerNew: true, ch9AlarmNew: true, existingAlarm: false, ircDwelling: false, ircTownhouse: false, stories: 2, occupantLoad: 320, sprinklered: false, highRisePriorPermit: false, lotLine3ft: false, chemWaste: false};
