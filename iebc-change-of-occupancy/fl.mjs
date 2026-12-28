// Florida Building Code, Existing Building layer for the screener: 8th Edition (2023, built on the 2021 IEBC) and 9th Edition (2026, built on the 2024 IEBC).
// Sources: FBC-EB 9th Edition Chapters 4, 7, 8, 9, 10 and 11 read on codes.iccsafe.org (FLEBC2026V1.1, December 2026), and the Florida Building
// Commission's "Analysis of Changes, 9th Edition (2026) FBC Existing Building", which lists what changed from the 8th Edition. The 8th Edition
// result is the 9th Edition text with those listed changes taken back. Where the analysis does not give the 8th Edition text (the single-exit
// tables), the 8th Edition item says so on screen instead of guessing. Florida inserts accessibility sections, so section numbers shift from the
// model IEBC: Chapter 4 from 405 on, Chapter 7 from 705 on, Chapter 8 from 802 on, Chapter 10 from 1006 on.
// Chapter 12 (historic buildings), the Chapter 8 structural section and Section 906 are not loaded for Florida and are left off the Florida result.
// "detail" fields are short paraphrases, not code text.
export const CODES = {iebc: '2021 IEBC (model code)', fl8: 'FBC Existing Building, 8th Edition (2023)', fl9: 'FBC Existing Building, 9th Edition (2026)'};
const tri = v => v === true || v === 'yes' ? true : v === false || v === 'no' ? false : null;
const st = t => t === true ? 'TRIGGERED' : t === false ? 'NOT_TRIGGERED' : 'UNRESOLVED';
const all3 = a => a.includes(false) ? false : a.every(x => x === true) ? true : null;
const exs = (text, t) => ({text, state: t === true ? 'MET' : t === false ? 'NOT_MET' : t === 'REVIEW' ? 'REVIEW' : 'UNKNOWN'});

// Section number in the Florida code for a model 2021 IEBC section.
export function flSection(sec, ed) {
  return String(sec).replace(/\b(\d{3,4})((?:\.\d+)*)/g, (m, base, rest) => {
    const n = +base;
    if (n >= 1006 && n <= 1011) return (n + 1) + rest;                     // Chapter 10
    if (n >= 405 && n <= 408) return (n + 1) + rest;                       // Chapter 4
    if (n >= 705 && n <= 706) return (n + 1) + rest;                       // Chapter 7
    if (n >= 802 && n <= 804) return (n + 1) + rest;                       // Chapter 8 building elements, fire protection, egress
    if (n === 807 || n === 808) return (n + 2) + rest;                     // Chapter 8 mechanical, plumbing
    if (n === 902 && rest.startsWith('.2') && ed === 'fl9') return '902.4' + rest.slice(2); // 9th adds 902.2 and 902.3
    return m;
  });
}
// Level 2 egress: model 804.4 to 804.12 become 805.3 to 805.11.
const EGRESS = {'804.4': '805.3', '804.5': '805.4', '804.6': '805.5', '804.7': '805.6', '804.8': '805.7', '804.9': '805.8', '804.10': '805.9', '804.11': '805.10', '804.12': '805.11'};
// Level 2 fire protection inside 804.2: Florida has no separate I-2 section, so the subsections differ from the model.
const SPRINKLER = {'803.2.1': '804.2.1', '803.2.2': '804.2.2', '803.2.4': '804.2.3', '803.2.5': '804.2.5', '803.2.6': '804.2.4'};
const l2Section = (sec, ed) => {
  for (const [m, f] of Object.entries(SPRINKLER)) if (sec === m) return f;
  for (const [m, f] of Object.entries(EGRESS)) if (sec === m || sec.startsWith(m + '.')) return f + sec.slice(m.length);
  return flSection(sec, ed);
};
const tables = s => s.replace(/Sections 1002 to 1010\b/g, 'Sections 1002 to 1011').replace(/Tables? 1011\.(\d)/g, (m, d) => m.replace('1011.' + d, '1012.' + d)).replace(/Section 1011\b/g, 'Section 1012');

const HIDE = new Set(['l1-706-3-1', 'l1-707-1', 'l1-708-1', 'l2-gravity', 'l2-803-2-3', 'seismic', 'access-rc4', 'rp-405-2-1-1', 'rp-405-2-2', 'rp-405-2-5',
  'l3-lateral', 'l3-906-3', 'l3-906-4', 'l3-906-5', 'l3-906-6', 'l3-906-7']);
