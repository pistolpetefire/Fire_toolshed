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
  const cc = og && ng ? fam(og) !== fam(ng) : tri(i.classChange);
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

  for (const p of provisions) if (p.forceStatus && coo.applies !== false) p.status = p.forceStatus;
  const notes = [];
  if (ng === 'H') notes.push('New Group H: classify the hazard with the H-Class Assigner; Table 1011 puts H at category 1 in every table.');
  if (cl.check) notes.push(cl.check);
  const levelText = alt === false ? 'No alteration entered.' : alt === null ? 'Alteration not entered.' : cl.level ? `Level ${cl.level} alteration.` : `Level ${P.join(' or ')}; more facts needed.`;
  return {edition: EDITION, errors, classification: {...cl, text: levelText}, changeOfOccupancy: coo, hazard: {...hz}, chapters, provisions, notes, notEvaluated: NOT_EVALUATED};
}

export const EXAMPLE_INPUT = {edition: EDITION, alteration: true, levelTwoWork: true, levelTwoOnlyNonfixed: false, addition: false, repair: false, historic: false,
  workAreaSf: 8000, buildingAreaSf: 12000, oldGroup: 'B', newGroup: 'A-2', purposeChange: true, useChange: false, codeRequiresGreater: true, differentThreshold: false,
  ch9SprinklerNew: true, ch9AlarmNew: true, existingAlarm: false, ircDwelling: false, ircTownhouse: false, stories: 2, occupantLoad: 320, sprinklered: false, highRisePriorPermit: false, lotLine3ft: false, chemWaste: false};
