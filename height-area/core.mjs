// Height and Area screening (IBC Chapter 5: 503.1, 504.3, 504.4, 506.2, 506.3, 508). Deterministic. No AI, no network.
import {DEFAULT_TABLES, TABLE_SETS, tablesFor, GROUPS, TYPES, TABLE_SCHEMA} from './data.mjs';
export const SCHEMA = 'fireToolshed.heightAreaAssessment.v1';
export const TOOL_VERSION = '0.1.0';
export {DEFAULT_TABLES, TABLE_SETS, tablesFor, GROUPS, TYPES, TABLE_SCHEMA};

const isNum = v => typeof v === 'number' && Number.isFinite(v);
const lim = v => v === 'UL' ? Infinity : v;               // table value -> number | Infinity | 'NP' | null
const show = v => v === Infinity || v === 'UL' ? 'Unlimited' : v === 'NP' ? 'Not permitted' : v === null || v === undefined ? 'not loaded' : v.toLocaleString('en-US');

/** Merge a user-supplied table set over the defaults. Verified only if the override says so. */
export function applyOverride(base, override) {
  if (!override || override.schema !== TABLE_SCHEMA) throw new Error('Table file must have schema ' + TABLE_SCHEMA + '.');
  const out = JSON.parse(JSON.stringify(base));
  for (const t of ['heights', 'stories', 'areas']) for (const [g, cols] of Object.entries(override[t] || {})) {
    out[t][g] = out[t][g] || {};
    for (const [c, arr] of Object.entries(cols)) {
      if (!Array.isArray(arr) || arr.length !== TYPES.length) throw new Error(`${t} ${g} ${c}: needs ${TYPES.length} values in order ${TYPES.join(', ')}.`);
      for (const v of arr) if (!(v === null || v === 'UL' || v === 'NP' || isNum(v))) throw new Error(`${t} ${g} ${c}: values must be numbers, "UL", "NP" or null.`);
      out[t][g][c] = arr;
    }
  }
  out.edition = override.edition || out.edition;
  out.verified = override.verified === true;
  out.verifiedTables = override.verified === true ? {heights: true, stories: true, areas: true} : (override.verifiedTables || {heights: false, stories: false, areas: false});
  out.source = override.source || 'User-supplied table file';
  out.notes = override.notes || [];
  return out;
}
export function validateInput(inp) {
  const e = [];
  const b = inp?.building || {};
  if (!TYPES.includes(b.constructionType)) e.push('Choose a construction type.');
  if (!['NS', 'S', 'S13R', 'S13D'].includes(b.sprinkler)) e.push('Choose the sprinkler condition.');
  if (!(isNum(b.storiesAbove) && b.storiesAbove >= 1 && Number.isInteger(b.storiesAbove))) e.push('Stories above grade plane must be a whole number of 1 or more.');
  if (b.heightFt !== null && b.heightFt !== undefined && !(isNum(b.heightFt) && b.heightFt >= 0)) e.push('Height must be a number of 0 or more, or left blank.');
  const fr = b.frontage;
  if (fr && (fr.perimeterFt != null || fr.frontageFt != null)) {
    if (!(fr.perimeterFt > 0)) e.push('Frontage: total perimeter must be greater than 0.');
    else if (!(fr.frontageFt >= 0 && fr.frontageFt <= fr.perimeterFt)) e.push('Frontage: frontage length must be between 0 and the total perimeter.');
    if (fr.frontageFt > 0 && !(fr.widthFt >= 20)) e.push('Frontage: open width must be at least 20 ft to count (506.3).');
  }
  if (!Array.isArray(inp?.occupancies) || !inp.occupancies.length) e.push('Add at least one occupancy.');
  for (const o of inp?.occupancies || []) if (!GROUPS[o]) e.push('Unknown occupancy group: ' + o);
  const st = inp?.stories || [];
  if (isNum(b.storiesAbove) && st.length && st.length !== b.storiesAbove) e.push(`Enter areas for all ${b.storiesAbove} stories (found ${st.length}).`);
  for (const s of st) for (const [o, a] of Object.entries(s.areas || {})) if (a !== null && a !== undefined && !(isNum(a) && a >= 0)) e.push(`Story ${s.story}, ${o}: area must be a number of 0 or more, or blank.`);
  return e;
}
const idx = t => TYPES.indexOf(t);
const isVer = (tables, kind, row) => !!(tables.verifiedTables?.[kind] || tables.verifiedRows?.[kind]?.includes(row));
function cell(tables, kind, key, col, type) {
  const row = tables[kind]?.[key]?.[col];
  if (!row) return null;
  const v = row[idx(type)];
  return v === undefined ? null : lim(v);
}
/** Frontage increase, IBC 506.3: If = [F/P - 0.25] W/30, W capped at 30 ft, none unless F/P > 0.25 and W >= 20. */
export function frontageIncrease(fr) {
  if (!fr || !(fr.perimeterFt > 0) || !(fr.frontageFt > 0) || !(fr.widthFt >= 20)) return 0;
  const f = fr.frontageFt / fr.perimeterFt;
  if (f <= 0.25) return 0;
  return Math.round((f - 0.25) * Math.min(fr.widthFt, 30) / 30 * 1e6) / 1e6;
}
function limitsFor(tables, occ, b) {
  const g = GROUPS[occ], notes = [], miss = [];
  const t = b.constructionType, sp = b.sprinkler, multi = b.storiesAbove > 1;
  const r = {occ, height: null, stories: null, atArea: null, nsArea: null, areaCol: null, cells: []};
  const isR = /^R-/.test(occ);
  if ((sp === 'S13R' || sp === 'S13D') && !isR) { r.error = `${occ}: NFPA 13R/13D protection applies only to Group R. Use NFPA 13 (S) or none (NS) for this occupancy.`; return r; }
  // height
  if (!g.h) miss.push(`${occ} height row is not loaded`);
  else { const v = cell(tables, 'heights', g.h, sp, t); r.height = v; r.cells.push({table: '504.3', row: g.h, col: sp, type: t, value: v, verified: isVer(tables, 'heights', g.h)}); if (v === null) miss.push(`Table 504.3 ${g.h} / ${sp} / Type ${t} is not loaded`); }
  // stories
  if (!g.s) miss.push(`${occ} story limits are not loaded`);
  else { const v = cell(tables, 'stories', g.s, sp, t); r.stories = v; r.cells.push({table: '504.4', row: g.s, col: sp, type: t, value: v, verified: isVer(tables, 'stories', g.s)}); if (v === null) miss.push(`Table 504.4 ${occ} / ${sp} / Type ${t} is not loaded`); }
  // area
  if (!g.a) miss.push(`${occ} allowable area is not loaded`);
  else {
    r.areaCol = sp === 'NS' ? 'NS' : sp === 'S13R' ? 'S13R' : sp === 'S13D' ? 'S13D' : sp === 'S' ? (multi ? 'SM' : 'S1') : null;
    if (!r.areaCol) miss.push(`Table 506.2 has no loaded column for ${sp}`);
    else {
      const at = cell(tables, 'areas', g.a, r.areaCol, t), ns = cell(tables, 'areas', g.a, 'NS', t);
      r.atArea = at; r.nsArea = ns;
      r.cells.push({table: '506.2', row: g.a, col: r.areaCol, type: t, value: at, verified: isVer(tables, 'areas', g.a)});
      if (at === null) miss.push(`Table 506.2 ${occ} / ${r.areaCol} / Type ${t} is not loaded`);
    }
  }
  r.missing = miss; r.notes = notes;
  return r;
}
function allowableArea(l, If, frontageNote) {
  if (l.atArea === null || l.atArea === undefined) return null;
  if (l.atArea === 'NP') return 'NP';
  if (l.atArea === Infinity) return Infinity;
  if (If > 0) { if (l.nsArea === null || l.nsArea === undefined) return {unknownIncrease: true, base: l.atArea}; if (l.nsArea === Infinity) return Infinity; if (l.nsArea === 'NP') return l.atArea; return Math.round((l.atArea + l.nsArea * If) * 100) / 100; }
  return l.atArea;
}
const worst = (a, b) => ({FAILS: 4, UNRESOLVED: 3, CHECK: 2, PASS: 1}[a] >= {FAILS: 4, UNRESOLVED: 3, CHECK: 2, PASS: 1}[b] ? a : b);