const HIDE9 = new Set(['rp-406-1-1', 'rp-406-1-2', 'rp-406-1-3']);

export function applyFlorida(out, i, ed) {
  const nine = ed === 'fl9';
  const lvl = out.classification || {};
  const P = lvl.possible || [];
  const alt = lvl.alteration;
  const l2plus = alt === false ? false : alt === null ? null : P.every(l => l >= 2) ? true : P.every(l => l === 1) ? false : null;
  const l3 = alt === false ? false : alt === null ? null : P.every(l => l === 3) ? true : !P.includes(3) ? false : null;
  const coo = out.changeOfOccupancy || {};
  const add = tri(i.addition), rep = tri(i.repair);
  const grpNew = i.newGroup || null, occ8 = i.occGroup || null;
  const keep = p => !HIDE.has(p.id) && !(nine && HIDE9.has(p.id));
  const set = (arr, id, f) => { const p = arr.find(x => x.id === id); if (p) f(p); };
  const coStatus = t => coo.applies === false ? 'NOT_TRIGGERED' : st(t);

  // ---- Chapter 10 ----
  const pr = out.provisions.filter(keep).map(p => ({...p, section: flSection(p.section, ed), detail: tables(p.detail)}));
  set(pr, 'sprinklers', p => {
    // 1012.2.1 has no IRC one- or two-family or townhouse exception in Florida.
    const t = all3([tri(i.ch9SprinklerNew), (coo.classChange === true || tri(i.differentThreshold) === true) ? true : (coo.classChange === false && tri(i.differentThreshold) === false) ? false : null]);
    p.status = coStatus(t); delete p.forceStatus;
    p.detail = 'Where the change of classification (or a different Chapter 9 threshold) makes the IBC require sprinklers for new construction, the area of the change is sprinklered per FBC-Building Chapter 9. Florida has no one- or two-family or townhouse exception here.';
    p.exceptions = nine ? [exs('1012.2.1.1: a nonrequired system may be removed with code official approval, plans and evaluation reports (three conditions)', 'REVIEW')] : [];
  });
  set(pr, 'live-loads', p => { p.section = '1007'; p.title = 'Structural: gravity loads'; p.detail = 'Structural elements carrying gravity loads from the changed area are checked; elements whose stress rises more than 5 percent meet FBC-Building gravity loads.'; });
  set(pr, 'snow-wind', p => { p.section = '1007'; p.title = 'Structural: wind loads (risk category)'; p.detail = 'Where the change moves the building to a higher risk category (FBC-Building Table 1604.5), the structure meets FBC-Building wind loads for the new category (Section 1620 in the High-Velocity Hurricane Zone). Florida has no snow or seismic provisions here.'; });
  set(pr, 'health-care', p => { if (nine) p.exceptions = [...(p.exceptions || []), exs('1002.3 exception 2: a Group I-1 smoke barrier is not required unless the change comes with a Level 3 alteration', 'REVIEW')]; });
  set(pr, 'egress-higher', p => { if (nine) p.detail += ' The 9th Edition adds exceptions for replacement stairs and for guards over 48 in. on occupiable roofs in Groups I-1 and I-2 (1012.5.1).'; });
  set(pr, 'ha-higher', p => {
    p.detail = p.detail.replace('sprinklered throughout per 903.3.1.1', 'sprinklered throughout per the Florida Fire Prevention Code');
    p.exceptions = [...(p.exceptions || []), exs('1012.6.1.1: horizontal assemblies may drop 1 hour where the Section 504 sprinkler height and story increases are not used', 'REVIEW'),
      ...(nine ? [exs('1012.6.1 exception 2 (new in the 9th): prior permit, 1 1/2-hour floors, Type IB required, no Group H, sprinklered per 903.3.1.1: Chapter 5 compliance not required', 'REVIEW')] : [])];
  });
  set(pr, 'ext-higher', p => { if (nine) p.detail += ' The 9th Edition also limits exterior wall opening areas per FBC-Building (1012.7.1).'; });
  set(pr, 'shafts', p => { if (nine) p.detail += ' 1012.8.2 exception 2 (9th): unenclosed stairs allowed where corridors are sprinklered per FBC-Building with a sprinkler above each corridor opening on the tenant side.'; });
  pr.push({id: 'fl-recovery', section: '1001.2.2', title: 'Recovery residence (Florida)', status: st(tri(i.recoveryResidence)), detail: 'A one- or two-family dwelling converted to a certified recovery residence (F.S. 397.311) is not a change of occupancy.', conditional: false});
  pr.push({id: 'fl-single-user', section: '1010.6', title: 'Single-user toilet facilities (Florida)', status: coStatus(true), detail: 'Single-user facilities may comply with Section 810.1.', conditional: coo.applies === null});
  out.provisions = pr;

  // ---- Chapter 8 (Level 2) ----
  const sharedT = tri(i.sharedExitsTenants);
  const l2 = out.level2Provisions.filter(keep).map(p => ({...p, section: l2Section(p.section, ed), detail: p.detail.replace(/\b(80[234](?:\.\d+)+)\b/g, m => l2Section(m, ed))}));
  for (const p of l2) {
    if (!p.id.startsWith('l2-') || !/^805\./.test(p.section)) continue;
    // 805.1: Level 2 egress rules apply where the work area has exits or corridors shared by more than one tenant; Level 3 removes that limit (901.2).
    if (l3 !== true && sharedT === false) p.status = 'NOT_TRIGGERED';
    else if (l3 !== true && sharedT === null && p.status === 'TRIGGERED') p.status = 'UNRESOLVED';
    p.detail += ' Florida 805.1: applies only where the work area has exits or corridors shared by more than one tenant (Level 3 removes the limit).';
  }
  set(l2, 'l2-single', p => {
    p.detail = nine
      ? 'A single exit is permitted only within Table 805.3.1.1(1) (R-2: basement through third story, including occupiable roofs over the first or second story, 4 dwelling units, 125 ft; fourth story and above not permitted) or Table 805.3.1.1(2) (first story: B and F-2 occupant load 49, S-2 35, 75 ft; second story: B, F-2 and S-2 35, 75 ft; third story and above not permitted; S-2 open parking garage 100 ft; B, F and S sprinklered per the Florida Fire Prevention Code 100 ft). The unit-level alternatives in 805.3.1.1 are listed, not computed.'
      : 'A single exit is permitted only within Tables 805.3.1.1(1) and (2). The 8th Edition table values are not loaded here; read the tables in the 8th Edition.';
    if (!nine) p.screenOnly = true;
  });
  set(l2, 'l2-swing', p => {
    p.status = st(all3([l2plus, num(i.egressDoorOL) == null ? null : (nine ? num(i.egressDoorOL) >= 50 : num(i.egressDoorOL) > 50)]));
    if (p.status !== 'NOT_TRIGGERED' && l3 !== true && sharedT === false) p.status = 'NOT_TRIGGERED';
    p.detail = p.detail.replace('serve an occupant load over 50', nine ? 'serve an occupant load of 50 or more (9th Edition)' : 'serve an occupant load over 50');
  });
  set(l2, 'l2-handrails', p => { if (nine) p.detail += ' 805.9.2 (9th): handrail extensions may be omitted where they would be a hazard because of the plan configuration.'; });
  set(l2, 'l2-guards', p => { if (nine) p.detail += ' 805.11.2 (9th): guards over 48 in. allowed on occupiable roofs in Groups I-1 and I-2 where clinical needs require restraint.'; });
  set(l2, 'l2-refuge', p => { if (nine) p.detail = p.detail.replace('B ambulatory care', 'ambulatory care facilities'); });
  set(l2, 'l2-803-2-2', p => {
    p.detail = 'In Groups A, B, E, F-1, H, I (all), M, R-1, R-2, R-4, S-1 and S-2, a work area that shares exits or corridors or serves an occupant load over 30 is sprinklered if FBC-Building would require sprinklers for new construction and the work area is over 50 percent of the floor. Exception: ' +
      (nine ? 'where the floor has no existing water supply with enough pressure and flow without a new supply, fire pump or riser, automatic smoke detection with occupant notification is used instead.' : 'where the water supply is not adequate without a new fire pump, automatic smoke detection with occupant notification is used instead.') +
      ' Mixed uses (804.2.2.1): 2-hour separation for Group H, 1-hour for others.';
    p.title = 'Level 2: sprinklers in listed groups (all Group I)';
  });
  set(l2, 'l2-803-2-6', p => { if (nine) p.detail = 'Sprinkler systems required by 804.2 are supervised per NFPA 72 and FBC-Building 903.4 (9th Edition wording).'; });
  set(l2, 'l2-803-4', p => { p.detail = 'Fire alarm and detection follow 804.4.1 to 804.4.3: Groups E, I-1, I-2, I-3, R-1, R-2 and R-4 per the Florida Fire Prevention Code; smoke alarms per the Florida Fire Prevention Code.' + (nine ? ' Installation follows this code, FBC-Building 907 and NFPA 72 (804.4.4, new in the 9th).' : ' Installation follows NFPA 72.'); });
  set(l2, 'l2-802-2-1', p => { p.detail += ' Florida 803.2.1 and 803.2.3 exceptions also accept compliance with the Florida Fire Prevention Code.'; });
  l2.push({id: 'fl-805-2', section: '805.2', title: 'Level 2: Florida egress alternatives', status: st(l2plus), detail: 'The egress rules need not be met where the work area and its egress comply with NFPA 101, or where the egress complied with the code in effect when built and is not a distinct hazard.', exceptions: [exs('Choose an alternative with the AHJ', 'REVIEW')]});
  if (nine) {
    l2.push({id: 'fl-805-13', section: '805.13', title: 'Level 2: stairways (new in the 9th)', status: st(l2plus), detail: 'FBC-Building 1011 need not be met where existing space and construction do not allow a reduced riser height or slope.'});
    l2.push({id: 'fl-805-14', section: '805.14', title: 'Level 2: escalators (new in the 9th)', status: st(all3([l2plus, tri(i.escalatorBelowGradeStation)])), detail: 'Existing and new escalators under 32 in. clear width are allowed in below-grade transportation stations.'});
  }
  out.level2Provisions = l2;

  // ---- Chapter 7 (Level 1) ----
  const l1 = out.level1Provisions.filter(keep).map(p => ({...p, section: flSection(p.section, ed)}));
  set(l1, 'l1-706-2', p => { p.detail += ' Florida 707.2 also excepts buildings under the FBC-Residential or conventional light-frame construction with a dead load increase of 5 percent or less; 707.1 sends High-Velocity Hurricane Zone work to FBC-Building 1512 to 1525.'; });
  set(l1, 'l1-706-3-2', p => {
    p.title = 'Level 1: roof diaphragm when the structural roof deck is removed';
    p.status = st(all3([l1Alt(alt), tri(i.roofDeckRemovedOver30), tri(i.vultOver115)]));
    p.detail = 'Where the structural roof deck is removed from more than 30 percent of the roof diaphragm and Vult is over 115 mph (Section 1620 in the High-Velocity Hurricane Zone), the diaphragm, its connections and the roof-to-wall connections are evaluated for FBC-Building wind loads. Exception: buildings permitted under the Florida Building Code.';
    p.exceptions = [exs('Building permitted under the Florida Building Code', tri(i.permittedUnderFbc))];
    if (p.status === 'TRIGGERED' && tri(i.permittedUnderFbc) === true) p.status = 'EXEMPT';
  });
  set(l1, 'l1-701-3', p => { if (nine) p.detail += ' 701.3 (9th): damaged exterior equipment is raised to the first-floor height or 4 ft above grade, whichever is higher, unless part of a substantial improvement.'; });
  l1.push({id: 'fl-703-2', section: '703.2', title: 'Level 1: smoke alarms (Florida)', status: st(all3([l1Alt(alt), tri(i.oneTwoFamilyOrTownhouse)])), detail: 'In one- and two-family dwellings and townhouses, battery smoke alarms installed or replaced use 10-year sealed batteries.'});
  l1.push({id: 'fl-707-4', section: '707.4 and 707.5', title: 'Level 1: replacement windows and doors (Florida)', status: st(all3([l1Alt(alt), tri(i.windowDoorReplacement)])), detail: 'Replacement windows and exterior doors meet FBC-Building wind loads and opening protection' + (nine ? ', with flashing per FBC-Building Chapter 14 or FBC-Residential Chapter 7.' : '.')});
  out.level1Provisions = l1;

  // ---- Chapter 4 (Repairs) ----
  const rp = out.repairProvisions.filter(keep).map(p => ({...p, section: flSection(p.section, ed)}));
  if (nine) {
    set(rp, 'rp-406-1', p => { p.detail = 'Electrical repairs comply with NFPA 70; reconditioned equipment complies with NFPA 70 (407.1.1). The receptacle, plug fuse and nongrounding receptacle rules were deleted in the 9th.'; });
    for (const id of ['rp-406-1-4', 'rp-406-1-5']) set(rp, id, p => { p.section = '407'; });
  }
  rp.push({id: 'fl-403-2', section: '403.2', title: 'Repairs: smoke alarms (Florida)', status: st(all3([rep, tri(i.oneTwoFamilyOrTownhouse)])), detail: 'In one- and two-family dwellings and townhouses, battery smoke alarms installed or replaced use 10-year sealed batteries.'});
  rp.push({id: 'fl-401-6', section: '401.6', title: 'Repairs: coastal construction control line (Florida)', status: st(all3([rep, tri(i.seawardOfCccl)])), detail: 'Work seaward of the coastal construction control line also meets the Florida coastal requirements.'});
  out.repairProvisions = rp;

  // ---- Chapter 9 (Level 3) ----
  const lv = out.levelProvisions.filter(keep).map(p => ({...p, section: flSection(p.section, ed)}));
  if (nine) {
    const sp = lv.filter(p => /^904\.1\.[1-7]$/.test(p.section));
    const t = sp.some(p => p.status === 'TRIGGERED') ? true : sp.length && sp.every(p => p.status === 'NOT_TRIGGERED' || p.status === 'EXEMPT') ? false : null;
    lv.push({id: 'fl-904-1-8', section: '904.1.8', title: 'Level 3: sprinkler supervision and alarms (new in the 9th)', status: st(all3([l3, t])), detail: 'Sprinkler systems required by 904.1.1 to 904.1.7 are supervised and alarmed per FBC-Building 903.4.'});
    lv.push({id: 'fl-902-2', section: '902.2', title: 'Level 3: Group I-1 conditions and smoke barriers (new in the 9th)', status: st(all3([l3, occ8 == null ? null : occ8 === 'I-1'])), detail: 'Where the work area is over 50 percent of the building, Group I-1 is classed Condition 1 or 2; a story with sleeping rooms for more than 30 care recipients in Condition 2 gets smoke barriers (902.2.1).'});
    lv.push({id: 'fl-902-3', section: '902.3', title: 'Level 3: ambulatory care facilities (new in the 9th)', status: st(all3([l3, tri(i.ambulatoryCareWork)])), detail: 'A work area over 50 percent of the building that includes an ambulatory care facility gets a smoke compartment where the facility exceeds 10,000 sq ft on a story, and FBC-Building 422.2 separation where four or more care recipients may be incapable of self-preservation.'});
  }
  out.levelProvisions = lv;

  // ---- Chapter 11 (Additions) ----
  const ad = out.additionProvisions.filter(keep).map(p => ({...p}));
  if (nine) {
    ad.push({id: 'fl-1101-5', section: '1101.5', title: 'Addition: risk category (new in the 9th)', status: st(add), detail: 'Where the addition and the existing building have different uses, the risk category is assigned per FBC-Building.'});
    ad.push({id: 'fl-1101-6', section: '1101.6', title: 'Addition: Group I-2 smoke barriers (new in the 9th)', status: st(all3([add, grpNew == null && occ8 == null ? null : (grpNew === 'I-2' || occ8 === 'I-2')])), detail: 'Smoke barriers are required where the addition adds sleeping areas for more than 50 care recipients on a story of a Group I-2 Condition 2 building.'});
  }
  ad.push({id: 'fl-co', section: 'F.S. 553.885', title: 'Addition: carbon monoxide alarms (Florida statute)', status: st(add), detail: 'An addition with a fossil-fuel heater or appliance, fireplace or attached garage needs a CO alarm within 10 ft of each sleeping room (hospitals, inpatient hospice, nursing homes and state prisons: supervised detectors). The Trigger Finder checks this.'});
  out.additionProvisions = ad;

  // ---- Chapter 12 and chapter list ----
  out.historicProvisions = []; out.historicFireProvisions = [];
  out.chapters = out.chapters.map(c => c.chapter === '12' ? {...c, title: 'Historic buildings (not loaded for Florida)', screenOnly: true} : c);
  out.code = ed; out.codeName = CODES[ed];
  out.notEvaluated = [
    `${CODES[ed]}: Chapters 4, 7, 8, 9, 10 and 11 are mapped to Florida section numbers, with the Florida changes listed above.`,
    'Not loaded for Florida: Chapter 12 (historic buildings), the Chapter 8 structural section, Section 906 (Level 3 structural), the Chapter 7 energy section and Chapter 13.' + (nine ? '' : ' The 8th Edition single-exit table values are not loaded.'),
    'The Florida Fire Prevention Code, FBC-Building, NFPA 70, NFPA 72 and F.S. 553.885 are named, not evaluated here (the Trigger Finder checks the FFPC sprinkler, standpipe, alarm and CO triggers).',
    'Local amendments and AHJ interpretation.'
  ];
  return out;
}
const num = v => (v === '' || v == null || !Number.isFinite(+v)) ? null : +v;
const l1Alt = alt => alt;
