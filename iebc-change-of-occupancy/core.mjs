// IEBC 2021 classification-of-work and change-of-occupancy screener. No AI, no network. Blank = unknown, never zero or "no".
import {EDITION, GROUPS, GROUP_LABEL, TABLES, FIELDS, NOT_EVALUATED} from './data.mjs';
import {applyFlorida, CODES, flSection} from './fl.mjs';
export {EDITION, GROUPS, GROUP_LABEL, TABLES, FIELDS, NOT_EVALUATED, CODES, flSection};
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

// input.code picks the code: 'iebc' (2021 IEBC, default), 'fl8' or 'fl9' (FBC Existing Building 8th or 9th Edition, see fl.mjs).
export function evaluate(input = {}) {
  const code = input.code || 'iebc';
  if (!CODES[code]) return {edition: input.edition, errors: [`Unknown code "${code}".`], chapters: [], provisions: [], notEvaluated: NOT_EVALUATED};
  if (code === 'iebc') return {...evaluateModel(input), code, codeName: CODES[code]};
  const out = evaluateModel({...input, edition: EDITION});
  return out.errors.length ? {...out, code, codeName: CODES[code]} : applyFlorida(out, input, code);
}
function evaluateModel(input = {}) {
  const i = input, errors = [];
  if (i.edition && String(i.edition) !== EDITION) return {edition: i.edition, errors: [`Only the ${EDITION} IEBC is loaded.`], chapters: [], provisions: [], notEvaluated: NOT_EVALUATED};
  const w = num(i.workAreaSf), b = num(i.buildingAreaSf);
  if (i.sdc != null && i.sdc !== '' && !'ABCDEF'.includes(String(i.sdc))) errors.push('Seismic Design Category must be A to F.');
  if (num(i.gravityAlteredAreaSf) != null && num(i.totalFloorRoofAreaSf) != null && num(i.gravityAlteredAreaSf) > num(i.totalFloorRoofAreaSf)) errors.push('Altered gravity area is larger than the total floor and roof area; check the numbers.');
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
  // Chapter 8 (Level 2), Section 804 and 805.1 to 805.2, partly loaded
  const level2Provisions = [];
  const l2plus = cl.alteration === false ? false : cl.alteration === null ? null : P.every(l => l >= 2) ? true : P.every(l => l === 1) ? false : null;
  const fp = num(i.workAreaFloorPct), whole = fp == null ? null : fp > 50;
  const ext = whole === true ? ' Extends throughout the floor (work area over 50 percent of the floor).' : whole === false ? ' Applies to the work area and its egress path.' : ' If the work area exceeds 50 percent of the floor, this extends throughout the floor.';
  const l2 = (id, section, title, t, detail, extra = {}) => {
    const {exemptWhen, ...rest} = extra; let status = st(t);
    if (status === 'TRIGGERED' && exemptWhen === true) status = 'EXEMPT';
    level2Provisions.push({id, section, title, status, detail, ...rest});
  };
  const og8 = grp(i.occGroup), isA = og8 ? og8.startsWith('A-') : null, ol8 = num(i.occupantLoad);
  const oth = (a, b) => a == null || b == null ? null : a > b;
  const sx = tri(i.singleExit);
  l2('l2-single', '804.4.1.1', 'Level 2: single-exit buildings', all3([l2plus, sx]), 'A single exit is permitted only if the occupant load, dwelling units and exit access travel distance stay within Table 804.4.1.1(1) (R-2: 4 dwelling units, 50 ft, first or second story) or Table 804.4.1.1(2) (B, F-2, S-2: occupant load 35, 75 ft, first or second story; third story and higher not permitted), or one of these applies: in unsprinklered R-1 or R-2, an individual dwelling or sleeping unit with occupant load 10 or less and exit access travel inside the unit 75 ft or less, or a building of three stories or less where third-story space belongs to a unit with an exit access door on the second story and travel from the door to any habitable room is 50 ft or less; or R-2 of any height with 4 or fewer units per floor on an interior stair with smokeproof enclosure (IBC 909.20 and 1023.12) or an exterior stair, with travel from the unit door to the exit 20 ft or less. The unit-level criteria are listed, not computed.');
  l2('l2-fire-escape', '804.4.1.2', 'Level 2: fire escapes', all3([l2plus, tri(i.fireEscape)]), 'Other than Group I-2, an existing or new fire escape meeting 804.4.1.2.1 (unobstructed access, access through a door, new ones only where exterior stairs cannot be used, openings within 10 ft protected for 3/4 hour unless sprinklered, no ladders in Group E to 12th grade, Group I, rooming houses or childcare centers), 804.4.1.2.2 (100 psf live load, noncombustible) and 804.4.1.2.3 (22 in wide, risers at most 8 in, treads at least 8 in, landing 40 by 36 in) is accepted as one required means of egress.');
  const mzOver = any3([oth(num(i.mezzanineOL), 50), oth(num(i.mezzanineTravelFt), 75)]);
  const mzEx = all3([oth(num(i.mezzanineTravelFt), 100) === null ? null : !oth(num(i.mezzanineTravelFt), 100), tri(i.sprinklered)]);
  l2('l2-mezz', '804.4.2', 'Level 2: mezzanines', all3([l2plus, tri(i.mezzanine), mzOver]), 'A mezzanine in the work area with an occupant load over 50 or travel distance over 75 ft has access to at least two independent means of egress. Exception: not required where travel is 100 ft or less and the building is sprinklered throughout.', {exemptWhen: mzEx, exceptions: [ex('Travel 100 ft or less and sprinklered throughout', mzEx)]});
  l2('l2-main-entrance', '804.4.3', 'Level 2: main entrance, Group A', all3([l2plus, isA, ol8 == null ? null : ol8 >= 300]), 'A main entrance can serve as the main exit with capacity of at least one-half of the occupant load; the remaining exits provide the other one-half. Exception: where the main exit is not well defined or there are several, exits may be spread around the perimeter if total width is at least 100 percent of the required width.', {exceptions: [{text: 'Perimeter distribution exception, read the section', state: 'REVIEW'}]});
  const two = any3([oth(num(i.roomOL), 50), oth(num(i.travelFt), 75)]);
  l2('l2-two-doorways', '804.5.1.1', 'Level 2: two egress doorways', all3([l2plus, two]), 'Rooms and spaces in the work area with an occupant load over 50, or travel distance to an exit over 75 ft, have at least two egress doorways. Exceptions: storage rooms with an occupant load of 10 or less (review); a work area served by a single exit under 804.4.1.1.', {exemptWhen: sx, exceptions: [ex('Work area served by a single exit under 804.4.1.1', sx), {text: 'Storage rooms with a maximum occupant load of 10, for review', state: 'REVIEW'}]});
  l2('l2-care-suites', '804.5.1.2', 'Level 2: Group I-2 care suites (new in 2021)', all3([l2plus, og8 == null ? null : og8 === 'I-2', tri(i.careSuites)]), 'Condition 2 work areas that include altered care suites comply with IBC 407.4.4 through 407.4.4.6.2.');
  l2('l2-swing', '804.5.2', 'Level 2: door swing', all3([l2plus, oth(num(i.egressDoorOL), 50)]), 'Egress doors in the work area and its egress path to the exit discharge that serve an occupant load over 50 swing in the direction of exit travel.' + ext + ' Exception to the extension: egress within or serving only a tenant space entirely outside the work area.');
  l2('l2-closing', '804.5.3', 'Level 2: door closing', l2plus, 'Doors in the work area opening onto an exit passageway at grade or an exit stairway are self-closing or automatic-closing by listed devices.' + ext + ' Exceptions: exit enclosure not required by the IBC; egress within or serving only a tenant space entirely outside the work area.', {exemptWhen: tri(i.exitEnclosureNotRequired), exceptions: [ex('Exit enclosure not required by the IBC', tri(i.exitEnclosureNotRequired))]});
  l2('l2-panic', '804.5.4', 'Level 2: panic and fire exit hardware (new in 2021)', all3([l2plus, isA, ol8 == null ? null : ol8 > 100]), 'In Group A assembly with an occupant load over 100, required exit doors with latching devices have approved panic or fire exit hardware per IBC 1010.2.9, in the work area and the egress path to the exit discharge.' + ext);
  l2('l2-emergency-power', '804.5.5', 'Level 2: emergency power in Group I-3', og8 == null ? null : all3([l2plus, og8 === 'I-3']), 'Power-operated sliding doors or locks for swinging doors are operable by a manual release at the door, and emergency power is provided per IBC 2702. Exceptions: 10 or fewer locks under the 408.4.1 exception; remote mechanical releases provided (review).');
  l2('l2-corridor', '804.6', 'Level 2: openings in corridor walls', l2plus, 'Corridor doors are not hollow-core wood or louvered; R-1, R-2 and I-1 unit corridor doors are at least 1 3/8 in solid core wood or equivalent with closers (804.6.1, with exceptions for doors within units, existing doors rated 15 minutes or more, sprinklered buildings, small group homes with detection, and 20-minute assemblies). Transoms in I-1, I-2, R-1 and R-2 corridor walls are wired glass or rated glazing, fixed closed or sealed (804.6.2). Other corridor openings are sealed unless protected per IBC 716 (804.6.3).' + ext + ' Exception: corridors not required to be rated by the IBC.', {exemptWhen: tri(i.corridorRated) === false, exceptions: [ex('Corridors required to be rated by the IBC', tri(i.corridorRated))]});
  // dead ends 804.7
  const sprx = tri(i.sprinklered), fax = tri(i.fireAlarmThroughout), base = og8 === 'I-2' ? 30 : 35;
  const excluded = og8 == null ? null : (isA || og8 === 'I-2' || og8 === 'H');
  let deLimit = null;
  if (excluded === true) deLimit = {newFt: base, existingFt: base};
  else if (excluded === false) deLimit = {newFt: sprx == null ? null : sprx ? 50 : 35, existingFt: sprx === true ? 70 : (sprx === false && fax != null) ? (fax ? 50 : 35) : null};
  const dfe = tri(i.deadEndExisting), dft = num(i.deadEndFt);
  const lim = deLimit ? (dfe === true ? deLimit.existingFt : dfe === false ? deLimit.newFt : null) : null;
  const lt2 = n => n == null ? 'not determined from the inputs' : n + ' ft';
  l2('l2-dead-end', '804.7', 'Level 2: dead-end corridors', l2plus,
    `Dead ends in any work area are limited to 35 ft (30 ft in Group I-2). Other than A, I-2 and H, an existing dead end may be 50 ft with an automatic fire alarm throughout, or 70 ft sprinklered throughout, and any dead end (existing, new or extended) may be 50 ft on sprinklered floors (new in 2021). Exception: greater length permitted by the IBC (review). Limit for the inputs given: new or extended ${deLimit ? lt2(deLimit.newFt) : 'not determined'}, existing ${deLimit ? lt2(deLimit.existingFt) : 'not determined'}.${dft != null && lim != null ? (dft > lim ? ` The ${dft} ft dead end exceeds the limit.` : ` The ${dft} ft dead end is within the limit.`) : ''}`,
    {limitFt: deLimit, exceeds: dft != null && lim != null ? dft > lim : null, exceptions: [{text: 'Greater length permitted by the IBC, for review', state: 'REVIEW'}]});
  l2('l2-lighting', '804.8', 'Level 2: means-of-egress lighting', l2plus, 'Means of egress in all work areas has artificial lighting per the IBC.' + ext + ' Exception to the extension: egress within or serving only a tenant space entirely outside the work area.');
  l2('l2-signs', '804.9', 'Level 2: exit signs', l2plus, 'Means of egress in all work areas has exit signs per the IBC.' + ext + ' Exception to the extension: egress within a tenant space entirely outside the work area.');
  l2('l2-handrails', '804.10', 'Level 2: handrails', l2plus, 'From the work area floor to and including the level of exit discharge, every required exit stairway in the egress of any work area with three or more risers and no handrail (or collapsing handrails) gets a handrail on at least one side for the full length; stairways with required egress width over 66 in get handrails on both sides. Design per the IBC.');
  l2('l2-refuge', '804.11', 'Level 2: refuge areas (new in 2021)', all3([l2plus, tri(i.refugeAreaAltered)]), 'The refuge area capacity is not reduced below the capacity required for horizontal exits per IBC 1026.4; where the horizontal exit also forms a smoke compartment, not below 407.5.3, 408.6.2, 420.6.1 and 422.3.2 for Groups I-1, I-2, I-3 and B ambulatory care.');
  l2('l2-guards', '804.12', 'Level 2: guards', l2plus, 'From the work area floor to and including the level of exit discharge, confined to the egress path of any work area, every open portion of a stairway, landing or balcony more than 30 in above the floor or grade that lacks guards (or has guards in danger of collapsing) gets guards designed per the IBC.');
  // Sections 802 and 803 (Level 2), validated summary of Sections 802 and 803
  const PV = {};
  const hr8 = tri(i.highRise75), sh = tri(i.sharedExitsOrOL30), ibcS = tri(i.ibcRequiresSprinklers), wat = tri(i.waterAdequate);
  const gA = og8 == null ? null : ['A-1','A-2','A-3','A-4','A-5','B','E','F-1','H','I-1','I-3','I-4','M','R-1','R-2','R-4-C1','R-4-C2','S-1','S-2'].includes(og8);
  const over50 = whole;
  l2('l2-802-2-2', '802.2.2 and 802.2.3', 'Level 2: vertical openings and stairway enclosure when work area is over 50% of the floor', all3([l2plus, over50]), 'Where the work area is over 50 percent of the floor, the existing vertical-opening enclosure rules extend throughout the floor (stairways are covered separately), and stairways serving the work area get at least smoketight enclosure on the highest work-area floor and all floors below. Exceptions: not required by the IBC or IFC; tenant spaces entirely outside the work area. Section 802.2.1 itself (1-hour enclosure with many occupancy exceptions) is not computed.', PV);
  l2('l2-802-3', '802.3', 'Level 2: Group I-2 smoke compartments', all3([l2plus, og8 == null ? null : og8 === 'I-2', tri(i.careRecipientsOver30)]), 'A work area on a sleeping-room story with more than 30 care recipients: the story is divided into at least two smoke compartments by smoke barriers per IBC 407.5.', PV);
  l2('l2-803-2-1', '803.2.1', 'Level 2: sprinklers in high-rise work areas', all3([l2plus, hr8, sh, tri(i.riserSupplyAtFloor)]), 'In a high-rise (occupied floor over 75 ft), a work area that shares exits or corridors among tenants or serves an occupant load over 30 is sprinklered throughout if the floor has enough supply from an existing standpipe or sprinkler riser. Over 50 percent of the floor extends this to the whole floor, except occupied tenant spaces entirely outside the work area.', PV);
  l2('l2-803-2-2', '803.2.2', 'Level 2: sprinklers in listed groups', all3([l2plus, gA, sh, ibcS, over50]), 'In Groups A, B, E, F-1, H, I-1, I-3, I-4, M, R-1, R-2, R-4, S-1 and S-2, a work area that shares exits or corridors or serves an occupant load over 30 is sprinklered if the IBC would require sprinklers for new construction and the work area is over 50 percent of the floor. Exception: where municipal water is insufficient without a new fire pump, automatic smoke detection with occupant notification per IBC 907 is used instead. Mixed-use separation exception also exists (read the section).', {...PV, exemptWhen: wat === false ? true : undefined, exceptions: [ex('Water insufficient without a new fire pump (smoke detection instead)', wat === false ? true : wat === true ? false : null), {text: 'Mixed-use separation, 2-hour for H and 1-hour others, for review', state: 'REVIEW'}]});
  const g2 = og8 == null ? null : og8 === 'I-2', cp = null, sc = num(i.workAreaSmokeCompPct);
  l2('l2-803-2-3', '803.2.3', 'Level 2: Group I-2 sprinklers', all3([l2plus, g2]), 'Group I-2 Condition 1: sprinklers throughout the work area. Condition 2: throughout the work area if it is 50 percent or less of the smoke compartment, or throughout the whole smoke compartment if the work area is over 50 percent of it.' + (sc == null ? '' : sc > 50 ? ' With the percentage given, the whole smoke compartment is sprinklered.' : ' With the percentage given, the work area is sprinklered.'), PV);
  l2('l2-803-2-4', '803.2.4', 'Level 2: windowless stories', all3([l2plus, tri(i.windowlessStory), ibcS]), 'Work in a windowless story is sprinklered if the IBC would require sprinklers there for new construction and municipal water is sufficient without a new fire pump.', {...PV, exemptWhen: wat === false ? true : undefined});
  l2('l2-803-3', '803.3', 'Level 2: standpipes', all3([l2plus, sh, tri(i.workOver50ft)]), 'Where the work area includes shared exits or corridors and is more than 50 ft above or below the lowest fire department access level, a standpipe system with fire department connection and hose connections at each floor is provided per the IBC. No pump is needed if the system can take 250 gpm at 65 psi (sprinklered building) or 500 gpm at 65 psi (other) to the top floor; where the standpipe stops below the top floor it is designed to those flows for a later extension. Interconnection of multiple standpipe risers is not required.', PV);

  // Sections 802.2.1, 802.4 to 802.6, 803.2.6, 803.4, 807 (Level 2), from an owner-validated summary
  const vo = tri(i.verticalOpening), ost = num(i.openingStories), fsf = num(i.floorAreaSf), upf = num(i.unitsPerFloor);
  const le = (n, k) => n == null ? null : n <= k;
  const sp8 = sprx;
  let voEx = null, voRating = '1-hour';
  const ogv = og8;
  if (ogv) {
    const l3 = le(ost, 3), l2s = le(ost, 2);
    if (ogv.startsWith('A-')) { voEx = false; voRating = l3 === true ? '30-minute (openings up to three stories)' : '1-hour'; }
    else if (ogv === 'B') { voEx = any3([le(fsf, 3000), sp8]); voRating = l3 === true ? '30-minute (openings up to three stories)' : '1-hour'; }
    else if (ogv === 'E') voEx = all3([l3, sp8]);
    else if (ogv === 'F-1' || ogv === 'F-2') voEx = any3([l3, sp8, tri(i.fSpecialPurposeStair)]);
    else if (ogv === 'H') voEx = all3([l3, tri(i.hManufacturing), tri(i.hTwoRemoteExits)]);
    else if (ogv === 'M') { voEx = any3([l2s, sp8]); voRating = l3 === true ? '30-minute (openings up to three stories)' : '1-hour'; }
    else if (ogv === 'R-1') voEx = all3([l3, any3([sp8, all3([tri(i.r1UnitsUnder25), tri(i.r2SleepingFireEscape), tri(i.r1CorridorSeparated), tri(i.r1AlarmSupervised)])])]);
    else if (ogv === 'R-2') { const u4 = upf == null ? null : upf <= 4; voEx = any3([all3([l2s, u4]), sp8, all3([u4, tri(i.r2SleepingFireEscape), tri(i.fireAlarmThroughout)])]); voRating = l3 === true ? '30-minute (openings up to three stories)' : '1-hour'; }
    else if (ogv === 'R-3') voEx = true;
    else if (ogv === 'S-1' || ogv === 'S-2') voEx = any3([l2s, all3([l3, sp8]), tri(i.openParkingGarage)]);
  }
  const openArea = any3([tri(i.openingMainFloorMezzanine), all3([tri(i.openAreaLowOrSprinklered), tri(i.openAreaStreetFloor), tri(i.openAreaUnobstructed), tri(i.openAreaExitCapacity), tri(i.openAreaHalfExitCapacity)])]);
  const voAny = any3([tri(i.ibcNotRequiredOpenings), tri(i.openingBlocked), openArea, voEx]);
  l2('l2-802-2-1', '802.2.1', 'Level 2: existing vertical openings', all3([l2plus, vo]), `Existing interior vertical openings connecting two or more floors are enclosed with at least 1-hour assemblies and approved opening protectives. For the group given the enclosure rating is ${voRating}. Exceptions: not required by the IBC or IFC; non-stair openings blocked with at least 2 in of solid wood; mezzanine-to-main-floor only; low-hazard or sprinklered moderate-hazard open areas with enough exits; and group exceptions (A, B, E, F, H, M, R-1, R-2, R-3 one- and two-family, S) using stories, floor area, sprinklers and dwelling units. R-2 also has a fire escape and fire alarm alternative (4 units or fewer per floor, sleeping rooms above the second floor with a fire escape or approved second exit, sill 44 in or less, fire alarm per 803.4). Group S also excepts open parking garages and ramps. Group H (up to three stories, manufacturing, two remote exits per floor), the Group F special-purpose case, and the Group R-1 alternative (under 25 units, fire escape or second exit for sleeping rooms above the second floor, corridor separation, supervised fire alarm) are computed from the inputs. Exception 3 (main floor and mezzanines, or an open communicating area meeting five conditions) is also computed.`, {exemptWhen: voAny, exceptions: [ex('Not required by the IBC or IFC', tri(i.ibcNotRequiredOpenings)), ex('Blocked with 2 in solid wood', tri(i.openingBlocked)), ex('Group exception met (stories, area, sprinklers, units)', voEx), ex('Main floor and mezzanines, or open communicating area (all five conditions)', openArea)]});
  l2('l2-802-4', '802.4', 'Level 2: interior finish in exits and corridors', l2plus, 'Wall and ceiling finish and trim in exits and corridors in the work area meet the IBC. Exception: existing noncompliant materials may get an approved fire-retardant coating.' + ext + ' Exception to the extension: tenant spaces entirely outside the work area.');
  l2('l2-802-5', '802.5', 'Level 2: guards', l2plus, 'Any floor portion (balcony, loading dock and so on) more than 30 in above the floor or grade below that has no guard, or a guard in danger of collapse, gets a guard. New or replacement guards are designed per the IBC.');
  l2('l2-802-6', '802.6', 'Level 2: fire-resistance ratings after adding sprinklers', all3([l2plus, tri(i.sprinklersAddedThroughout)]), 'Where the code official approves and a sprinkler system per IBC 903.3.1.1 or 903.3.1.2 is added so the building is sprinklered throughout, required ratings of building elements and materials may meet the current IBC. Other IBC requirements still apply; plans and evaluation reports are required. This is an option, not a requirement.');
  l2('l2-803-2-5', '803.2.5', 'Level 2: other required sprinkler systems (Table 903.2.11.6)', all3([l2plus, tri(i.table903_2_11_6), sh, ibcS, wat]), 'In buildings and areas listed in IBC Table 903.2.11.6, work areas that share exits or corridors among tenants or serve an occupant load over 30 are sprinklered where the work area would be required to be sprinklered under the IBC for new construction and the building has enough municipal water for design of a sprinkler system on that floor without a new fire pump.', PV);
  l2('l2-803-1-1', '803.1.1', 'Level 2: corridor ratings with sprinklers', all3([l2plus, tri(i.sprinklered)]), 'Where an approved automatic sprinkler system is installed throughout the story, the required fire-resistance rating of any corridor on the story may be reduced as the IBC allows. To qualify, the system covers the stairway landings serving the floor and the intermediate landings immediately below. A permitted reduction, not a requirement.');
  l2('l2-803-2-6', '803.2.6', 'Level 2: sprinkler supervision', all3([l2plus, tri(i.sprinklersRequired803)]), 'Sprinkler systems required by 803.2 are supervised by an approved central station, proprietary or remote station system, or an approved local alarm that sounds an alarm, all per NFPA 72. Exceptions: underground key or hub gate valves in roadway boxes; halogenated, carbon dioxide, dry-chemical and wet-chemical extinguishing systems; NFPA 13R systems sharing a supply main with the domestic system with no separate shutoff valve.', {exceptions: [{text: 'Extinguishing-system and NFPA 13R exceptions, for review', state: 'REVIEW'}]});
  l2('l2-803-4', '803.4', 'Level 2: fire alarm and detection', l2plus, 'An approved fire alarm system is installed per 803.4.1 and 803.4.2, with detection per this code and NFPA 72. If sprinklers required by 803.2 are connected to the building fire alarm, automatic heat detection is not required. Detectors are smoke type except where products of combustion are normally present (boiler rooms). Existing notification appliances activate throughout the building (or only in selected areas where selective notification is permitted); with no existing system, appliances are provided and activated in the work area. Groups E, I-1, I-2, I-3, R-1 and R-2 follow the IFC for existing buildings (I-2 throughout the occupancy per IFC Chapter 11).' + ext + ' Exception to the extension: no devices in tenant spaces outside the work area.', {exceptions: [{text: 'Existing previously approved system, and selective notification, for review', state: 'REVIEW'}]});
  l2('l2-807-1', '807.1', 'Level 2: ventilation of reconfigured spaces', all3([l2plus, tri(i.reconfiguredSpaces)]), 'Reconfigured spaces intended for occupancy and spaces converted to habitable or occupiable space in the work area get natural or mechanical ventilation per the IMC. Exception: existing mechanical ventilation systems follow 807.2.');
  l2('l2-807-2', '807.2', 'Level 2: altered mechanical ventilation', all3([l2plus, tri(i.mechVentAltered)]), 'Altered, reconfigured or extended existing mechanical ventilation provides at least 5 cfm per person of outdoor air and at least 15 cfm per person of ventilation air, or the amount from the ASHRAE 62.1 Indoor Air Quality Procedure.');
  l2('l2-807-3', '807.3', 'Level 2: local exhaust for new contaminant sources', all3([l2plus, tri(i.newContaminantDevices)]), 'New devices, equipment or operations that give off particulates, odors, fumes, vapor, combustion products, gases or pathogens in amounts that harm health or cause discomfort get local exhaust.');
  l2('l2-808-1', '808.1', 'Level 2: medical gas systems in health care facilities', all3([l2plus, tri(i.medicalGasAdded)]), 'In Group I-2 facilities, ambulatory care facilities and outpatient clinics, any added portion of an existing medical gas system meets the installation and equipment requirements of NFPA 99.');

  // Chapter 11 (Additions) and Section 1204 (Historic buildings, change of occupancy), from an owner-validated summary
  const additionProvisions = [];
  const ad = (id, section, title, t, detail, extra = {}) => { const {exemptWhen, ...rest} = extra; let status = st(t); if (status === 'TRIGGERED' && exemptWhen === true) status = 'EXEMPT'; additionProvisions.push({id, section, title, status, detail, ...rest}); };
  ad('ad-1101-1', '1101.1', 'Addition: scope', add, 'An addition complies with the International Codes as adopted for new construction without requiring the existing building to comply, except as Chapter 11 requires. Where the addition impacts the existing building, that portion complies with this code.');
  ad('ad-1101-2', '1101.2', 'Addition: no new or extended nonconformity', add, 'An addition does not create or extend any nonconformity in the existing building for accessibility, structural strength, fire safety, means of egress, or the capacity of mechanical, plumbing or electrical systems.');
  ad('ad-1101-3', '1101.3', 'Addition: other work in the existing building', add, 'Any repair or alteration work in the existing building to which an addition is made complies with the requirements for the work as classified in Chapter 6.');
  ad('ad-1101-4', '1101.4', 'Addition: classroom acoustics (new in 2021)', all3([add, og8 == null ? null : og8 === 'E', tri(i.additionClassroomsSmall)]), 'In Group E, classrooms in the addition with a volume of 20,000 cu ft (565 m3) or less provide enhanced classroom acoustics meeting the reverberation time in Section 808 of ICC A117.1.');
  ad('ad-1102-1', '1102.1', 'Addition: height limit', all3([add, tri(i.heightExceedsIBC)]), 'An addition does not raise the height of the existing building beyond what IBC Chapter 5 permits for new buildings.');
  ad('ad-1102-2', '1102.2', 'Addition: area limit', all3([add, tri(i.areaExceedsIBC)]), 'An addition does not push the building area past what IBC Chapter 5 allows for new buildings unless the IBC fire separation is provided. Exception: infill of floor openings and nonoccupiable appendages such as elevator and exit stair shafts.', {exemptWhen: tri(i.infillOrAppendage), exceptions: [ex('Floor-opening infill or nonoccupiable appendage', tri(i.infillOrAppendage))]});
  ad('ad-1102-3', '1102.3', 'Addition: fire protection systems', all3([add, tri(i.fireAreaIncreased)]), 'Existing fire areas increased by the addition comply with IBC Chapter 9. For the sprinkler and alarm triggers use the fire-systems-triggers tool.');
  ad('ad-1103-1', '1103.1', 'Addition: added gravity loads', all3([add, tri(i.loadIncrease5)]), 'An existing gravity-load element whose design dead, live or snow load (with drift) rises more than 5 percent because of the addition and related alterations is replaced or altered to carry IBC new-structure loads. Exception: Group R with five or fewer dwelling or sleeping units built by conventional light-frame methods or the IRC.', {exemptWhen: tri(i.smallResidentialLightFrame) === true ? true : undefined, exceptions: [ex('Group R, five or fewer units, conventional light-frame or IRC', tri(i.smallResidentialLightFrame))]});
  ad('ad-1103-2', '1103.2', 'Addition: lateral force-resisting system', all3([add, not3(tri(i.additionIndependent))]), 'A structurally independent addition leaves existing lateral elements alone. If it is not independent, the existing structure and addition together meet IBC 1609 and 1613 with full seismic forces. Exceptions: Group R with five or fewer dwelling or sleeping units built by conventional light-frame methods or the IRC; or an existing lateral element whose demand-capacity ratio with the addition is no more than 10 percent above its ratio without it (cumulative effects counted).', {exemptWhen: any3([tri(i.smallResidentialLightFrame), tri(i.existingLateralDCWithin10)]) === true ? true : undefined, exceptions: [ex('Group R, five or fewer units, conventional light-frame or IRC', tri(i.smallResidentialLightFrame)), ex('Demand-capacity ratio no more than 10 percent higher', tri(i.existingLateralDCWithin10))]});
  const fk = i.floodAdditionKind, fsi = tri(i.floodAdditionSubstantial), fa = all3([add, tri(i.floodAdditionArea)]);
  const floodT = fa === true ? (fk == null ? null : (fk === 'Horizontal addition, not interconnected' || fk === 'New or replacement foundation') ? true : fsi) : fa;
  ad('ad-1103-3', '1103.3', 'Addition: flood hazard areas', floodT, 'In a flood hazard area: a horizontal addition structurally interconnected to the existing building, a vertical addition, or a raised or extended foundation triggers Section 1612 of the IBC (or R322 of the IRC) for the existing building and the addition when the addition or foundation work plus all other proposed work is a substantial improvement. A horizontal addition that is not interconnected always meets 1612 itself, and the existing building too if it is a substantial improvement. A new or replacement foundation meets 1612.');
  ad('ad-1104-1', '1104.1', 'Addition: energy conservation', add, 'Additions conform to the energy requirements of the IECC or IRC as they relate to new construction.');
  // Chapter 7 (Level 1), checked against ICC screenshots. Chapter 7 applies to every alteration level (801.2, 901.2).
  const level1Provisions = [];
  const l1 = (id, section, title, t, detail, extra = {}) => { const {exemptWhen, ...rest} = extra; let status = st(t); if (status === 'TRIGGERED' && exemptWhen === true) status = 'EXEMPT'; level1Provisions.push({id, section, title, status, detail, ...rest}); };
  const a7 = alt;
  const oneTwo = any3([tri(i.ircDwelling), tri(i.ircTownhouse)]);
  const rGroup = og8 == null ? null : og8 === 'R-2' || og8 === 'R-3';
  const sill = num(i.windowSillIn), drop = num(i.windowGradeDropIn);
  const sillOk = sill == null ? null : sill >= 36 ? false : sill < 24 ? true : oneTwo === true ? false : (oneTwo === false || og8 === 'R-2') ? true : null;
  l1('l1-701-2', '701.2', 'Level 1: not less safe than existing', a7, 'The building is not altered so that it is less safe than its existing condition. Exception: where safety or sanitation is intentionally reduced, the altered portion conforms to the IBC.');
  l1('l1-701-3', '701.3', 'Level 1: flood hazard areas', all3([a7, tri(i.floodSubstantial)]), 'Where the alteration is a substantial improvement in a flood hazard area, the building complies with IBC Section 1612 or IRC Section R322.');
  l1('l1-702-finish', '702', 'Level 1: new interior finishes and trim', all3([a7, tri(i.newFinishes)]), 'New wall and ceiling finishes meet IBC Chapter 8, new floor finish (including carpet) meets IBC Section 804, and new trim meets IBC Section 806. New work also meets the materials-and-methods rules of the IBC, IECC, IMC and IPC.');
  l1('l1-702-window-control', '702', 'Level 1: window opening control devices', all3([a7, any3([rGroup, oneTwo]), tri(i.windowSashReplaced), tri(i.window4inSphere), drop == null ? null : drop > 72, sillOk]), 'Replacement operable windows that include the sash need a window opening control device (ASTM F2090) where the bottom of the clear opening is under 36 in above the floor (Group R-2 and R-3) or under 24 in (one- and two-family dwellings), the opening passes a 4 in sphere, and the drop to exterior grade is more than 72 in. Exception: windows more than 75 ft above grade with fall-prevention devices (ASTM F2006).', {exemptWhen: tri(i.windowOver75ft), exceptions: [ex('More than 75 ft above grade with ASTM F2006 fall prevention', tri(i.windowOver75ft))]});
  l1('l1-702-escape', '702', 'Level 1: replacement emergency escape windows', all3([a7, tri(i.escapeWindowReplaced)]), 'A replacement emergency escape and rescue window in Group R-2, R-3 or a one- or two-family dwelling does not have to meet the IBC 1031.3 or IRC R310.2 size rules if it is the manufacturer\'s largest standard size that fits the existing frame or rough opening and gives equal or greater opening area. Bars, grilles, covers or screens are allowed if the net clear opening meets the code in effect at construction, they release from inside without a key or tool, they do not reduce the clear opening, and smoke alarms are installed per IBC 907.2.11. This is relief, not a requirement.');
  l1('l1-703-1', '703.1', 'Level 1: maintain fire protection', a7, 'Alterations maintain the existing level of fire protection.');
  l1('l1-704', '704', 'Level 1: maintain means of egress', a7, 'Alterations maintain the existing level of egress protection. In Group I-2 Condition 1, corridor projections are allowed where the corridor is at least 96 in wide (IBC 407.4.3). Nonfixed and movable cases, counters and partitions up to 5 ft 9 in high keep the required egress path.');
  l1('l1-704-locks', '704', 'Level 1: intruder locking arrangements', all3([a7, tri(i.intruderLocks)]), 'In Group E, Group B educational and Group I-4, egress doors with locking arrangements that keep intruders out comply with IBC 1010.2.8.');
  l1('l1-705', '705', 'Level 1: reroofing', all3([a7, tri(i.reroofing)]), 'Recovering or replacing roof covering meets IBC Chapter 15. Exceptions: existing low-slope roofs with positive drainage need not meet the 1/4:12 slope; existing roofs with positive drainage need not meet secondary drain or scupper rules (existing secondary drains stay unless replaced to current code). Replacement removes all layers to the deck (an adhered ice-barrier membrane may stay). A recover (705.2.1) is allowed where the new covering follows the manufacturer instructions, a complete separate roofing system (e.g. standing-seam metal) carries its own loads, metal or tile goes over wood shake per 705.3, or a protective coating goes over an existing coating or approved roof type. A recover is not allowed (705.2.1.1) over a water-soaked or deteriorated roof, slate, clay, cement or asbestos-cement tile, or where two or more applications already exist.', {exceptions: [{text: 'Recover conditions: confirm each of 705.2.1 and 705.2.1.1 against the roof', state: 'REVIEW'}]});

  l1('l1-702-7', '702.7', 'Level 1: fuel gas materials and methods', a7, 'New work meets the fuel gas materials and methods of the IFGC: Chapter 3 (except 303.7 and 306), Chapter 4 (except 401.8 and 402.3), Chapter 5 and Chapter 6. Sections 401.8 and 402.3 apply only where the work increases the load so the existing pipe is undersized. A modified existing system need not be resized if its load and its length do not increase.');
  l1('l1-705-3', '705.3', 'Level 1: roof recover over wood shingle or shake', all3([a7, tri(i.reroofing), tri(i.recoverOverWoodShake), tri(i.recoverConcealedSpace)]), 'Where a new roof covering over wood shingle or shake creates a combustible concealed space, the entire existing surface is covered with gypsum board, mineral fiber, glass fiber or other approved material securely fastened in place. Metal panel, metal shingle, and concrete or clay tile are allowed over wood shake under this section.');
  l1('l1-705-4', '705.4', 'Level 1: reinstalling roof materials', all3([a7, tri(i.reroofing)]), 'Existing slate, clay or cement tile may be reinstalled, but damaged, cracked or broken pieces may not. Existing vent flashing, metal edgings, drain outlets, collars and metal counterflashings are not reinstalled where rusted, damaged or deteriorated. Damaged, cracked or broken ballast and aggregate surfacing from built-up roofs are not reinstalled.');
  l1('l1-705-5', '705.5', 'Level 1: flashings', all3([a7, tri(i.reroofing)]), 'Flashings are reconstructed to the approved manufacturer instructions. Metal flashing that gets bituminous material adhered to it is primed first.');
  const gravT = all3([a7, tri(i.gravityLoadIncrease5)]);
  l1('l1-706-2', '706.2', 'Level 1: gravity loads from added roofing or equipment', gravT, 'Any existing gravity load-carrying element whose design dead, live or snow load (including drift) goes up by more than 5 percent is replaced or altered as needed to carry the IBC new-structure gravity loads.', {exemptWhen: any3([tri(i.gravityExceptionR5), tri(i.gravitySecondLayer3psf)]), exceptions: [ex('Group R, 5 or fewer units, light-frame or IRC', tri(i.gravityExceptionR5)), ex('Load increase only from a 2nd roof covering of 3 psf or less over one existing layer', tri(i.gravitySecondLayer3psf))]});
  const roofPerm = tri(i.reroofing);
  l1('l1-706-3-1', '706.3.1', 'Level 1: bracing of unreinforced masonry parapets', all3([a7, roofPerm, tri(i.reroofPermitOver25), tri(i.sdcDEF), tri(i.unreinforcedMasonryParapets)]), 'Where a reroof permit covers more than 25 percent of the roof area of a Seismic Design Category D, E or F building with unreinforced masonry parapets, the work includes parapet bracing unless an evaluation shows compliance. Reduced seismic forces are allowed.', {exemptWhen: tri(i.parapetEvalComplies), exceptions: [ex('Evaluation shows the parapets comply', tri(i.parapetEvalComplies))]});
  l1('l1-706-3-2', '706.3.2', 'Level 1: roof diaphragms and wind uplift in high-wind regions', all3([a7, roofPerm, tri(i.roofCoveringRemovedOver50), tri(i.vultOver130)]), 'Where roofing is removed from more than 50 percent of the roof diaphragm or a section of it and Vult is over 130 mph, the diaphragm, its connections to framing and the roof-to-wall connections are evaluated for IBC wind loads including uplift. If they cannot resist 75 percent of those loads they are replaced or strengthened to the IBC loads.', {exemptWhen: any3([tri(i.windASCE788), tri(i.diaphragmWindCapacity75)]), exceptions: [ex('Building shown to comply with ASCE 7-88 or later wind provisions', tri(i.windASCE788)), ex('Diaphragm and connections already resist 75 percent of IBC wind loads (outcome of the evaluation)', tri(i.diaphragmWindCapacity75))]});
  l1('l1-707-1', '707.1', 'Level 1: electrical in health care facilities', all3([a7, tri(i.electricalAltered)]), 'In Group I-2, ambulatory care facilities and outpatient clinics, any altered portion of the existing electrical systems meets the installation and equipment requirements of NFPA 99.');
  l1('l1-708-1', '708.1', 'Level 1: energy conservation', a7, 'Level 1 alterations do not require the entire building to meet the IECC or IRC energy rules. The alterations conform to those energy requirements as they relate to new construction only.');

  // Section 1203 (Historic buildings, fire safety), from ICC screenshots. Relief a historic building may use, with the code official's approval where stated.
  const historicFireProvisions = [];
  const hf = (id, section, title, t, detail, extra = {}) => { const {exemptWhen, req, ...rest} = extra; let status = st(t); if (status === 'TRIGGERED' && exemptWhen === true) status = 'EXEMPT'; historicFireProvisions.push({id, section, title, status, detail: req ? detail : detail + ' This is relief a historic building may use, not a requirement.', ...rest}); };
  const hR = og8 == null ? null : ['R-1','R-2','R-3'].includes(og8), stN = num(i.stories);
  hf('hf-1203-3', '1203.3', 'Historic: means of egress', his, 'Existing door openings and corridor and stairway widths less than the code specifies may be approved if, in the code official\'s opinion, there is enough width and height for a person to pass through the opening or traverse the means of egress. With approval, front or main exit doors need not swing in the direction of exit travel, if other approved means of egress with enough capacity serve the total occupant load.');
  hf('hf-1203-4', '1203.4', 'Historic: transoms', all3([his, hR, tri(i.sprinklered)]), 'In buildings with automatic sprinkler systems of Group R-1, R-2 or R-3, existing transoms in corridors and other fire-resistance-rated walls may be kept if fixed in the closed position. A sprinkler is installed on each side of the transom.');
  hf('hf-1203-5', '1203.5', 'Historic: interior finishes', all3([his, tri(i.historicFinishes)]), 'Existing interior finishes are accepted where it is shown that they are the historic finishes.');
  hf('hf-1203-6', '1203.6', 'Historic: stairway enclosure', all3([his, stN == null ? null : stN <= 3]), 'In buildings of three stories or less, exit enclosure construction limits the spread of smoke with tight-fitting doors and solid elements. Such elements need not have a fire-resistance rating.');
  hf('hf-1203-7', '1203.7', 'Historic: one-hour assemblies', all3([his, tri(i.latPlasterFinish)]), 'Where these provisions require 1-hour fire-resistance-rated construction, it need not be provided, regardless of construction or occupancy, where the existing wall and ceiling finish is wood or metal lath and plaster.');
  hf('hf-1203-8', '1203.8', 'Historic: glazing in fire-resistance-rated systems', all3([his, tri(i.sprinklered)]), 'Historic glazing is permitted in interior walls required to have a 1-hour rating where the opening has approved smoke seals and the affected area has an automatic sprinkler system.');
  hf('hf-1203-9', '1203.9', 'Historic: stairway railings', his, 'Grand stairways are accepted without meeting the handrail and guard requirements. Existing handrails and guards at all stairways may remain if they are not structurally dangerous.');
  hf('hf-1203-10', '1203.10', 'Historic: guards', his, 'Existing guard height follows Section 404 (1203.10.1). The spacing between existing intermediate railings or openings in existing ornamental patterns is accepted, and missing members may be replaced in a way that preserves the historic appearance (1203.10.2).');
  hf('hf-1203-11', '1203.11', 'Historic: exit signs', all3([his, tri(i.exitSignDamagesHistoric)]), 'Where an exit sign or egress path marking location would damage the historic character, alternative exit signs are permitted with the code official\'s approval. They identify the exits and egress path.');
  const hCan = tri(i.historicCannotConformHazard);
  hf('hf-1203-12', '1203.12', 'Historic: automatic fire-extinguishing systems', all3([his, hCan]), 'A historic building that cannot be made to conform to the IBC construction requirements for its occupancy or use and that is a distinct fire hazard is deemed compliant if it has an approved automatic fire-extinguishing system. Exception: where the code official approves an alternative life-safety system.', {exemptWhen: tri(i.altLifeSafetyApproved), exceptions: [ex('Alternative life-safety system approved by the code official', tri(i.altLifeSafetyApproved))]});

  const historicProvisions = [];
  const hp = (id, section, title, detail) => historicProvisions.push({id, section, title, status: st(all3([his, coo.applies])), detail});
  hp('hi-1204-2', '1204.2', 'Historic change of occupancy: building area', 'Allowable floor area may exceed the IBC Chapter 5 areas by 20 percent. A permitted modification, not a requirement.');
  hp('hi-1204-3', '1204.3', 'Historic change of occupancy: location on property', 'For a change to a higher-hazard category under 1011.7, alternative methods may be used for fire-resistance and exterior opening protectives (must comply with 1201.2). A permitted modification.');
  hp('hi-1204-4', '1204.4', 'Historic change of occupancy: occupancy separation', 'Required 1-hour occupancy separations may be omitted if the building has an approved automatic sprinkler system throughout. A permitted modification.');
  hp('hi-1204-5', '1204.5', 'Historic change of occupancy: roof covering', 'A Class C roof covering (ASTM E108 or UL 790) is permitted where fire-retardant roofing is required, for any occupancy. A permitted modification.');
  hp('hi-1204-6', '1204.6', 'Historic change of occupancy: means of egress', 'Existing door openings and corridor or stairway widths below those accepted for nonhistoric buildings may be approved if the code official finds enough width and height for a person to pass and exit capacity suits the occupant load, or if approved operational controls limit occupancy. A permitted modification.');

  l2('l2-gravity', '805.2', 'Level 2: existing gravity load-carrying elements', all3([l2plus, any3([tri(i.loadIncrease5), tri(i.capacityDecrease)])]), 'An existing element whose design dead, live or snow load (with drift) rises more than 5 percent is replaced or altered to carry IBC gravity loads for new structures; an element whose capacity is reduced is shown to resist the applicable loads. The exceptions were seen only in part; read the section.', {exceptions: [{text: 'Exceptions to 805.2, read the section', state: 'REVIEW'}]});

  const t1 = num(i.repairLateralLossPct) == null ? null : num(i.repairLateralLossPct) > 33;
  const gT = num(i.repairGravityTribPct), gL = num(i.repairGravityLossPct), gR = num(i.repairGravityRemainPct);
  const t2 = gT == null || gL == null || gR == null ? null : (gT > 30 && gL > 20 && gR < 75);
  const sT = num(i.repairSnowTribPct), sL = num(i.repairSnowLossPct), sR = num(i.repairSnowRemainPct);
  const t3 = sT == null || sL == null || sR == null ? null : (sT > 30 && sL > 20 && sR < 75);
  const ssdTests = [t1, t2, t3];
  const ssdCalc = ssdTests.includes(true) ? true : ssdTests.every(x => x === false) ? false : null;
  const ssd = ssdCalc != null ? ssdCalc : tri(i.substantialStructuralDamage);
  // Sections 1201, 1202, 1203.2, 1204.7 to 1204.14, 1205 and 1206 (Historic buildings), from ICC screenshots.
  hf('hf-1201-2', '1201.2', 'Historic: report', his, 'A historic building undergoing alteration or change of occupancy is investigated and evaluated. If it is meant to meet this chapter, a written report by a registered design professional is filed with the code official where the code official finds one necessary. It identifies each safety feature in compliance and where compliance with other chapters would damage contributing historic features. For Seismic Design Category D, E or F it includes a structural evaluation of the vertical and horizontal lateral force-resisting elements. It also describes each noncompliant feature and shows how the intent is met with an equivalent level of safety.', {req: true});
  hf('hf-1201-3', '1201.3', 'Historic: special occupancy exceptions, museums', all3([his, tri(i.historicSection1201)]), 'Where a Group R-3 building is used for Group A, B or M purposes such as museum tours, exhibits and public assembly, or for a museum under 3,000 sq ft, the code official may determine the occupancy is Group B where life safety conditions are shown under 1201.2. Adequate egress is provided, including a means of holding doors open, a limit on occupant load to the egress capacity, a limit on occupancy of certain areas or floors, or supervision by a person knowledgeable in emergency exiting.');
  hf('hf-1201-4', '1201.4', 'Historic: flood hazard areas', all3([his, tri(i.floodSubstantial)]), 'If all proposed work (repairs, work required by a change of occupancy, and alterations) is a substantial improvement in a flood hazard area, the building complies with IBC Section 1612 or IRC Section R322. Exception: if the building will still be a historic building after the work, it is not a substantial improvement.', {exemptWhen: tri(i.historicStaysHistoric), exceptions: [ex('Still a historic building after the work', tri(i.historicStaysHistoric))]});
  hf('hf-1201-5', '1201.5', 'Historic: unsafe conditions', all3([his, tri(i.unsafeConditions)]), 'Conditions the code official finds unsafe are remedied. Work is not required beyond what remedies the unsafe conditions.', {req: true});
  hf('hf-1202-1', '1202.1', 'Historic repairs: materials', his, 'Repairs may use original or like materials and original methods of construction, subject to this chapter. Hazardous materials such as asbestos and lead-based paint are not used where the code for new construction would not permit them in a similar occupancy, purpose and location.', {req: true});
  hf('hf-1202-2', '1202.2', 'Historic repairs: replacement', all3([his, tri(i.replacementGlazingHazardous)]), 'Replacing existing or missing features with original materials is permitted, and partial replacement for repairs that match the original configuration, height and size. Replacement glazing in hazardous locations meets the safety glazing rules of IBC Chapter 24. Exception: glass block walls, louvered windows and jalousies repaired with like materials.');
  hf('hf-1203-2', '1203.2', 'Historic: general (automatic fire-extinguishing system)', all3([his, hCan]), 'A historic building that does not conform to the construction requirements of this code for its occupancy or use and is a distinct fire hazard gets an approved automatic fire-extinguishing system where the code official finds it appropriate. The sprinkler system is not used in place of, or as an alternative to, the required number of exits from any facility.', {req: true});
  hf('hf-1205-1', '1205.1', 'Historic structural: general', his, 'Historic buildings meet the structural provisions for the work as classified in Chapter 6. Exceptions: the code official may accept existing floors and live loads and approve operational controls that limit live load on any floor; and repair of substantial structural damage need not meet 405.2.3 and 405.2.4 and is repaired under 405.2.1.', {exceptions: [ex('Repair of substantial structural damage (405.2.1 only)', ssd)], req: true});
  hf('hf-1205-2', '1205.2', 'Historic structural: dangerous conditions', all3([his, tri(i.unsafeConditions)]), 'Conditions the code official finds dangerous are remedied. Work is not required beyond what remedies the dangerous condition.', {req: true});
  hf('hf-1206-1', '1206.1', 'Historic: relocated buildings', all3([his, tri(i.historicRelocated)]), 'Foundations of relocated historic buildings and structures meet the IBC. A relocated historic building is otherwise still treated as a historic building under this code. It is sited so exterior wall and opening requirements meet the IBC or the compliance alternatives of this code.', {req: true});
  hp('hi-1204-7', '1204.7', 'Historic change of occupancy: door swing', 'Where approved, existing front doors need not swing in the direction of exit travel if other approved exits with enough capacity serve the total occupant load. A permitted modification.');
  hp('hi-1204-8', '1204.8', 'Historic change of occupancy: transoms', 'In corridor walls required to be fire-resistance rated, existing transoms may stay if fixed closed, with fixed wired glass in a steel frame or other approved glazing on one side. Exception: transoms meeting 1203.4 are accepted. A permitted modification.');
  hp('hi-1204-9', '1204.9', 'Historic change of occupancy: interior finishes', 'Where interior finishes must meet the IBC 803.1 fire tests, existing nonconforming materials may be surfaced with an approved fire-retardant coating, shown by testing on the same (or a similar) material. Exception: no coating is needed where the building is sprinklered throughout and the materials can be shown to be historic. A permitted modification.');
  hp('hi-1204-10', '1204.10', 'Historic change of occupancy: one-hour assemblies', 'Required 1-hour fire-resistance-rated construction need not be provided, regardless of construction or occupancy, where the existing wall and ceiling finish is wood lath and plaster. A permitted modification.');
  hp('hi-1204-11', '1204.11', 'Historic change of occupancy: stairways and guards', 'Existing stairways meet these provisions, and the code official grants alternatives that meet the intent. Existing stairways also meet Section 1203. Exception: for buildings under 3,000 sq ft, existing conditions may remain at all stairways and guards.');
  hp('hi-1204-12', '1204.12', 'Historic change of occupancy: exit signs', 'The code official may accept alternative exit sign locations where normal locations would damage historic character. Signs identify the exits and exit path. A permitted modification.');
  hp('hi-1204-13', '1204.13', 'Historic change of occupancy: exit stair live load', 'Existing historic stairways in buildings changed to Group R-1 or R-2 are accepted where shown to support a 75 psf live load.');
  hp('hi-1204-14', '1204.14', 'Historic change of occupancy: natural light', 'Where the code official finds that meeting the IBC 1010.1 natural light rule would lose historic character or materials, the existing level of natural light is acceptable. A permitted modification.');

  // Chapter 9 (Level 3 alterations), partly loaded
  const levelProvisions = [];
  const l3 = (id, section, title, t, detail, extra = {}) => levelProvisions.push({id, section, title, status: st(t), detail, ...extra});
  const lv3 = cl.alteration === false ? false : cl.alteration === null ? null : P.every(l => l === 3) ? true : !P.includes(3) ? false : null;
  l3('l3-egress', '905.1', 'Level 3: means of egress', lv3, 'Means of egress comply with Section 804 (Chapter 8, partly loaded) except as 905.2 and 905.3 require.');
  l3('l3-lighting', '905.2', 'Level 3: egress lighting', lv3, 'Means of egress from the highest work area floor to the floor of exit discharge has artificial lighting in the exit enclosure per the IBC.');
  l3('l3-signs', '905.3', 'Level 3: exit signs', lv3, 'Means of egress from the highest work area floor to the floor of exit discharge has exit signs per the IBC.');
  l3('l3-twoway', '905.4', 'Level 3: two-way communication (new in 2021)', all3([lv3, tri(i.elevatorService)]), 'In buildings with elevator service, provide a two-way communication system where IBC 1009.8 requires it (that IBC test is not evaluated).');
  const gAlt = num(i.gravityAlteredAreaSf), gTot = num(i.totalFloorRoofAreaSf);
  const ssCalc = gAlt == null || gTot == null || gTot <= 0 ? null : gAlt / gTot * 100 > 30;
  const ss = ssCalc != null ? ssCalc : tri(i.substantialStructural);
  const sdcV = i.sdc == null || i.sdc === '' ? null : String(i.sdc), sdcN = sdcV == null ? null : 'ABCDEF'.indexOf(sdcV);
  const sdcGE = k => sdcN == null || sdcN < 0 ? null : sdcN >= 'ABCDEF'.indexOf(k);
  const evalOk = tri(i.structEvalDemonstrates);
  const lateralEx = any3([tri(i.groupRSmallLightFrame), tri(i.lowestStoryOnly)]);
  const lat = all3([lv3, ss]);
  l3('l3-lateral', '906.2', 'Level 3: lateral load-resisting system', lateralEx === true && lat === true ? false : lat, 'With a substantial structural alteration, the lateral system of the altered building is shown to satisfy IBC 1609 and 1613; reduced seismic forces are permitted. Exceptions: Group R with five or fewer dwelling or sleeping units used solely for residential purposes that are altered by conventional light-frame IBC methods or the IRC; or where the alteration involves only the lowest story, in which case only the lateral components in and below that story need comply.',
    {exceptions: [ex('Group R, five or fewer units, conventional light-frame or IRC', tri(i.groupRSmallLightFrame)), ex('Only the lowest story altered (components in and below it comply)', tri(i.lowestStoryOnly))]});
  if (lateralEx === true && lat === true) levelProvisions[levelProvisions.length - 1].status = 'EXEMPT';
  const lx = (id, section, title, t, detail, extra = {}) => { const {exemptWhen, ...rest} = extra; let status = st(t); if (status === 'TRIGGERED' && exemptWhen === true) status = 'EXEMPT'; levelProvisions.push({id, section, title, status, detail, ...rest}); };
  lx('l3-906-3', '906.3', 'Level 3: Seismic Design Category F', all3([lv3, sdcGE('F')]), 'In Seismic Design Category F, the structure of the altered building meets IBC Sections 1609 and 1613. Reduced seismic forces are permitted.');
  lx('l3-906-4', '906.4', 'Level 3: anchorage for concrete and masonry buildings', all3([lv3, sdcGE('D'), tri(i.concreteMasonryFlexibleDiaphragm)]), 'In Seismic Design Category D, E or F with concrete or reinforced masonry walls and a flexible roof diaphragm, the work includes wall anchors at the roof line of all subject buildings and at the floor lines of unreinforced masonry buildings, unless an evaluation demonstrates that existing wall anchorage complies. Reduced seismic forces are permitted.', {exemptWhen: evalOk, exceptions: [ex('Evaluation demonstrates compliance of existing wall anchorage', evalOk)]});
  lx('l3-906-5', '906.5', 'Level 3: anchorage for unreinforced masonry walls', all3([lv3, sdcGE('C'), tri(i.urmBearingWalls)]), 'In Seismic Design Category C, D, E or F with unreinforced masonry bearing walls, the work includes wall anchors at the roof line, unless an evaluation demonstrates that existing wall anchorage complies. Reduced seismic forces are permitted.', {exemptWhen: evalOk, exceptions: [ex('Evaluation demonstrates compliance of existing wall anchorage', evalOk)]});
  lx('l3-906-6', '906.6', 'Level 3: bracing for unreinforced masonry parapets', all3([lv3, sdcGE('C'), tri(i.urmParapets)]), 'Unreinforced masonry parapets in buildings in Seismic Design Category C, D, E or F get bracing as needed to resist the reduced IBC-level seismic forces per Section 304.3, unless an evaluation demonstrates compliance. Reduced seismic forces are permitted.', {exemptWhen: evalOk, exceptions: [ex('Evaluation demonstrates compliance', evalOk)]});
  lx('l3-906-7', '906.7', 'Level 3: anchorage of unreinforced masonry partitions', all3([lv3, sdcGE('C'), tri(i.urmPartitions)]), 'In Seismic Design Category C, D, E or F, unreinforced masonry partitions and nonstructural walls in the work area and next to egress paths from it are anchored, removed or altered to resist out-of-plane seismic forces, unless an evaluation demonstrates compliance. Reduced seismic forces are permitted.', {exemptWhen: evalOk, exceptions: [ex('Evaluation demonstrates compliance', evalOk)]});
  lx('l3-907-1', '907.1', 'Level 3: energy conservation', lv3, 'Level 3 alterations do not require the entire building to comply with the IECC or IRC energy requirements. The alterations themselves conform to the IECC or IRC energy requirements as they relate to new construction only.');
  for (const p of provisions) if (p.forceStatus && coo.applies !== false) p.status = p.forceStatus;
  for (const p of provisions) {
    if (!(p.section.startsWith('1011') || p.id === 'routes') || coo.applies === false) continue;
    if (g1011 === false) { p.status = 'NOT_TRIGGERED'; p.detail = 'No change of classification and no different Chapter 9 threshold, so Section 1011 is not reached (1001.2.1 sends this work to Sections 1002 to 1010). ' + p.detail; delete p.exceptions; }
    else if (g1011 === null) p.conditional = true;
  }
  const lvx = (id, section, title, t, detail, extra = {}) => { const {exemptWhen, ...rest} = extra; let status = st(t); if (status === 'TRIGGERED' && exemptWhen === true) status = 'EXEMPT'; levelProvisions.push({id, section, title, status, detail, ...rest}); };
  const bsteam = num(i.boilerSteamPsi), bhw = num(i.boilerHotWaterPsi), bbtu = num(i.boilerBtuh);
  const bEx = any3([bsteam == null ? null : bsteam <= 15, bhw == null ? null : bhw <= 170, bbtu == null ? null : bbtu <= 400000, tri(i.boilerRoomSprinklered)]);
  const grp9 = og8 == null ? null : ['A-1','A-2','A-3','A-4','A-5','B','E','F-1','H','I-1','I-3','I-4','M','R-1','R-2','R-4-C1','R-4-C2','S-1','S-2'].includes(og8);
  const upl = num(i.upholsteredAreaSf), uplLimit = og8 === 'F-1' ? 2500 : og8 === 'M' ? 5000 : og8 === 'S-1' ? 2500 : null;
  lvx('l3-901-2', '901.2', 'Level 3: also meets Chapters 7 and 8', lv3, 'Level 3 work meets this chapter and all of Chapters 7 and 8. Sections 802, 803, 804 and 805 apply in all work areas whether or not they include exits or corridors shared by more than one tenant, and regardless of occupant load. Exception: space reconfiguration affecting exits or shared egress access that results only from accessibility compliance under 306.7.1.');
  lvx('l3-902-1-1', '902.1.1', 'Level 3: high-rise recirculating air', all3([lv3, hr8, tri(i.recircCfmOver15000)]), 'In a building with occupied floors over 75 ft above the lowest fire department vehicle access, a recirculating air or exhaust system over 15,000 cfm serving a floor has approved smoke and heat detection per the IMC.');
  lvx('l3-902-1-2', '902.1.2', 'Level 3: high-rise elevators', all3([lv3, hr8, tri(i.elevatorService)]), 'In a high-rise with a public elevator serving the work area, existing elevators with travel of 25 ft or more above or below the main floor and intended for emergency personnel have emergency operation per ASME A17.3, and new elevators have Phase I and Phase II operation per ASME A17.1/CSA B44.1.');
  lvx('l3-902-2', '902.2', 'Level 3: boiler and furnace rooms', all3([lv3, og8 == null ? null : ['I-1','I-2','I-4','R-1','R-2','R-4-C1','R-4-C2'].includes(og8), tri(i.boilerRoom)]), 'Boiler and furnace rooms in or next to Groups I-1, I-2, I-4, R-1, R-2 and R-4 are enclosed with 1-hour construction. Exceptions: steam boilers up to 15 psig; hot-water boilers up to 170 psig; equipment up to 400,000 Btu/h input; sprinklered furnace rooms.', {exemptWhen: bEx, exceptions: [ex('Steam 15 psig or less, hot water 170 psig or less, 400,000 Btu/h or less, or sprinklered furnace room', bEx)]});
  lvx('l3-903-1', '903.1', 'Level 3: existing stairway enclosure', all3([lv3, tri(i.existingStairway)]), 'Existing stairways that are part of the means of egress are enclosed per 802.2.1 from the highest work-area floor down to and including the level of exit discharge and all floors below.');
  lvx('l3-903-2', '903.2', 'Level 3: Group R-3 fire partitions', all3([lv3, og8 == null ? null : og8 === 'R-3', tri(i.dwellingWallsDiscontinuous)]), 'Walls separating dwelling units in Group R-3 or townhouses that are not continuous from foundation to underside of roof sheathing are made continuous for fire separation, from the work area side. Exception: where wall or ceiling finishes that expose the structure are not removed, walls need not be continuous through concealed floor spaces.', {exemptWhen: tri(i.finishesRemoved) === false ? true : undefined, exceptions: [ex('Finishes not removed', tri(i.finishesRemoved) == null ? null : !tri(i.finishesRemoved))]});
  lvx('l3-903-3', '903.3', 'Level 3: interior finish in exits', lv3, 'Interior finish in exits serving the work area meets 802.4 from the highest floor with a work area to the floor of exit discharge.');
  lvx('l3-903-4', '903.4', 'Level 3: Group E classroom acoustics', all3([lv3, og8 == null ? null : og8 === 'E', tri(i.classroomsUnder20000cf)]), 'In Group E, classrooms of 20,000 cu ft (565 m3) or less provide enhanced classroom acoustics meeting the reverberation time in Section 808 of ICC A117.1.');
  lvx('l3-904-1-1', '904.1.1', 'Level 3: sprinklers in high-rise work areas', all3([lv3, hr8, wat]), 'In a high-rise work area, sprinklers are provided where the building has sufficient municipal water for design and installation.');
  lvx('l3-904-1-2', '904.1.2', 'Level 3: rubbish and linen chutes', all3([lv3, tri(i.ruChutes), ibcS]), 'Rubbish and linen chutes in the work area get sprinklers or an approved automatic fire-extinguishing system where the IBC requires it for new construction.');
  lvx('l3-904-1-3', '904.1.3', 'Level 3: upholstered furniture and mattresses', all3([lv3, uplLimit == null ? (og8 == null ? null : false) : upl == null ? null : upl > uplLimit]), 'Sprinklers per the IBC where Group F-1 manufacturing exceeds 2,500 sq ft, Group M display or sale exceeds 5,000 sq ft, or Group S-1 storage exceeds 2,500 sq ft of upholstered furniture or mattresses.');
  lvx('l3-904-1-4', '904.1.4', 'Level 3: sprinklers in listed groups', all3([lv3, grp9, ibcS, wat]), 'In Groups A, B, E, F-1, H, I-1, I-3, I-4, M, R-1, R-2, R-4, S-1 and S-2, sprinklers are provided in the work area where the IBC requires them for new construction and municipal water is sufficient. Exception: where water is insufficient, automatic smoke detection throughout occupiable spaces (except sleeping or dwelling units) activating occupant notification per IBC 907.4, 907.5 and 907.6.', {exceptions: [ex('Water insufficient, smoke detection used instead', wat == null ? null : !wat)]});
  lvx('l3-904-1-5', '904.1.5', 'Level 3: Group I-2 sprinklers', all3([lv3, g2]), 'Group I-2 Condition 1: sprinklers throughout the work area. Condition 2: throughout the work area if it is 50 percent or less of the smoke compartment, or throughout the smoke compartment if over 50 percent.' + (sc == null ? '' : sc > 50 ? ' With the percentage given, the whole smoke compartment is sprinklered.' : ' With the percentage given, the work area is sprinklered.'));
  lvx('l3-904-1-6', '904.1.6', 'Level 3: windowless stories', all3([lv3, tri(i.windowlessStory), ibcS, wat]), 'Work in a windowless story is sprinklered where the IBC would require sprinklers for new construction and municipal water is sufficient.');
  lvx('l3-904-1-7', '904.1.7', 'Level 3: other IBC 903.2.11.6 areas', all3([lv3, tri(i.table90321), ibcS, wat]), 'Areas listed in IBC Table 903.2.11.6 are sprinklered where the IBC requires it for new construction and municipal water is sufficient.');
  lvx('l3-904-2-1', '904.2.1', 'Level 3: manual fire alarm', all3([lv3, tri(i.ibcRequiresAlarm)]), 'Where the IBC requires a manual system, it is provided throughout the work area and notification appliances on those floors activate as the IBC requires. Exceptions: no appliances in tenant spaces outside the work area; visual appliances not required unless an existing system is upgraded or replaced or a new system is installed.');
  lvx('l3-904-2-2', '904.2.2', 'Level 3: automatic fire detection', all3([lv3, tri(i.ibcRequiresAutoDetect)]), 'Where the IBC requires automatic detection for new buildings, it is provided throughout the work area.');
  const notes = [];
  if (ng === 'H') notes.push('New Group H: classify the hazard with the H-Class Assigner; Table 1011 puts H at category 1 in every table.');
  if (cl.check) notes.push(cl.check);
  notes.push('Section 301.3: choose one compliance method only: prescriptive (Chapter 5, with the IFC), work area (Chapters 6 to 12) or performance (Chapter 13). They cannot be combined. This screener follows the work area method.');
  const levelText = alt === false ? 'No alteration entered.' : alt === null ? 'Alteration not entered.' : cl.level ? `Level ${cl.level} alteration.` : `Level ${P.join(' or ')}; more facts needed.`;

  // Chapter 4 (Repairs), from ICC screenshots. Repairs to historic buildings only comply with Chapter 12 (401.1).
  const repairProvisions = [];
  const rpv = (id, section, title, t, detail, extra = {}) => { const {exemptWhen, ...rest} = extra; let status = st(t); if (status === 'TRIGGERED' && exemptWhen === true) status = 'EXEMPT'; repairProvisions.push({id, section, title, status, detail, ...rest}); };
  const rp = all3([rep, not3(his)]);
  const dmg = tri(i.structuralDamageRepair);
  const sdcLow = sdcGE('D') == null ? null : !sdcGE('D');
  const eqEx = [ex('SDC A, B or C and the damage was not caused by earthquake', all3([sdcLow, not3(tri(i.damageFromEarthquake))])), ex('One- or two-family dwelling', oneTwo)];
  const eqExempt = any3([all3([sdcLow, not3(tri(i.damageFromEarthquake))]), oneTwo]);
  rpv('rp-401-1', '401.1', 'Repairs: scope', rp, 'Repairs meet this chapter. Repairs to historic buildings only meet Chapter 12.');
  rpv('rp-401-1-1', '401.1.1', 'Repairs: bleachers and seating', all3([rp, tri(i.repairBleachers)]), 'Repairs to existing bleachers, grandstands and folding and telescopic seating meet ICC 300.');
  rpv('rp-401-2', '401.2', 'Repairs: compliance', rp, 'The work does not make the building less complying than it was before the repair.');
  rpv('rp-401-3', '401.3', 'Repairs: flood hazard areas', all3([rp, tri(i.floodSubstantial)]), 'In flood hazard areas, repairs that are a substantial improvement require the building to meet IBC Section 1612 or IRC Section R322.');
  rpv('rp-402-1', '402.1', 'Repairs: glazing in hazardous locations', all3([rp, tri(i.replacementGlazingHazardous)]), 'Replacement glazing in hazardous locations meets the safety glazing rules of the IBC or IRC as applicable. Exception: glass block walls, louvered windows and jalousies repaired with like materials.');
  rpv('rp-403-1', '403.1', 'Repairs: fire protection', rp, 'Repairs maintain the level of fire protection provided.');
  rpv('rp-404-1', '404.1', 'Repairs: means of egress', rp, 'Repairs maintain the level of protection provided for the means of egress.');
  rpv('rp-405-1', '405.1', 'Repairs: structural, general', all3([rp, dmg]), 'Structural repairs meet Section 405 and Section 401.2.');
  rpv('rp-405-2-1', '405.2.1', 'Repairs: less than substantial structural damage', all3([rp, dmg, not3(ssd)]), 'Unless Section 405 says otherwise, for damage less than substantial structural damage, the damaged elements may be restored to their predamage condition.');
  rpv('rp-405-2-1-1', '405.2.1.1', 'Repairs: snow damage', all3([rp, dmg, tri(i.damageFromSnow)]), 'Structural components damaged by or related to snow load effects are repaired, replaced or altered to meet IBC Section 1608.');
  rpv('rp-405-2-2', '405.2.2', 'Repairs: disproportionate earthquake damage', all3([rp, dmg, sdcGE('D'), tri(i.disproportionateEq)]), 'A building in SDC D, E or F with disproportionate earthquake damage is subject to the requirements for substantial structural damage to vertical elements of the lateral force-resisting system (405.2.3).');
  const lateralSSD = any3([t1, all3([sdcGE('D'), tri(i.disproportionateEq)])]);
  rpv('rp-405-2-3', '405.2.3', 'Repairs: substantial structural damage to lateral force-resisting vertical elements', all3([rp, dmg, lateralSSD]), 'The building is evaluated under 405.2.3.1 by a registered design professional (IBC load combinations with wind or earthquake effects, reduced seismic forces), with findings submitted to the code official. If the predamage building complies, the damaged elements may be restored to predamage condition (405.2.3.2). If not, the building is retrofitted to the IBC wind loads, or the building code at original construction for wind unless the damage was caused by wind, and seismic loads at original construction but not less than the reduced seismic forces (405.2.3.3). Exceptions: SDC A, B or C where the damage was not caused by earthquake; one- and two-family dwellings.', {exemptWhen: eqExempt, exceptions: eqEx});
  rpv('rp-405-2-3-3', '405.2.3.3', 'Repairs: retrofit where evaluation does not show compliance', all3([rp, dmg, lateralSSD, not3(tri(i.evalEstablishesCompliance)), not3(eqExempt)]), 'If the evaluation does not establish that the predamage building complies, the building is retrofitted under this section.');
  rpv('rp-405-2-4', '405.2.4', 'Repairs: substantial structural damage to gravity load-carrying components', all3([rp, dmg, t2]), 'Gravity components with substantial structural damage are rehabilitated to meet the IBC dead, live and snow load provisions. Undamaged gravity components that receive loads from rehabilitated components are also rehabilitated if required to meet the design loads of the rehabilitation design.');
  rpv('rp-405-2-4-1', '405.2.4.1', 'Repairs: lateral elements after gravity damage from wind or seismic', all3([rp, dmg, t2, tri(i.damageFromWindSeismic)]), 'Regardless of the level of damage to the vertical lateral elements, if substantial structural damage to gravity components was caused primarily by wind or seismic effects, the building is evaluated under 405.2.3.1 and, if noncompliant, retrofitted under 405.2.3.3. Exceptions: SDC A, B or C where the damage was not caused by earthquake; one- and two-family dwellings.', {exemptWhen: eqExempt, exceptions: eqEx});
  rpv('rp-405-2-5', '405.2.5', 'Repairs: substantial structural damage to snow load-carrying components', all3([rp, dmg, t3, tri(i.damageFromSnow)]), 'Where substantial structural damage to snow-carrying components is caused by or related to snow load effects, components required to carry snow loads on roof framing of similar construction are repaired, replaced or retrofitted to meet IBC Section 1608.');
  rpv('rp-405-2-6', '405.2.6', 'Repairs: flood hazard areas', all3([rp, tri(i.repairFloodSubstantialDamage)]), 'In flood hazard areas, buildings that sustained substantial damage are brought into compliance with IBC Section 1612 or IRC Section R322 as applicable.');
  rpv('rp-406-1', '406.1', 'Repairs: electrical, materials', rp, 'Existing electrical wiring and equipment undergoing repair may be repaired or replaced with like material.');
  rpv('rp-406-1-1', '406.1.1', 'Repairs: receptacles', all3([rp, tri(i.repairReceptacles)]), 'Replacement of electrical receptacles meets the applicable requirements of Section 406.4(D) of NFPA 70.');
  rpv('rp-406-1-2', '406.1.2', 'Repairs: plug fuses', all3([rp, tri(i.repairPlugFuses)]), 'Edison-base plug fuses are used for replacements only where there is no evidence of overfusing or tampering, per Section 240.51(B) of NFPA 70.');
  rpv('rp-406-1-3', '406.1.3', 'Repairs: nongrounding-type receptacles', all3([rp, tri(i.repairNongrounding)]), 'For replacing nongrounding-type receptacles with grounding-type, and for branch circuits without an equipment grounding conductor, the grounding conductor of a grounding-type receptacle outlet may be grounded to any accessible point on the grounding electrode system or grounding electrode conductor per Section 250.130(C) of NFPA 70.');
  rpv('rp-406-1-4', '406.1.4', 'Repairs: health care facilities (electrical)', all3([rp, tri(i.repairHealthCare)]), 'Electrical system repairs in Group I-2, ambulatory care facilities and outpatient clinics meet NFPA 99 requirements for repairs.');
  rpv('rp-406-1-5', '406.1.5', 'Repairs: grounding of appliances', all3([rp, tri(i.repairApplianceFrames)]), 'Frames of electric ranges, wall-mounted ovens, counter-mounted cooking units, clothes dryers and outlet or junction boxes that are part of the existing branch circuit may be grounded to the grounded circuit conductor per Section 250.140 of NFPA 70. This is a permitted method, not a requirement.');
  rpv('rp-407-1', '407.1', 'Repairs: mechanical', rp, 'Existing mechanical systems undergoing repair do not make the building less complying than before the damage occurred.');
  rpv('rp-407-2', '407.2', 'Repairs: mechanical draft for manually fired appliances and fireplaces', all3([rp, tri(i.repairMechDraft)]), 'A mechanical draft system is permitted if: the device is listed and installed per the manufacturer; a device gives visible and audible warning on failure of the draft device or loss of electrical power while it is on, with battery backup if it takes power from building wiring; and a smoke detector is installed in the room with the appliance or fireplace, with battery backup if it takes power from building wiring.');
  rpv('rp-408-1', '408.1', 'Repairs: plumbing materials', rp, 'Plumbing materials and supplies prohibited by the International Plumbing Code are not used for repairs.');
  rpv('rp-408-2', '408.2', 'Repairs: water closet replacement', all3([rp, tri(i.repairWaterClosets)]), 'Replaced water closets use a maximum of 1.6 gallons (6 L) per flushing cycle. Exception: blowout-design water closets (3.5 gallons, 13 L, per cycle).', {exemptWhen: tri(i.repairWCBlowout), exceptions: [ex('Blowout-design water closets', tri(i.repairWCBlowout))]});
  rpv('rp-408-3', '408.3', 'Repairs: health care facilities (medical gas)', all3([rp, tri(i.repairHealthCare)]), 'Medical gas system repairs in Group I-2, ambulatory care facilities and outpatient clinics meet NFPA 99 requirements for repairs.');

  return {edition: EDITION, errors, classification: {...cl, text: levelText}, changeOfOccupancy: coo, hazard: {...hz}, chapters, provisions, level1Provisions, level2Provisions, additionProvisions, historicProvisions, historicFireProvisions, repairProvisions, levelProvisions, notes, notEvaluated: NOT_EVALUATED};
}

export const EXAMPLE_INPUT = {edition: EDITION, alteration: true, levelTwoWork: true, levelTwoOnlyNonfixed: false, addition: false, repair: false, historic: false,
  workAreaSf: 8000, buildingAreaSf: 12000, oldGroup: 'B', newGroup: 'A-2', purposeChange: true, useChange: false, codeRequiresGreater: true, differentThreshold: false,
  ch9SprinklerNew: true, ch9AlarmNew: true, existingAlarm: false, ircDwelling: false, ircTownhouse: false, stories: 2, occupantLoad: 320, sprinklered: false, highRisePriorPermit: false, lotLine3ft: false, chemWaste: false};