/** Run the screening for one building. */
export function assess(input, tables = null) {
  const ed = input?.project?.edition || '2024';
  if (!tables) tables = tablesFor(ed);
  if (!tables) return {schema: SCHEMA, toolVersion: TOOL_VERSION, tables: {edition: ed, verified: false}, status: 'ERROR', errors: ['No built-in tables for the ' + ed + ' edition. Import a tables file.'], checks: [], assumptions: []};
  const errors = validateInput(input);
  const vt = tables.verifiedTables || {};
  const base = {schema: SCHEMA, toolVersion: TOOL_VERSION, tables: {edition: tables.edition, verified: tables.verified, verifiedTables: vt, source: tables.source}};
  if (errors.length) return {...base, status: 'ERROR', errors, checks: [], assumptions: []};
  const b = input.building, occs = input.occupancies, mix = occs.length > 1 ? (input.mixedMode || 'nonseparated') : 'single';
  const If = frontageIncrease(b.frontage);
  const checks = [], assumptions = [], unresolved = [];
  const L = occs.map(o => limitsFor(tables, o, b));
  const bad = L.find(l => l.error);
  if (bad) return {...base, status: 'ERROR', errors: [bad.error], checks: [], assumptions: []};
  const cap = (a, c) => a === null ? null : a;
  const add = (c) => { checks.push(c); };
  const verifiedNote = tables.verified ? '' : ' Table values are unverified secondary-source values.';
  // ---- Height (504.3) and stories (504.4): each occupancy against its own row; nonseparated uses the most restrictive.
  const limitList = (key) => L.map(l => ({occ: l.occ, v: l[key]}));
  for (const [key, label, actual, unit, sec] of [['height', 'Building height', b.heightFt, 'ft', '504.3'], ['stories', 'Stories above grade plane', b.storiesAbove, 'stories', '504.4']]) {
    const items = limitList(key);
    const missing = items.filter(i => i.v === null);
    const known = items.filter(i => i.v !== null);
    let governing = null;
    if (known.some(i => i.v === 'NP')) governing = {occ: known.find(i => i.v === 'NP').occ, v: 'NP'};
    else if (known.length) governing = known.reduce((m, i) => (i.v < m.v ? i : m));
    if (actual === null || actual === undefined) { add({id: key, section: sec, label, status: 'UNRESOLVED', actual: null, limit: governing ? governing.v : null, unit, text: `${label} was not entered.`}); unresolved.push(`${label} not entered`); continue; }
    let status, text;
    if (governing && (governing.v === 'NP' || actual > governing.v)) { status = 'FAILS'; text = governing.v === 'NP' ? `${governing.occ} is not permitted in Type ${b.constructionType} with this sprinkler condition.` : `${actual} ${unit} exceeds the ${show(governing.v)} ${unit} limit (${governing.occ}, Type ${b.constructionType}, ${b.sprinkler}).`; }
    else if (missing.length) { status = 'UNRESOLVED'; text = `Within the limit of the occupancies loaded (${show(governing?.v ?? null)}), but ${missing.map(m => m.occ).join(', ')} ${key} limit is not loaded.`; unresolved.push(...L.filter(l => l[key] === null).flatMap(l => l.missing.filter(m => key === 'height' ? /504\.3|height/.test(m) : /504\.4|stor/.test(m)))); }
    else { status = 'PASS'; text = `${actual} ${unit} is within the ${show(governing.v)} ${unit} limit.` + (mix === 'separated' && L.length > 1 ? ' Separated occupancies: each occupancy must meet its own limit (508.4.3).' : '') + (mix === 'nonseparated' && L.length > 1 ? ' Nonseparated occupancies: most restrictive limit used (508.3.2).' : ''); }
    add({id: key, section: sec, label, status, actual, limit: governing ? governing.v : null, unit, governing: governing?.occ, perOccupancy: items.map(i => ({occ: i.occ, limit: i.v})), text});
  }
  // ---- Area (506.2)
  if (If > 0) assumptions.push(`Frontage increase If = ${If} (506.3: [F/P - 0.25] x W/30, W capped at 30 ft) applied to every occupancy's nonsprinklered tabular area.`);
  const areaPer = L.map(l => ({l, aa: allowableArea(l, If)}));
  const noteArea = areaPer.some(p => p.aa && p.aa.unknownIncrease);
  const stories = input.stories || [];
  const areaRows = [];
  let anyArea = false;
  if (!stories.length) { add({id: 'area', section: '506.2', label: 'Area per story', status: 'UNRESOLVED', text: 'No story areas were entered.'}); unresolved.push('Story areas not entered'); }
  else {
    for (const s of stories) {
      const entries = occs.map(o => ({occ: o, actual: s.areas?.[o] ?? null}));
      const unknownAct = entries.filter(e => e.actual === null);
      const sumKnown = entries.reduce((n, e) => n + (e.actual || 0), 0);
      let status, text, row;
      if (mix === 'separated') {
        const parts = entries.map(e => { const p = areaPer.find(x => x.l.occ === e.occ); return {...e, aa: p.aa, ratio: e.actual !== null && isNum(p.aa) ? e.actual / p.aa : (e.actual !== null && p.aa === Infinity ? 0 : null)}; });
        const unknownAllow = parts.filter(p => p.aa === null || (p.aa && p.aa.unknownIncrease));
        const sumR = parts.reduce((n, p) => n + (p.ratio || 0), 0);
        const np = parts.find(p => p.aa === 'NP' && (p.actual || 0) > 0);
        if (np) { status = 'FAILS'; text = `${np.occ} area is not permitted in this construction type and sprinkler condition.`; }
        else if (Math.round(sumR * 1e6) / 1e6 > 1) { status = 'FAILS'; text = `Sum of area ratios is ${sumR.toFixed(3)}; it must not exceed 1.0 on this story (508.4.2).`; }
        else if (unknownAct.length || unknownAllow.length) { status = 'UNRESOLVED'; text = `Ratios known so far sum to ${sumR.toFixed(3)} (limit 1.0), but ${[...unknownAct.map(e => e.occ + ' area unknown'), ...unknownAllow.map(p => p.occ + ' allowable area not available')].join('; ')}.`; }
        else { status = 'PASS'; text = `Sum of area ratios is ${sumR.toFixed(3)} (limit 1.0).`; }
        row = {story: s.story, status, sumRatios: sumR, parts: parts.map(p => ({occ: p.occ, actual: p.actual, allowable: p.aa && p.aa.unknownIncrease ? null : p.aa === Infinity ? 'Unlimited' : p.aa, ratio: p.ratio}))};
      } else {
        // single occupancy, or nonseparated: total story area against the most restrictive allowable area
        const allow = areaPer.map(p => p.aa);
        const unknownAllow = allow.some(a => a === null || (a && a.unknownIncrease));
        const numeric = allow.filter(isNum).concat(allow.includes(Infinity) && allow.filter(a => a !== Infinity).length === 0 ? [Infinity] : []);
        const finite = allow.filter(a => isNum(a) && a !== Infinity);
        const np = allow.includes('NP');
        const gov = np ? 'NP' : finite.length ? Math.min(...finite) : (allow.every(a => a === Infinity) ? Infinity : null);
        if (np && sumKnown > 0) { status = 'FAILS'; text = 'An occupancy on this story is not permitted for this construction type and sprinkler condition.'; }
        else if (isNum(gov) && gov !== Infinity && sumKnown > gov) { status = 'FAILS'; text = `${sumKnown.toLocaleString('en-US')} sq ft exceeds the ${gov.toLocaleString('en-US')} sq ft allowable${L.length > 1 ? ' (most restrictive occupancy, 508.3.2)' : ''}.`; }
        else if (unknownAct.length || unknownAllow || gov === null) { status = 'UNRESOLVED'; text = `${sumKnown.toLocaleString('en-US')} sq ft entered so far against ${show(gov)}; ${unknownAct.length ? unknownAct.map(e => e.occ + ' area unknown').join(', ') : 'an allowable area is not loaded'}.`; }
        else { status = 'PASS'; text = gov === Infinity ? 'Unlimited area.' : `${sumKnown.toLocaleString('en-US')} sq ft is within the ${gov.toLocaleString('en-US')} sq ft allowable.`; }
        row = {story: s.story, status, actual: sumKnown, allowable: gov === Infinity ? 'Unlimited' : gov};
        if (L.length > 1 && gov !== null) row.governing = areaPer.filter(p => p.aa === gov).map(p => p.l.occ);
      }
      if (status === 'UNRESOLVED') unresolved.push(`Story ${s.story}: ${text}`);
      areaRows.push(row);
      add({id: 'area-' + s.story, section: mix === 'separated' ? '506.2 / 508.4.2' : '506.2', label: `Area, story ${s.story}`, status, text, ...row});
    }
    anyArea = true;
    // Equation 5-2 style total, and the 4+ story ratio rule. Edition-dependent: reported as CHECK, never as FAILS.
    const stCount = b.storiesAbove;
    if (mix !== 'separated' && L.length === 1 && stCount > 1) {
      const aa = areaPer[0].aa, Sa = Math.min(stCount, b.sprinkler === 'S13R' ? 4 : 3);
      const total = stories.reduce((n, s) => n + (s.areas?.[occs[0]] || 0), 0);
      if (isNum(aa) && aa !== Infinity && stories.every(s => s.areas?.[occs[0]] !== null && s.areas?.[occs[0]] !== undefined)) {
        const cap = aa * Sa;
        add({id: 'eq5-2', section: '506.2 (Eq. 5-2)', label: 'Building total (Equation 5-2 form)', status: total > cap ? 'CHECK' : 'PASS', actual: total, limit: cap,
          text: `Total ${total.toLocaleString('en-US')} sq ft against ${aa.toLocaleString('en-US')} x ${Sa} = ${cap.toLocaleString('en-US')} sq ft. Whether a building-total cap applies depends on the adopted IBC edition's 506.2 text; confirm.` });
      }
    }
    if (mix === 'separated' && stCount >= 4) {
      const total = areaRows.reduce((n, r) => n + (r.sumRatios || 0), 0), max = b.sprinkler === 'S13R' ? 4 : 3;
      const unk = areaRows.some(r => r.status === 'UNRESOLVED');
      add({id: 'ratio-sum', section: '506.2.4', label: 'Sum of story ratios, 4+ stories', status: unk ? 'UNRESOLVED' : total > max ? 'FAILS' : 'PASS', actual: Math.round(total * 1e4) / 1e4, limit: max,
        text: `Sum of all story ratios is ${total.toFixed(3)}; the limit given by secondary sources for buildings of four or more stories is ${max}. Confirm against the adopted 506.2 text.` });
    }
  }
  if (noteArea) assumptions.push('A frontage increase was requested but a nonsprinklered tabular area is not loaded for some occupancy, so those allowable areas are unknown.');
  if (mix === 'nonseparated') assumptions.push('Nonseparated occupancies: the most restrictive allowable height, stories and area apply (508.3.2). Required separations are not evaluated.');
  if (mix === 'separated') assumptions.push('Separated occupancies: separation ratings (Table 508.4) are not evaluated.');
  assumptions.push('Not evaluated: grade plane and height measurement (502.1), basements and mezzanines, fire walls creating separate buildings (706), unlimited-area buildings (507), Group H special rules, Type IV timber rules beyond the table values, local amendments.');
  const unver = ['heights', 'stories', 'areas'].filter(k => !vt[k]).map(k => ({heights: 'Table 504.3', stories: 'Table 504.4', areas: 'Table 506.2'}[k]));
  const partial = Object.entries(tables.verifiedRows || {}).filter(([k]) => !vt[k]).map(([k, rows]) => `${{stories: 'Table 504.4', areas: 'Table 506.2', heights: 'Table 504.3'}[k]} rows ${rows.join(', ')}`);
  if (partial.length) assumptions.push('Verified against the code so far: ' + partial.join('; ') + '.');
  if (unver.length) assumptions.push(`${unver.join(', ')} ${unver.length > 1 ? 'are' : 'is'} NOT verified against the ${tables.edition} IBC (transcribed from secondary summaries, or not loaded). Check each cell used (listed under "Table cells used") or load a verified table file.`);
  const status = checks.reduce((s, c) => worst(s, c.status), 'PASS');
  if (status === 'UNRESOLVED' || status === 'FAILS') for (const l of L) for (const m of l.missing || []) unresolved.push(m);
  const cells = L.flatMap(l => l.cells.map(c => ({occupancy: l.occ, ...c})));
  // ---- What would work: other construction types and sprinklers
  const alternatives = [];
  if (status !== 'PASS' && !input._noAlt) {
    const opts = [];
    for (const t of TYPES) for (const sp of (occs.every(o => /^R-/.test(o)) ? ['NS', 'S13R', 'S'] : ['NS', 'S'])) {
      if (t === b.constructionType && sp === b.sprinkler) continue;
      const r = assess({...input, building: {...b, constructionType: t, sprinkler: sp}, _noAlt: true}, tables);
      opts.push({constructionType: t, sprinkler: sp, status: r.status});
    }
    alternatives.push(...opts.filter(o => o.status === 'PASS'));
    var unresolvedAlt = opts.filter(o => o.status === 'UNRESOLVED').length;
  }
  // required frontage increase to fix a single-occupancy area failure
  const fixes = [];
  if (status === 'FAILS') {
    for (const r of areaRows) if (r.status === 'FAILS' && mix !== 'separated' && L.length === 1) {
      const l = L[0], need = r.actual;
      if (isNum(l.atArea) && isNum(l.nsArea) && l.nsArea > 0 && l.atArea !== Infinity) {
        const reqIf = (need - l.atArea) / l.nsArea;
        fixes.push(reqIf <= 0.75 + 1e-9 ? `Story ${r.story}: a frontage increase of at least ${Math.ceil(reqIf * 1e4) / 1e4} would cover it (the maximum possible is 0.75: all perimeter on a public way or open space 30 ft or wider).` : `Story ${r.story}: even the maximum frontage increase (0.75) does not cover it.`);
      }
    }
    if (b.sprinkler === 'NS') fixes.push('Sprinkler protection raises height, story and area allowances; see the alternatives below.');
    fixes.push('Divide the building with fire walls so each part is a separate building (706.1), or reduce the area of a story.');
  }
  const summary = status === 'PASS' ? 'All loaded limits are met.' : status === 'FAILS' ? 'At least one limit is exceeded.' : status === 'UNRESOLVED' ? 'No loaded limit is exceeded, but some limits or inputs are missing, so this is not a conclusion that the building complies.' : 'Loaded limits are met; one edition-dependent check needs confirmation.';
  return {...base, status, summary, project: input.project || {}, building: b, occupancies: occs, mixedMode: mix, frontageIncrease: If, checks, cells, alternatives, alternativesUnresolved: typeof unresolvedAlt === 'number' ? unresolvedAlt : 0, fixes, assumptions, unresolved: [...new Set(unresolved)], errors: []};
}
export const EXAMPLE_INPUT = {
  project: {name: 'Example office building', notes: '', edition: '2021'},
  building: {constructionType: 'IIB', sprinkler: 'S', heightFt: 52, storiesAbove: 3, frontage: {perimeterFt: 800, frontageFt: 400, widthFt: 30}},
  occupancies: ['B'], mixedMode: 'nonseparated',
  stories: [{story: 1, areas: {B: 60000}}, {story: 2, areas: {B: 45000}}, {story: 3, areas: {B: 45000}}]
};
export {show};
