// DoD site compliance plan review, UFC 3-600-01. No AI, no network. Blank = unknown, never no, done or passed.
// Reviews a to-scale PDF print of the Code Compliance Site Plan. The PDF is read in the browser (app.mjs); this file holds the testable logic.
import {EDITION, SOURCE, LAST_CONFIRMED, BASES, FIELDS, FACILITY_KINDS, ITEMS, OTHER_UTILITY_WORDS, MEASURE_RULES, CONFIRM_RULES, SHEETS, NOT_EVALUATED} from './data.mjs';
export {EDITION, SOURCE, LAST_CONFIRMED, BASES, FIELDS, FACILITY_KINDS, ITEMS, OTHER_UTILITY_WORDS, MEASURE_RULES, CONFIRM_RULES, SHEETS, NOT_EVALUATED};
const tri = v => v === true || v === 'yes' ? true : v === false || v === 'no' ? false : null;
const num = v => (v === '' || v == null || !Number.isFinite(+v)) ? null : +v;
const txt = v => (typeof v === 'string' ? v : '').trim();
const r1 = x => Math.round(x * 10) / 10;
export const SPACING = {warehouse: 300, storage: 300, famUnspr: 600, famSpr: 1000};
export const SCALE_TOLERANCE = 0.02;

// Text items from PDF.js ({str, x, y, w, h}, points, y up) into lines.
export function linesFromItems(items) {
  const clean = items.filter(t => t && typeof t.str === 'string' && t.str.trim() !== '').map(t => ({...t}));
  clean.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows = [];
  for (const t of clean) {
    const tol = Math.max(1.5, (t.h || 8) * 0.4);
    const row = rows.find(r => Math.abs(r.y - t.y) <= tol);
    if (row) row.items.push(t); else rows.push({y: t.y, items: [t]});
  }
  return rows.map(r => {
    r.items.sort((a, b) => a.x - b.x); let s = '', end = null;
    for (const t of r.items) { if (end !== null && t.x - end > Math.max(1, (t.h || 8) * 0.25)) s += ' '; s += t.str; end = t.x + (t.w || 0); }
    return {text: s.replace(/\s+/g, ' ').trim(), x: r.items[0].x, y: r.y, w: end - r.items[0].x, h: Math.max(...r.items.map(t => t.h || 8))};
  });
}
const frac = s => { const m = String(s).replace(/\s+/g, '').split('/'); const a = parseFloat(m[0]); const b = m[1] ? parseFloat(m[1]) : 1; return b ? a / b : NaN; };
const norm = s => String(s).replace(/[“”″ʺ]/g, '"').replace(/[‘’′]/g, "'");
// Find printed scales such as 1" = 40', 1 in = 40 ft, 1/8" = 1'-0", or SCALE 1:480. Returns feet of ground per inch of print.
export function parseScales(lines) {
  const found = [], seen = new Set(); let nts = false;
  for (const ln of lines) {
    const t = norm(ln.text);
    if (/\bnot\s+to\s+scale\b|\bn\.?t\.?s\.?\b/i.test(t)) nts = true;
    const re = /(\d+(?:\.\d+)?(?:\s*\/\s*\d+)?)\s*(?:"|in\b|inch(?:es)?\b)\s*=\s*(\d+(?:\.\d+)?)\s*(?:'|ft\b|feet\b|foot\b)/gi; let m;
    while ((m = re.exec(t))) { const paper = frac(m[1]), ground = parseFloat(m[2]); if (paper > 0 && ground > 0) { const fpi = ground / paper; push(fpi, m[0].trim(), ln); } }
    if (/scale/i.test(t)) { const r2 = /\b1\s*:\s*(\d+(?:\.\d+)?)\b/.exec(t); if (r2 && +r2[1] > 1) push(+r2[1] / 12, r2[0].trim(), ln); }
  }
  function push(fpi, text, ln) { const key = Math.round(fpi * 1e4); if (seen.has(key)) return; seen.add(key); found.push({text, feetPerInch: fpi, x: ln.x, y: ln.y}); }
  return {scales: found, nts};
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, m => '\\' + m);
export function hasWord(text, word) { return new RegExp("(^|[^a-z0-9])" + esc(word) + (/[a-z0-9]$/i.test(word) ? "(?![a-z0-9])" : ""), "i").test(text); }
// Search the printed text of the sheet for each item's keywords. A hit is a suggestion for the reviewer, never proof.
export function findLabels(lines) {
  const out = {otherUtilities: []}; for (const it of ITEMS) out[it.k] = [];
  for (const ln of lines) {
    const t = norm(ln.text), pos = {text: ln.text, x: ln.x, y: ln.y, w: ln.w, h: ln.h};
    for (const it of ITEMS) if (it.words.some(w => hasWord(t, w))) out[it.k].push(pos);
    for (const w of OTHER_UTILITY_WORDS) if (hasWord(t, w)) out.otherUtilities.push({...pos, word: w});
  }
  return out;
}
export function sheetSize(widthPt, heightPt) {
  const w = widthPt / 72, h = heightPt / 72, hi = Math.max(w, h), lo = Math.min(w, h);
  const hit = SHEETS.find(([a, b]) => Math.abs(a - lo) <= 0.15 && Math.abs(b - hi) <= 0.15);
  return {widthIn: r1(w * 10) / 10, heightIn: r1(h * 10) / 10, name: hit ? hit[2] : null, standard: !!hit};
}
const any3 = a => a.includes(true) ? true : a.every(x => x === false) ? false : null;
function gateValue(g, i) {
  const g_ = num(i.grossSqft), st = num(i.stories), kind = i.facilityKind || null;
  switch (g) {
    case null: case undefined: return true;
    case 'allWeather': return any3([g_ == null ? null : g_ > 5000, st == null ? null : st > 2]);
    case 'aerial': return any3([st == null ? null : st >= 4, kind == null ? null : (kind === 'warehouse' ? (tri(i.isNew)) : false)]);
    case 'spacing': return kind == null ? null : (kind in SPACING);
    case 'fdc': case 'freezing': case 'hazmat': case 'pump': case 'tank': return tri(i[g]);
    default: return null;
  }
}
export function evaluate(input = {}) {
  const i = input, basis = i.basis === 'ufc2026' ? 'ufc2026' : 'ufc2016';
  const out = {edition: EDITION, source: SOURCE, lastConfirmed: LAST_CONFIRMED, basis, basisLabel: BASES[basis].label, errors: [], items: [], rules: [], confirms: [], crossChecks: [], notEvaluated: NOT_EVALUATED};
  for (const k of ['grossSqft', 'stories']) if (i[k] != null && i[k] !== '' && (num(i[k]) == null || num(i[k]) < 0)) out.errors.push(`${k} must be a number of zero or more.`);
  const sh = i.sheet || {}; const pf = sh.printFactor == null || sh.printFactor === '' ? 1 : +sh.printFactor;
  if (!(pf > 0 && pf <= 4)) out.errors.push('Print size must be a percentage above 0 and up to 400.');
  if (out.errors.length) return out;
  // Scale
  const X = out.crossChecks, xc = (level, text) => X.push({level, text});
  const scales = Array.isArray(sh.scales) ? sh.scales : []; let fpi = null, scaleText = null;
  const manual = num(sh.manualFeetPerInch);
  if (manual && manual > 0) { fpi = manual; scaleText = `entered by hand: 1 in. = ${manual} ft`; }
  else if (scales.length === 1) { fpi = scales[0].feetPerInch; scaleText = scales[0].text; }
  else if (scales.length > 1) { const ix = Number.isInteger(sh.scaleIndex) ? sh.scaleIndex : null; if (ix != null && scales[ix]) { fpi = scales[ix].feetPerInch; scaleText = scales[ix].text; } }
  const size = sh.widthPt && sh.heightPt ? sheetSize(sh.widthPt, sh.heightPt) : null;
  let cal = 'NOT_CHECKED', implied = null; const c = sh.calibration;
  if (fpi && c && c.pts > 0 && c.knownFeet > 0) { implied = c.knownFeet * pf * 72 / c.pts; cal = Math.abs(implied / fpi - 1) <= SCALE_TOLERANCE ? 'CONFIRMED' : 'MISMATCH'; }
  const scaleState = fpi == null ? 'UNRESOLVED' : cal === 'MISMATCH' ? 'MISMATCH' : cal === 'CONFIRMED' ? 'CONFIRMED' : 'UNCHECKED';
  out.sheet = {scaleText, feetPerInch: fpi, printFactor: pf, size, scalesFound: scales.length, calibration: cal, impliedFeetPerInch: implied, scaleState, nts: sh.nts === true};
  if (sh.nts === true) xc('error', 'The sheet says "not to scale". Measurements from it are not valid.');
  if (scales.length === 0 && !manual) xc('error', 'No printed scale was found in the PDF text. Check that the PDF has real text, or enter the scale by hand.');
  if (scales.length > 1 && fpi == null) xc('error', `${scales.length} different scales were found on the sheet (${scales.map(s => s.text).join('; ')}). A site compliance plan has one scale: choose the right one.`);
  if (size && !size.standard) xc('error', `The page is ${size.widthIn} x ${size.heightIn} in., which is not a standard sheet size. The print may have been shrunk to fit, which makes the printed scale wrong. Print at 100 percent, or set the print size and cross-check the scale.`);
  else if (size && Math.max(size.widthIn, size.heightIn) <= 17.01 && size.standard) xc('warn', `The page is ${size.name} (${size.widthIn} x ${size.heightIn} in.). If it is a half-size print of a 22 x 34 in. sheet, set the print size to 50 percent.`);
  if (pf !== 1 && fpi) xc('info', `Print size is ${Math.round(pf * 100)} percent, so distances are divided by ${pf}.`);
  if (cal === 'MISMATCH') xc('error', `The cross-check disagrees with the printed scale: your known dimension implies 1 in. = ${r1(implied)} ft, the printed scale is 1 in. = ${r1(fpi)} ft. Do not use measurements until this is resolved.`);
  if (fpi && cal === 'NOT_CHECKED') xc('warn', 'The scale has not been cross-checked. Measure a known dimension (a graphic scale bar or a labeled dimension) and enter its length.');
  if (basis === 'ufc2026') xc('info', LAST_CONFIRMED);
  const feet = pts => fpi ? pts / 72 * fpi / pf : null;
  // Measurement rules
  const ms = Array.isArray(i.measurements) ? i.measurements : []; const rulesIn = i.rules || {};
  for (const r of MEASURE_RULES) {
    const u = rulesIn[r.k] || {}; const gate = gateValue(r.gate, i);
    const limit = r.limit != null ? r.limit : (SPACING[i.facilityKind] ?? null);
    const row = {key: r.k, title: r.t, ref: r.ref, how: r.how, op: r.op, limit, unit: r.unit, kind: 'measure', measurements: [], flags: []};
    for (const m of ms.filter(x => x.rule === r.k)) {
      const value = r.kind === 'count' ? num(m.count) : (m.pts > 0 ? feet(m.pts) : null);
      const v = value == null ? null : r1(value);
      const ok = v == null || limit == null ? null : (r.op === 'max' ? v <= limit : v >= limit);
      const near = ok === true && limit && Math.abs(v - limit) / limit <= 0.05 && r.kind !== 'count';
      row.measurements.push({id: m.id, label: txt(m.label), value: v, ok, near});
    }
    if (gate === false) { row.status = 'NA'; row.flags.push(r.k === 'hydrantSpacing' ? 'No hydrant spacing maximum applies to this facility type in these criteria (the 350 ft coverage rule still applies).' : 'Not applicable from the project facts.'); }
    else if (gate === null) { row.status = 'UNRESOLVED'; row.flags.push('Answer the project fact that decides whether this applies.'); }
    else if (u.na === true) { if (txt(u.naReason)) { row.status = 'NA'; row.flags.push('Not applicable: ' + txt(u.naReason)); } else { row.status = 'INCOMPLETE'; row.flags.push('Marked not applicable: give the reason.'); } }
    else if (!row.measurements.length) { row.status = 'INCOMPLETE'; row.flags.push('Not measured.'); }
    else if (r.kind !== 'count' && fpi == null) { row.status = 'UNRESOLVED'; row.flags.push('The sheet scale is unresolved, so distances cannot be calculated.'); }
    else if (row.measurements.some(m => m.ok === false)) { row.status = 'FAIL'; row.flags.push(`${row.measurements.filter(m => m.ok === false).length} measurement(s) ${r.op === 'max' ? 'exceed' : 'fall short of'} ${limit} ${r.unit === 'count' ? '' : 'ft'}.`.replace(/ \./, '.')); }
    else if (row.measurements.some(m => m.ok === null)) { row.status = 'INCOMPLETE'; row.flags.push('A measurement has no value.'); }
    else { row.status = 'PASS'; if (row.measurements.some(m => m.near)) row.flags.push('Within 5 percent of the limit: confirm the dimension.'); }
    out.rules.push(row);
  }
  for (const r of CONFIRM_RULES) {
    const gate = gateValue(r.gate, i), v = tri((i.confirms || {})[r.k]);
    const row = {key: r.k, title: r.t, ref: r.ref, kind: 'confirm', flags: []};
    if (gate === false) { row.status = 'NA'; row.flags.push('Not applicable from the project facts.'); }
    else if (gate === null) { row.status = 'UNRESOLVED'; row.flags.push('Answer the project fact that decides whether this applies.'); }
    else if (v === true) row.status = 'PASS'; else if (v === false) { row.status = 'FAIL'; row.flags.push('Marked not met.'); } else { row.status = 'INCOMPLETE'; row.flags.push('Not confirmed.'); }
    out.confirms.push(row);
  }
  // The 12 site plan items
  const labels = i.labels || {}, itemsIn = i.items || {};
  for (const it of ITEMS) {
    const u = itemsIn[it.k] || {}; const gate = gateValue(it.gate, i); const hits = Array.isArray(labels[it.k]) ? labels[it.k] : [];
    const row = {key: it.k, title: it.t, hits: hits.length, hitText: hits.slice(0, 3).map(h => h.text), shown: tri(u.shown), note: txt(u.note), flags: []};
    if (gate === false) { row.status = 'NA'; row.flags.push('Not applicable from the project facts.'); }
    else if (gate === null) { row.status = 'UNRESOLVED'; row.flags.push('Answer the project fact that decides whether this applies.'); }
    else if (u.na === true) { if (txt(u.naReason)) { row.status = 'NA'; row.flags.push('Not applicable: ' + txt(u.naReason)); } else { row.status = 'INCOMPLETE'; row.flags.push('Marked not applicable: give the reason.'); } }
    else if (row.shown === true) row.status = 'COMPLETE';
    else { row.status = 'INCOMPLETE'; row.flags.push(row.shown === false ? 'Not shown on the sheet.' : (hits.length ? `A matching label was found ${hits.length} time${hits.length === 1 ? '' : 's'}: confirm it is the item.` : 'Not confirmed on the sheet.')); }
    out.items.push(row);
  }
  const others = Array.isArray(labels.otherUtilities) ? labels.otherUtilities : [];
  if (others.length) xc('warn', `The sheet text includes words for non-water utilities (${[...new Set(others.map(o => o.word))].join(', ')}). The site compliance plan should show water utilities only: confirm they were removed.`);
  // Readiness
  const blockers = [];
  if (scaleState !== 'CONFIRMED') blockers.push(scaleState === 'UNRESOLVED' ? 'Scale unresolved.' : scaleState === 'MISMATCH' ? 'Scale cross-check failed.' : 'Scale not cross-checked.');
  X.filter(x => x.level === 'error' && !/cross-check disagrees/.test(x.text)).forEach(x => { if (!blockers.includes(x.text)) blockers.push(x.text); });
  for (const r of [...out.items, ...out.rules, ...out.confirms]) if (['INCOMPLETE', 'UNRESOLVED', 'FAIL'].includes(r.status)) blockers.push(`${r.title}: ${r.flags[0] || r.status}`);
  const all = [...out.rules, ...out.confirms];
  out.summary = {pass: all.filter(x => x.status === 'PASS').length, fail: all.filter(x => x.status === 'FAIL').length, open: all.filter(x => x.status === 'INCOMPLETE' || x.status === 'UNRESOLVED').length, na: all.filter(x => x.status === 'NA').length,
    itemsComplete: out.items.filter(x => x.status === 'COMPLETE').length, itemsOpen: out.items.filter(x => x.status === 'INCOMPLETE' || x.status === 'UNRESOLVED').length, itemsNa: out.items.filter(x => x.status === 'NA').length};
  out.readiness = {ready: blockers.length === 0, blockers};
  out.caveat = 'Reviews the sheet you give it. Every measurement is a click on the print, accurate to about the width of a line. Not a compliance determination. Unknown inputs are never treated as no, done or passed. ' + LAST_CONFIRMED;
  return out;
}
const csv = v => { const t = String(v ?? '').replace(/\r?\n/g, ' | '); return /[",]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
export function toCsv(r) {
  const rows = [['Section', 'Ref', 'Item', 'Status', 'Measured', 'Limit', 'Note']];
  r.items.forEach(x => rows.push(['Site plan item', '', x.title, x.status, '', '', [x.note, ...x.flags].filter(Boolean).join(' ')]));
  r.rules.forEach(x => rows.push(['Measured rule', x.ref, x.title, x.status, x.measurements.map(m => (m.label ? m.label + ': ' : '') + m.value + (x.unit === 'ft' ? ' ft' : '')).join('; '), x.limit == null ? '' : `${x.op === 'max' ? 'max' : 'min'} ${x.limit}${x.unit === 'ft' ? ' ft' : ''}`, x.flags.join(' ')]));
  r.confirms.forEach(x => rows.push(['Confirmed rule', x.ref, x.title, x.status, '', '', x.flags.join(' ')]));
  return rows.map(a => a.map(csv).join(',')).join('\n');
}
export const EXAMPLE_INPUT = {basis: 'ufc2016', projectName: 'Example barracks', facilityKind: 'other', grossSqft: 24000, stories: 3, isNew: true, freezing: false, hazmat: false, fdc: true, pump: false, tank: false,
  sheet: {fileName: 'Example site plan.pdf', widthPt: 2592, heightPt: 1728, scales: [{text: '1" = 40\'', feetPerInch: 40}], printFactor: 1, calibration: {pts: 144, knownFeet: 80}},
  measurements: [{id: 'm1', rule: 'laneWidth', label: 'Main lane', pts: 36}, {id: 'm2', rule: 'hydrantFdc', label: 'FH-1 to FDC', pts: 180}],
  labels: {hydrants: [{text: 'FH-1'}], fdc: [{text: 'FDC'}]}, items: {hydrants: {shown: true}}, confirms: {onePerson: true}, rules: {}};
