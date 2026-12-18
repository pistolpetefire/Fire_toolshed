// No-AI SDS reader. Reads Sections 2, 3, 7, 9, 10 and 14 of an extracted SDS by fixed rules and returns an analysis-shaped
// record (components, CAS, concentration, pH, physical state, hazards with evidence, questions). It never calls the network or an AI.
// Every hazard it writes cites the SDS section and page it came from. A reviewer still validates the result.
import {validCas,dashCas} from './cas.mjs?v=20261203h';

// Some PDFs (monospace, or text drawn one word at a time) come out of the reader with every word gap three spaces wide.
// When wide gaps outnumber single spaces, the wide gaps are word gaps, so collapse them. Genuine two-column layouts keep theirs.
export function despace(value) {
  const t=String(value??''),wide=(t.match(/ {3,}/g)||[]).length,single=(t.match(/(?<! ) (?! )/g)||[]).length;
  return wide>single?t.replace(/[ \t]{2,}/g,' '):t;
}
const clean = s => String(s ?? '').replace(/[\u00ba\u02da\u2070]/g, '\u00b0').replace(/ /g, ' ').replace(/[ \t]+/g, ' ').trim();

// Section headings. Real SDSs print them as "SECTION 2: Hazards", "2. Hazard(s) identification", "* 2 Hazard(s) identification",
// "HAZARDS IDENTIFICATION 2." or with the number on its own line, so each section is also recognised by its title alone.
// Titles are tested on a collapsed form (no spaces or hyphens, lower case) because PDF text often breaks words ("IDENTIFI CATION").
const TITLES = {
  1: /^(?:identification|productidentif|productandcompany|chemicalproduct|companyandproduct|substance\/mixture)/,
  2: /^(?:[he]azards?(?:\(s\))?(?:identif|indentif|identific)|hazards?information|identificationof(?:the)?hazards?|hazards?(?:summary|overview|classification))/,
  3: /^(?:composition|informationoningredients|informationonin|ingredients|hazardous(?:ingredients|components|composition))/,
  4: /^firstaid/, 5: /^firefighting/, 6: /^accidental(?:release|spill)|^releasemeasures/,
  7: /^handling(?:and|&|,)storage/, 8: /^exposurecontrols|^personalprotect/,
  9: /^physical(?:and|&|\/|,)chemical|^physicalproperties/, 10: /^stability(?:and|&)reactiv|^reactivitydata/,
  11: /^toxicolog/, 12: /^ecolog/, 13: /^disposal/, 14: /^transport/, 15: /^regulat/, 16: /^otherinformation/,
};
// Fixed EU-format subsection titles (REACH Annex II, and the "3.1 Composition" variant). A scan can lose a main heading printed white on a grey band;
// its first numbered subsection then marks where the section starts. Used only when the main heading itself is not found.
const SUBTITLES = {
  2: /^classificationof(?:the)?(?:substance|mixture)/,
  3: /^(?:substances?|mixtures?|composition|dangerouscomponents|hazardouscomponents|hazardousingredients)\W*$/,
  7: /^precautionsforsafehandling/, 9: /^informationonbasicphysical/, 10: /^reactivity\W*$/, 14: /^unnumber/,
};
const SUBNUMBERED = /^0?(\d{1,2})\.[12]\.?\s+([A-Za-z][^\n]*)$/;
const squash = t => String(t).toLowerCase().replace(/[\s\-]+/g, '');
const NUMBERED = /^[\s*·•§#\-]*(?:SECTION|SEC\.?)?[\s.:]*0?(\d{1,2})\s*[.,:\-–—─‐‑‒―−)]*\s*([A-Za-z][^\n]*)$/i;
const TRAILING = /^(.{6,90}?)\s+0?(\d{1,2})\.?\s*$/;

const PROPERTY_LABEL = /flash\s*point|physical\s*state|appearance|boiling\s*point|\bpH\b|\bform\b|vapou?r\s*pressure/i;
const STRONG_LABEL = /flash\s*point|physical\s*state|appearance/i;
/** Section 3 text. Some layouts print the ingredient table far from its heading (after Section 5, say). When Section 3 holds no CAS number, the table is taken from the
 *  line headed "Chemical name ... CAS ... %" to the next section heading. */
function ingredientText(S, pages) {
  const own = S[3]?.text ?? '';
  if (/\b\d{2,7}-\d{2}-\d\b/.test(own)) return own;
  const lines = pages.flatMap(p => String(p.text).split('\n'));
  const at = lines.findIndex(l => /\b(?:chemical|ingredient|component|substance)s?(?: name)?\b.*\bCAS\b.*(?:%|weight|conc)/i.test(l) || /\bCAS\b.*(?:%|weight).*\b(?:chemical|ingredient|component|substance)/i.test(l)
    || /^\s*%:?\s+CAS[- ]?No\.?:?\s+EC\b/i.test(l)); // "%:  CAS-No.:  EC No.:  REACH Reg." tables that the PDF text places after Section 4
  if (at < 0) return own;
  let end = at + 1;
  while (end < lines.length && end < at + 60 && !/^\W{0,4}(?:SECTION|\d{1,2}\s*[.:)-]\s*[A-Z][A-Za-z ,/&-]{4,})/i.test(lines[end].trim())) end++;
  const table = lines.slice(at, end).join('\n');
  return /\b\d{2,7}-\d{2}-\d\b/.test(table) ? own + '\n' + table : own;
}

/** Section 9 text. Some layouts print the properties table after the Section 10 to 13 text, so a Section 9 with no property labels borrows
 *  that text when it carries a flash point, physical state or appearance label. */
function propertyText(S, all) {
  const own = S[9]?.text ?? '';
  if (!S[9]) return all && STRONG_LABEL.test(all) ? all : own; // no Section 9 heading at all: the labeled lines are read from wherever they sit
  const after = [10, 11, 12, 13].map(n => S[n]?.text ?? '').join('\n');
  // The properties table can continue after the next heading: a flash point found there, and not in Section 9, is read.
  if (PROPERTY_LABEL.test(own)) return !/flash\s*-?\s*point/i.test(own) && /^\W{0,3}flash\s*-?\s*point\b[^\n]*\d\s*°\s*[CF]\b/im.test(after) ? own + '\n' + after : own;
  return STRONG_LABEL.test(after) ? own + '\n' + after : own;
}

/** Split text into numbered SDS sections. `pages` is [{number,text}]; returns {n:{text,page,pages}}. */
export function splitSections(pages) {
  const lines = [];
  for (const p of pages) for (const l of String(p.text ?? '').split('\n')) lines.push({t: l.replace(/Ɵ/g, 'ti').replace(/^\s*[IVX|]\s+(?=Sec(?:tion)?\b)/, '').replace(/^\s*Sec\s+tion\b/i, 'Section').replace(/^[\s*·•§#\[\]|_.…"“”‘’—–]+(?=[A-Za-z0-9])/, ''), page: p.number});
  const cands = [];
  lines.forEach((ln, i) => {
    let t = ln.t.trim();
    if (/^S ECTION\b/.test(t)) t = t.replace(/\b([A-Z]) (?=[A-Z]{2,})/g, '$1').replace(/^(SECTION\s+\d+)\s+C\s+/, '$1 - '); // small-capital headings print as "S ECTION 3 C C OMPOSITION" (the dash comes out as a C)
    if (!t || t.length > 110 || /\bwas (?:modified|added|deleted)\b/i.test(t)) return;
    let m = t.match(NUMBERED);
    if (m && TITLES[Number(m[1])]?.test(squash(m[2]))) { cands.push({n: Number(m[1]), i}); return; }
    m = t.match(TRAILING);
    if (m && TITLES[Number(m[2])]?.test(squash(m[1]))) { cands.push({n: Number(m[2]), i}); return; }
    m = t.match(SUBNUMBERED);
    if (m && SUBTITLES[Number(m[1])]?.test(squash(m[2]))) { cands.push({n: Number(m[1]), i, sub: true}); return; }
    // title alone (number printed elsewhere): only for the sections that matter and only for a short, title-like line
    for (const n of [1, 2, 3, 7, 9, 10, 14]) {
      if (TITLES[n].test(squash(t)) && t.length < 80 && !/[.;,]$/.test(t) && (t === t.toUpperCase() || /^[A-Z]/.test(t)) && !/\d/.test(t.replace(/\(s\)/i, ''))) { cands.push({n, i, loose: true}); return; }
    }
  });
  // a contents list runs upward and the real heading comes again later; a heading with no later twin is a real section whose text is empty or sits elsewhere
  const nextIsHeading = c => { for (let k = c.i + 1; k < Math.min(lines.length, c.i + 4); k++) { if (!lines[k].t.trim()) continue; return cands.some(x => x.i === k && x.n > c.n) && cands.some(x => x.n === c.n && x.i > c.i && !x.loose); } return false; }; // a lower number is a field label
  const second = cands.find(c => c.n === 2 && !c.loose && !c.sub);
  const found = {};
  let from = -1;
  for (let n = 1; n <= 16; n++) {
    const opts = cands.filter(c => c.n === n && c.i > from && !nextIsHeading(c) && !(n === 1 && second && c.i > second.i));
    const pick = opts.find(c => !c.loose && !c.sub) || opts.find(c => !c.loose) || opts[0];
    if (pick) { found[n] = pick; from = pick.i; }
  }
  const out = {};
  const keys = Object.keys(found).map(Number).sort((a, b) => a - b);
  keys.forEach((n, k) => {
    const end = k + 1 < keys.length ? found[keys[k + 1]].i : lines.length;
    const slice = lines.slice(found[n].i + 1, end);
    out[n] = {text: slice.map(l => l.t).join('\n'), page: lines[found[n].i].page, pages: [...new Set(slice.map(l => l.page))]};
  });
  // Some sheets print a run of headings (Sections 1, 2, 3 ...) and then all their body text in one block after the last of them.
  // A Section 2 or 9 with no text of its own takes the first non-empty block that follows its run of empty headings.
  for (const n of [2, 9]) {
    const at = keys.indexOf(n);
    if (at < 0 || out[n].text.trim().length) continue;
    const next = keys.slice(at + 1).find(k => out[k].text.trim().length >= 40);
    if (next && keys.slice(at + 1, keys.indexOf(next)).every(k => !out[k].text.trim().length)) out[n] = {...out[next], stacked: true};
  }
  return out;
}

/** True when the extracted text is not real language (a font without a Unicode map comes out as symbols). */
export function unreadableText(pages) {
  const text = pages.map(p => p.text || '').join(' ');
  const words = text.toLowerCase().match(/[a-z]{2,}/g) || [];
  if (text.replace(/\s/g, '').length < 600) return false; // too short is handled as "no text"
  const common = new Set(['the', 'and', 'of', 'for', 'with', 'product', 'may', 'from', 'not', 'are', 'use', 'in', 'to', 'is', 'or', 'if', 'on', 'be', 'by', 'safety', 'data', 'sheet', 'hazard', 'water']);
  const hits = words.filter(w => common.has(w)).length;
  return hits / Math.max(words.length, 1) < 0.03;
}

// ---- hazard statement table -------------------------------------------------------------------------------------------
// family: how the app types it. Physical or Health follows the IFC grouping.
export const H = {
  H200: ['Explosive', 'Unstable explosive', 'Physical'], H201: ['Explosive', 'Division 1.1', 'Physical'], H202: ['Explosive', 'Division 1.2', 'Physical'],
  H203: ['Explosive', 'Division 1.3', 'Physical'], H204: ['Explosive', 'Division 1.4', 'Physical'], H205: ['Explosive', 'Division 1.5', 'Physical'],
  H220: ['Flammable gas', 'Category 1', 'Physical'], H221: ['Flammable gas', 'Category 2', 'Physical'],
  H222: ['Flammable aerosol', 'Category 1', 'Physical'], H223: ['Flammable aerosol', 'Category 2', 'Physical'], H229: ['Aerosol', 'Pressurized container', 'Physical'],
  H224: ['Flammable liquid', 'Category 1', 'Physical'], H225: ['Flammable liquid', 'Category 2', 'Physical'], H226: ['Flammable liquid', 'Category 3', 'Physical'], H227: ['Combustible liquid', 'Category 4', 'Physical'],
  H228: ['Flammable solid', 'Category 1 or 2', 'Physical'],
  H240: ['Organic peroxide', 'Type A', 'Physical'], H241: ['Organic peroxide', 'Type B', 'Physical'], H242: ['Organic peroxide', 'Type C to F', 'Physical'],
  H250: ['Pyrophoric', 'Category 1', 'Physical'], H251: ['Self-heating', 'Category 1', 'Physical'], H252: ['Self-heating', 'Category 2', 'Physical'],
  H260: ['Water-reactive', 'Category 1', 'Physical'], H261: ['Water-reactive', 'Category 2 or 3', 'Physical'],
  H270: ['Oxidizing gas', 'Category 1', 'Physical'], H271: ['Oxidizer', 'Category 1', 'Physical'], H272: ['Oxidizer', 'Category 2 or 3', 'Physical'],
  H280: ['Compressed gas', 'Gas under pressure', 'Physical'], H281: ['Cryogenic fluid', 'Refrigerated liquefied gas', 'Physical'],
  H290: ['Corrosive to metals', 'Category 1', 'Physical'],
  H300: ['Highly toxic', 'Acute oral Category 1 or 2', 'Health'], H310: ['Highly toxic', 'Acute dermal Category 1 or 2', 'Health'], H330: ['Highly toxic', 'Acute inhalation Category 1 or 2', 'Health'],
  H301: ['Toxic', 'Acute oral Category 3', 'Health'], H311: ['Toxic', 'Acute dermal Category 3', 'Health'], H331: ['Toxic', 'Acute inhalation Category 3', 'Health'],
  H314: ['Corrosive', 'Skin corrosion Category 1', 'Health'],
  // Listed under Toxic in 2024 IFC Table E104.2, but reaches past the 500 mg/kg limit of the Toxic definition, so a person confirms it.
  H302: ['Toxic', 'Acute oral Category 4', 'Health'],
};
// Health hazards are only those of IBC Table 307.1(2): corrosive, highly toxic and toxic. These statements are none of them.
const NOT_LISTED = /^(?:H(?:303|304|305|312|313|315|316|317|318|319|320|332|333|334|335|336|340|341|350|351|360|361|362|370|371|372|373)|H4\d\d)$/;

const num = s => Number(String(s).replace(/[−–]/g, '-'));
const toF = (v, u) => (/c/i.test(u) ? v * 9 / 5 + 32 : v);

/** Flash point in degrees F from Section 9 text. Returns {f, text, op, none} or null. */
function unitInLabel(lines, label) {
  const after = new RegExp(label + '\\s*,\\s*\\u00b0\\s*([CF])\\s*:\\s*(-?\\d+(?:\\.\\d+)?)', 'i');
  const before = new RegExp('(?:^|\\s)(-?\\d+(?:\\.\\d+)?)\\s+' + label + '\\s*,\\s*\\u00b0\\s*([CF])\\s*:\\s*$', 'i');
  for (const l of lines) {
    let m = l.match(after), v, u;
    if (m) { u = m[1]; v = m[2]; } else if ((m = l.match(before))) { v = m[1]; u = m[2]; } else continue;
    return {f: /f/i.test(u) ? num(v) : toF(num(v), 'C'), text: l};
  }
  return null;
}

export function flashPoint(text) {
  const lines = String(text ?? '').split('\n').map(clean);
  const labelled = unitInLabel(lines, 'flash\\s*point');
  if (labelled) return {f: labelled.f, op: '', text: labelled.text};
  for (let i = 0; i < lines.length; i++) {
    if (!/flash\s*-?\s*point/i.test(lines[i])) continue;
    // Stacked two-column rows: "Auto-ignition temperature / Flash point" then "248°C (478.4°F) [ASTM E659] / Closed cup: 64°C (147.2°F)".
    // The first value is the auto-ignition temperature (ASTM E659 is its test), so the cup value under it is the flash point.
    const stacked = !/\d/.test(lines[i]) && /^(?:closed|open)\s*cup\s*:[^\n]*\d\s*°\s*[CF]\b/i.test(lines[i + 2] || '') && !/\bcup\b/i.test(lines[i + 1] || '')
      && (/\bE\s*659\b|auto-?\s*ignition/i.test(lines[i + 1] || '') || /^auto-?\s*ignition\b\D*$/i.test(lines[i - 1] || ''));
    const chunk = stacked ? lines[i] + ' ' + lines[i + 2] : lines[i] + ' ' + (lines[i + 1] || '') + (/^(?:closed|open)\s*cup\s*:/i.test(lines[i + 2] || '') ? ' ' + lines[i + 2] : '');
    const body = chunk.replace(/.*?flash\s*-?\s*point/i, '');
    // Two-column tables can print another row's "Not available." between the label and the value: "Flash point Not available. Closed cup: 18.89°C (66°F)".
    const cup = body.match(/^\s*not (?:available|applicable)\.?\s*(?:closed|open)\s*cup\s*:\s*(-?\d+(?:\.\d+)?)\s*°\s*([CF])\b/i);
    if (cup) return {f: /f/i.test(cup[2]) ? num(cup[1]) : toF(num(cup[1]), 'C'), op: '', text: clean(lines[i])};
    if (/^[\s:()a-z\-,\/.]*?(?:not applicable|n\/?a\b|none|no data|not available|not determined|not flammable|does not flash)/i.test(body.replace(/\(.*?\)/g, ' ')) && !/\d/.test(body.slice(0, 25))) return {f: null, text: clean(lines[i]), none: true};
    // A range ("375-410 °F") is read from its lower end, the stricter value; the hyphen is not a minus sign.
    const unit = u => body.match(new RegExp('(?<![\\d.])(-?\\d+(?:\\.\\d+)?)(?:\\s*(?:-|–|to)\\s*\\d+(?:\\.\\d+)?)?\\s*\u00b0?\\s*' + u + '\\b', 'i'));
    const fm = unit('F'), cm = unit('C');
    if (fm || cm) {
      const f = fm ? num(fm[1]) : toF(num(cm[1]), 'C');
      // The sign is read next to the value only: the following row ("Evaporation rate Less than 0.01") is not part of it.
      const m = fm || cm, near = body.slice(0, m.index + m[0].length + 12);
      const op = /[>\u2265]|greater than|minimum|\bmin\b/i.test(near) ? '>' : /[<\u2264]|less than/i.test(near) ? '<' : '';
      return {f, op, text: clean(lines[i]) + (lines[i + 1] && !(fm || cm) ? ' ' + lines[i + 1] : '')};
    }
  }
  return null;
}
export function boilingPointF(text) {
  const lines = String(text ?? '').split('\n').map(clean);
  const labelled = unitInLabel(lines, 'boiling\\s*(?:point|range)');
  if (labelled) return labelled.f;
  for (let i = 0; i < lines.length; i++) {
    if (!/(?:initial\s+)?boiling\s*point/i.test(lines[i])) continue;
    const body = (lines[i] + ' ' + (lines[i + 1] || '')).replace(/.*?boiling\s*point(?: and boiling range| range)?/i, '');
    // A range ("78-121 °C") is an initial and a final boiling point: the lower end is the initial boiling point, and the hyphen is not a minus sign.
    const m = body.match(/(?<![\d.])(-?\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*\d+(?:\.\d+)?)?\s*°?\s*([CF])\b/i);
    if (m) return /f/i.test(m[2]) ? num(m[1]) : toF(num(m[1]), 'C');
  }
  return null;
}

/** pH from Section 9: a value or range; empty when not applicable. */
export function phOf(text) {
  for (const l of String(text ?? '').split('\n').map(clean)) {
    const m = l.match(/^(?:\d+\.\s*)?pH\b\s*(?:value)?\s*[:=]?\s*(.*)$/i);
    if (!m) continue;
    const r = m[1].match(/^[<>≤≥~]?\s*(\d{1,2}(?:\.\d+)?)(?:\s*(?:-|to|–)\s*(\d{1,2}(?:\.\d+)?))?/);
    if (r && Number(r[1]) <= 14) return r[2] ? r[1] + '-' + r[2] : r[1];
    if (/not applicable|n\/a|no data|not available/i.test(m[1])) return '';
  }
  return '';
}

// Soft materials are labelled Solid but may flow enough to be liquids under the code.
export const SOFT = /\b(?:gels?|gelatinous|paste|grease|semi-?solid|cream|putty|mastic|caulk(?:ing)?|sealant|thixotropic)\b/i;

export function physicalStateOf(text) {
  const lines = String(text ?? '').split('\n').map(clean);
  const kind = t => {
    t = String(t || '').toLowerCase();
    if (/aerosol/.test(t)) return 'Aerosol';
    if (/\bgas\b/.test(t) && !/liquid/.test(t)) return 'Gas';
    if (/liquid|fluid|solution|slurry|\boil\b/.test(t)) return 'Liquid';
    if (/solid|powder|crystal|granul|pellet|flake|dust|paste|wax|tablet|gel\b|grease|semi-?solid|rod|wire|bar\b|sheet|metal/.test(t)) return 'Solid';
    return '';
  };
  const label = /(?:physical (?:state|form)|general physical form|appearance(?:\s*\/\s*physical state)?|^form|^state)\b/i;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const m = l.match(label);
    if (!m || /\bform:\s*(?:inhalable|mist|aerosols? \(|dust|fume)/i.test(l) || l.length > 140) continue;
    const idx = m.index, after = l.slice(idx + m[0].length).replace(/^[\s:.\-]+/, ''), before = l.slice(0, idx);
    for (const c of [after, before, after ? '' : lines[i + 1], after || before ? '' : lines[i - 1]]) {
      const k = c && c.length < 80 ? kind(c) : '';
      if (k) return k;
    }
  }
  return '';
}

/** Section 3 components: name, CAS and concentration from table lines. */
/** The product's own oral acute toxicity estimate from Section 11, or null. Ingredient values are never taken. */
export function productOral(text) {
  const own = String(text ?? '').split(/^\s*(?:components?|ingredients?|substances?)\b|\b\d{2,7}-\d\d-\d\b/im)[0].split('\n');
  for (let i = 0; i < own.length; i++) {
    if (!/\bATE\s*\(?\s*mix|acute toxicity estimate|\bATE\b[^\n]{0,12}\boral\b|\boral\b[^\n]{0,30}\bATE\b/i.test(own[i])) continue;
    if (!/\boral\b/i.test((own[i - 1] || '') + ' ' + own[i]) || /dermal|inhal/i.test(own[i])) continue;
    const m = own[i].match(/([<>≤≥]?)\s*=?\s*(\d[\d.,]*)\s*mg\s*\/\s*kg/i);
    if (!m || /[<≤]/.test(m[1]) || !/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?$/.test(m[2])) continue;
    return {value: Number(m[2].replace(/,/g, '')), over: /[>≥]/.test(m[1])};
  }
  return loneOral(text);
}

/** The lowest oral LD50 or ATE number printed anywhere in Section 11 (any species or bound), or null when none is printed. */
function lowestOral(text) {
  let low = null;
  for (const raw of String(text ?? '').split('\n')) {
    const l = clean(raw);
    if (!/LD\s*50|\bATE\b/i.test(l) || !/\b(?:oral|ingestion)\b/i.test(l) || /dermal|skin|inhal/i.test(l)) continue;
    for (const m of l.matchAll(/(\d[\d.,]*)\s*mg\s*\/\s*kg/gi)) { const v = Number(m[1].replace(/,/g, '')); if (Number.isFinite(v) && (low === null || v < low)) low = v; }
  }
  return low;
}

/** One exact rat oral LD50 in all of Section 11, between 300 and 2000 mg/kg. A sheet that says H302 (Category 4: 300 to 2000) and prints one number in that
 *  range is giving the number behind its own classification; a value outside the range belongs to an ingredient, and several values cannot be told apart. */
function loneOral(text) {
  const seen = new Set();
  for (const raw of String(text ?? '').split('\n')) {
    const l = clean(raw);
    if (!/LD\s*50/i.test(l) || !/\b(?:oral|ingestion)\b/i.test(l) || /dermal|skin|inhal|rabbit|mouse|guinea/i.test(l)) continue;
    if (!/\brat\b/i.test(l)) { seen.add('?'); continue; }
    const m = l.match(/([<>≤≥]?)\s*=?\s*(\d[\d.,]*)\s*(?:mg\s*\/\s*kg|mg\/kg)/i);
    if (!m || m[1]) { seen.add('?'); continue; }
    seen.add(m[2].replace(/,/g, ''));
  }
  if (seen.size !== 1) return null;
  const v = Number([...seen][0]);
  return v >= 300 && v <= 2000 ? {value: v, over: false, lone: true} : null;
}

// European registry numbers (EC, Index, REACH) sit beside the CAS number and look like ranges, so they are removed first.
const REGISTRY = /\b(?:\d{3}-\d{3}-\d{2}-[\dX]|01-\d{10}-\d{2}(?:-[\dX]{4})?|01-\d{10}-?(?=\s|$)|[2-9]\d{2}-\d{3}-\d)(?![\w-])/gi; // a REACH number can wrap onto the next line
// A line that is only a percentage ("5-10%", "<2", "20-<30"): some tables print it under the name and classification lines.
const PCT_LINE = /^((?:[<>]=?|[≤≥~])?\s*\d+(?:[.,]\d+)?\s*%?(?:\s*(?:-|–|to)\s*(?:<=?|≤)?\s*\d+(?:[.,]\d+)?\s*%?)?)\s*(?:%|wt\.?\s*%?|w\/w)?$/i;
const PCT_SHAPE = s => /[%<>≤≥~]|\d\s*(?:-|–|to)\s*(?:<=?|≤)?\s*\d/.test(s); // a %, a sign or a range: not a lone category or row number
// GHS classification text beside the CAS number ("Skin Corr. 1A (H314)"): its category numbers are not percentages.
const GHS_CLASS = /\b(?:Met\.?\s*Corr|Skin\s*(?:Corr|Irrit|Sens)\w*|Eye\s*(?:Dam|Irrit)\w*|Acute\s*Tox\w*|Flam\.?\s*\w+|Aquatic\s*\w+|STOT\s*(?:SE|RE)|Carc|Repr|Resp\.?\s*Sens|Asp\.?\s*Tox|Ox\.?\s*\w+|Muta|Press\.?\s*Gas|Self-\w+|Water-react|Org\.?\s*Perox)\.?\s*\d[A-C]?\b|\(?H\d{3}\)?/gi;
// Some tables print the percentage ahead of the name. Used only when the column headings put it there.
const PERCENT_FIRST = /(?:%|\bpercent|\bweight\b|\bwt\b|\bconcentration)[^\n]*?\b(?:ingredients?|components?|chemical name)\b[^\n]*?\bCAS\b/i;
const LEADING = /^((?:[<>]=?|[≤≥~])?\s*\d+(?:\.\d+)?\s*%?(?:\s*(?:-|–|to)\s*(?:<=?|≤)?\s*\d+(?:\.\d+)?\s*%?)?)\s+(?=[A-Za-z(])/;

// EU-style tables printed one field per line: "CAS: 7429-90-5", "EINECS: ...", the name, a note or classification line, then the percentage.
const VCAS = /^CAS:?\s*(\d{2,7}-\d{2}-\d)\b\s*(.*)$/i;
const VPCT = /((?:[<>]=?|[\u2264\u2265~])?\s*\d+(?:[.,]\d+)?\s*(?:(?:-|to|\u2013)\s*(?:<=?|\u2264)?\s*\d+(?:[.,]\d+)?)?\s*%)/;
function verticalComponents(lines) {
  const at = lines.map((l, i) => VCAS.test(l) ? i : -1).filter(i => i >= 0);
  if (at.length < 1 || !at.some(i => /^(?:EINECS|EC\b|Index|ELINCS)/i.test(lines[i + 1] || ''))) return null;
  const rows = [];
  at.forEach((i, k) => {
    const [, cas, rest] = lines[i].match(VCAS);
    if (!validCas(cas) || rows.some(r => r.cas === cas)) return;
    const end = Math.min(at[k + 1] ?? lines.length, i + 8);
    const body = [rest, ...lines.slice(i + 1, end).filter(l => !/^(?:EINECS|EC\b|Index|ELINCS|Additional information|SECTION)/i.test(l))];
    let stop = body.findIndex((l, j) => j > 0 && /^(?:Additional information|SECTION)/i.test(lines[i + j] || ''));
    const use = (stop >= 0 ? body.slice(0, stop) : body).map(l => l.trim()).filter(Boolean);
    const joined = use.join(' ');
    const pm = joined.replace(/(\d),(\d)/g, '$1.$2').match(VPCT);
    const note = /^(?:substance with|[A-Z][a-z]+\.? ?\d?[a-z]?,? ?H\d{3}|Skin|Eye|Flam|Aquatic|Acute|STOT|Carc|Repr|Press|Ox\.|Self|Water|Met\.|Asp|Resp|Muta|Org\.|Expl|Unst)/;
    let name = use.find(l => !note.test(l) && !/^[<>~\d]/.test(l)) || '';
    name = name.replace(VPCT, '').replace(/\s+/g, ' ').trim();
    rows.push({name: name || '(name not on same line)', cas, conc: pm ? clean(pm[1]).replace(/\s*%?$/, '%') : ''});
  });
  return rows.length ? rows : null;
}

export function components(text) {
  const rows = [];
  const joined = String(text ?? '').replace(/(\d{3}-\d{3}-)\s*\n\s*(\d{2}-[\dX])\b/g, '$1$2'); // an Index number wrapped onto two lines
  const lines = joined.split('\n').map(l => clean(clean(l).replace(REGISTRY, ' '))).filter(Boolean);
  const vertical = verticalComponents(lines);
  if (vertical) return vertical;
  // "Ingredient name | % | CAS" tables put the percentage between the name and the CAS number.
  const percentMiddle = lines.some(l => /\b(?:ingredient|component|chemical)(?: name)?\s+%\s+(?:identifiers|CAS)\b/i.test(l));
  const percentFirst = lines.some(l => PERCENT_FIRST.test(l) || /^\s*%:?\s+CAS[- ]?No/i.test(l));
  const percentLast = lines.some(l => /\bCAS\b.*\s(?:weight|wt\.?)\s*%\s*$/i.test(l) && /\b(?:PEL|TLV|REL|exposure)\b/i.test(l));
  const percentColumn = lines.some(l => /\b(?:CAS(?:[ -]*(?:No\.?|number|#))?|product identifier)\s+(?:%|wt\.? ?%|weight ?%)/i.test(l));
  for (let i = 0; i < lines.length; i++) {
    const cm = lines[i].match(/\b(\d{2,7}-\d{2}-\d)\b/);
    if (!cm || !validCas(cm[1])) continue;
    let name = clean(lines[i].slice(0, cm.index)).replace(/[|:]+$/, '').trim();
    const lead = percentFirst ? name.match(LEADING) : null;
    if (lead) name = name.slice(lead[0].length);
    const middle = percentMiddle ? name.match(/\s((?:[<>]=?|[≤≥~])?\s*\d+(?:\.\d+)?(?:\s*(?:-|–|to)\s*(?:<=?|≤)?\s*\d+(?:\.\d+)?)?)\s*%?$/) : null;
    if (middle) name = name.slice(0, middle.index).trim();
    name = name.replace(/\(\s*(?:CAS)?[\s-]*(?:No|number|#)?\.?\s*\)\s*$/i, '').trim();
    if (!name || /^(?:cas|components?|ingredients?|chemical name)/i.test(name)) name = i > 0 && !/\d{2,7}-\d{2}-\d/.test(lines[i - 1]) && !/^(?:cas|components?|chemical|hazardous|ingredient|name)/i.test(lines[i - 1]) ? lines[i - 1] : '';
    // "5-<10  111-46-6 ...": a percentage with a sign or range and nothing else before the CAS number.
    const before = clean(lines[i].slice(0, cm.index));
    if (!lead && !middle && PCT_LINE.test(before) && (PCT_SHAPE(before) || percentFirst)) {
      rows.some(r => r.cas === cm[1]) || rows.push({name: '(name not on same line)', cas: cm[1], conc: clean(before).replace(/,/g, '.').replace(/\s*%?$/, '%')});
      continue;
    }
    // "124-07-2 octanoic acid" then classification lines, then "5-10%": the CAS number starts the line and its percentage
    // is at the end of the line or on a line of its own below. Numbers inside the name ("2-aminoethanol") are not read.
    if (!before && /[A-Za-z]/.test((lines[i].slice(cm.index + cm[1].length).trim().split(/\s+/)[0] || ''))) {
      const rest = clean(lines[i].slice(cm.index + cm[1].length));
      const end = rest.match(/\s((?:[<>]=?|[≤≥~])?\s*\d+(?:[.,]\d+)?\s*%?(?:\s*(?:-|–|to)\s*(?:<=?|≤)?\s*\d+(?:[.,]\d+)?\s*%?)?)\s*$/);
      let pct = end && PCT_SHAPE(end[1]) ? end[1] : '';
      for (let j = i + 1; !pct && j < lines.length && j <= i + 4 && !/\d{2,7}-\d{2}-\d/.test(lines[j]); j++) {
        const m = lines[j].match(PCT_LINE);
        if (m && PCT_SHAPE(m[1])) pct = m[1];
      }
      if (pct) {
        const nm = clean(end && pct === end[1] ? rest.slice(0, end.index) : rest);
        rows.some(r => r.cas === cm[1]) || rows.push({name: nm || '(name not on same line)', cas: cm[1], conc: clean(pct).replace(/(\d),(\d)/g, '$1.$2').replace(/\s*%?$/, '%')});
        continue;
      }
    }
    // "Chemical Name  CAS  OSHA PEL  ACGIH TLV  Weight %": the percentage is the last column, so exposure limits ("2mg/m³") before it are not read.
    if (percentLast && !lead && !middle) {
      const last = lines[i].slice(cm.index + cm[1].length).match(/\s((?:[<>]=?|[≤≥~])?\s*\d+(?:\.\d+)?(?:\s*(?:-|–|to)\s*(?:<=?|≤)?\s*\d+(?:\.\d+)?)?)\s*%?\s*$/);
      if (last) { rows.some(r => r.cas === cm[1]) || rows.push({name: name || '(name not on same line)', cas: cm[1], conc: clean(last[1]).replace(/\s*%?$/, '%')}); continue; }
    }
    const nextPct = j => lines[j] && !/\d{2,7}-\d{2}-\d/.test(lines[j]) && /^[<>≤≥~]?\s*\d/.test(lines[j]) ? lines[j] : '';
    const own = lines[i].slice(cm.index + cm[1].length), unclassed = own.replace(GHS_CLASS, ' ');
    // Classification text after the CAS number: its percentage, if any, is on a later line of its own.
    const below = unclassed !== own && !/\d/.test(unclassed) ? [1, 2, 3].map(k => (lines[i + k] || '').match(PCT_LINE)).find((m, k) => m && PCT_SHAPE(m[1]) && ![1, 2, 3].slice(0, k + 1).some(q => /\d{2,7}-\d{2}-\d/.test(lines[i + q] || ''))) : null;
    const after = below ? ' ' + below[1] : unclassed + ' ' + nextPct(i + 1);
    const dotted = after.replace(/(\d),(\d{1,4})(?!\d)/g, '$1.$2'); // European decimal comma
    const cc = dotted.match(/((?:[<>]=?|[≤≥~])?\s*\d+(?:\.\d+)?\s*%?\s*(?:(?:-|to|–)\s*(?:<=?|≤)?\s*\d+(?:\.\d+)?)?\s*%?)\s*(?:w\/w|wt\.?\s*%?|weight|by weight|%weight)?/i);
    // A lone number with no %, < or range may be a category or column number, so it is left without a % sign.
    const raw = lead || middle ? clean((lead || middle)[1]) : !percentFirst && !percentMiddle && cc && /\d/.test(cc[1]) ? clean(cc[1]) : '';
    let column = percentColumn && raw && dotted.trim().startsWith(raw); // the headings put the % column right after the CAS number
    let tailRaw = '';
    if (percentColumn && !column && !name) { // "CAS number  %  Chemical name" tables print the number first, then the name, then the percentage
      const tail = dotted.trim().match(/^([A-Za-z(\[][^]*?)\s+((?:[<>≤≥~]\s*)?\d+(?:\.\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?)\s*%?$/);
      if (tail) { name = clean(tail[1]); tailRaw = clean(tail[2]); }
    }
    const conc = tailRaw ? tailRaw.replace(/\s*%?$/, '%') : lead || middle || column ? raw.replace(/\s*%?$/, '%') : !raw ? '' : /[%<>≤≥~]|\d\s*(?:-|to|–)/.test(raw) ? raw.replace(/\s*%?$/, '%') : raw;
    if (!rows.some(r => r.cas === cm[1])) rows.push({name: name || '(name not on same line)', cas: cm[1], conc});
  }
  // A column of bare numbers that adds up to a whole composition is a percentage column.
  const total = rows.reduce((n, r) => n + (/^\d+(?:\.\d+)?$/.test(r.conc) ? Number(r.conc) : NaN), 0);
  if (rows.length > 1 && total >= 90 && total <= 101) for (const r of rows) r.conc += '%';
  // "nickel 65 7440-02-0": the number sits at the end of the name. When every such number adds up to a whole composition it is the percentage.
  const trailing = rows.map(r => r.conc ? null : r.name.match(/^(.*\S)\s+(\d+(?:\.\d+)?)$/));
  if (rows.length > 1 && trailing.every(Boolean)) {
    const sum = trailing.reduce((n, m) => n + Number(m[2]), 0);
    if (sum >= 90 && sum <= 101.5) rows.forEach((r, i) => { r.name = trailing[i][1]; r.conc = trailing[i][2] + '%'; });
  }
  return rows;
}

function cat(text, re) { const m = String(text).match(re); return m ? m[1] : ''; }

// ---- hazard recognition: H-codes, GHS class tables, standard hazard phrases, and pre-GHS R-phrases ------------------------------
const CLASS_RULES = [
  [/\baerosols?\s*-\s*category\s*([123])\b/i, m => ({1: 'H222', 2: 'H223', 3: 'H229'}[m[1]])],
  [/flammable liquids?\b[^\d\n]{0,30}?(\d)\b/i, m => ({1: 'H224', 2: 'H225', 3: 'H226', 4: 'H227'}[m[1]])],
  [/flammable aerosols?\b[^\d\n]{0,30}?(\d)\b/i, m => ({1: 'H222', 2: 'H223'}[m[1]])],
  [/flammable gas(?:es)?\b[^\d\n]{0,30}?(\d)\b/i, m => ({1: 'H220', 2: 'H221'}[m[1]])],
  [/flammable solids?\b[^\d\n]{0,30}?(\d)\b/i, () => 'H228'],
  [/oxidi[sz]ing (?:liquids?|solids?)\b[^\d\n]{0,30}?(\d)\b/i, m => (m[1] === '1' ? 'H271' : 'H272')],
  [/oxidi[sz]ing gas(?:es)?\b/i, () => 'H270'],
  [/pyrophoric (?:liquids?|solids?|gas)/i, () => 'H250'],
  [/self[- ]heating\b[^\d\n]{0,30}?(\d)\b/i, m => (m[1] === '1' ? 'H251' : 'H252')],
  [/(?:in contact with water|water[- ]reactive)[^\d\n]{0,50}?(\d)\b/i, m => (m[1] === '1' ? 'H260' : 'H261')],
  [/organic peroxides?\b[^\n]{0,20}?type\s*([a-g])\b/i, m => ({a: 'H240', b: 'H241'}[m[1].toLowerCase()] || 'H242')],
  [/(?:gases? under pressure|compressed gas|liquefied gas|dissolved gas)/i, () => 'H280'],
  [/refrigerated liquefied gas/i, () => 'H281'],
  [/corrosive to metals?/i, () => 'H290'],
  [/acute toxicity[^\n]{0,30}?\boral\b[^\d\n]{0,30}?(\d)\b/i, m => ({1: 'H300', 2: 'H300', 3: 'H301', 4: 'H302'}[m[1]])],
  [/acute toxicity[^\n]{0,30}?\bdermal\b[^\d\n]{0,30}?(\d)\b/i, m => ({1: 'H310', 2: 'H310', 3: 'H311', 4: 'H312'}[m[1]])],
  [/acute toxicity[^\n]{0,30}?\binhalation\b[^\d\n]{0,30}?(\d)\b/i, m => ({1: 'H330', 2: 'H330', 3: 'H331', 4: 'H332'}[m[1]])],
  [/skin corrosion[^\d\n]{0,40}?(\d)[abc]?\b/i, m => (m[1] === '1' ? 'H314' : 'H315')],
  [/skin irritation\b/i, () => 'H315'], [/eye irritation\b/i, () => 'H319'], [/serious eye damage[^\d\n]{0,40}?1\b/i, () => 'H318'],
  [/(?:skin|dermal) sensiti[sz]/i, () => 'H317'], [/respiratory sensiti[sz]/i, () => 'H334'],
  [/carcinogenicity[^\d\n]{0,30}?(\d)/i, m => (m[1] === '2' ? 'H351' : 'H350')], [/germ cell[^\d\n]{0,30}?(\d)/i, m => (m[1] === '2' ? 'H341' : 'H340')],
  [/reproductive toxicity[^\d\n]{0,30}?(\d)/i, m => (m[1] === '2' ? 'H361' : 'H360')],
  [/single exposure[^\d\n]{0,20}?(\d)/i, m => ({1: 'H370', 2: 'H371', 3: 'H335'}[m[1]])], [/(?:repeated|prolonged) exposure[^\d\n]{0,20}?(\d)/i, m => ({1: 'H372', 2: 'H373'}[m[1]])],
  [/aspiration hazard/i, () => 'H304'],
];
const PHRASES = [
  [/extremely flammable aerosol/i, 'H222'], [/\bflammable aerosol/i, 'H223'], [/extremely flammable liquid/i, 'H224'], [/highly flammable liquid/i, 'H225'],
  [/flammable liquid and vapou?r/i, 'H226'], [/combustible liquid/i, 'H227'], [/extremely flammable gas/i, 'H220'], [/\bflammable gas\b/i, 'H221'], [/flammable solid/i, 'H228'],
  [/may cause fire or explosion/i, 'H271'], [/may intensify fire/i, 'H272'],
  [/(?<!harmful or )fatal if swallowed(?! and enters)/i, 'H300'], [/fatal in contact with skin/i, 'H310'], [/fatal if inhaled/i, 'H330'],
  [/toxic if swallowed/i, 'H301'], [/toxic in contact with skin/i, 'H311'], [/toxic if inhaled/i, 'H331'],
  [/causes severe skin burns/i, 'H314'], [/contains gas under pressure/i, 'H280'], [/(?<!may be )harmful if swallowed/i, 'H302'], // "May be harmful" is H303
  [/causes skin irritation/i, 'H315'], [/causes serious eye irritation/i, 'H319'], [/may cause an allergic skin reaction/i, 'H317'],
];
const RPHRASE = {12: 'H224', 11: 'H225', 10: 'H226', 8: 'H272', 34: 'H314', 35: 'H314', 22: 'H302', 25: 'H301', 28: 'H300', 21: 'H312', 24: 'H311', 27: 'H310', 20: 'H332', 23: 'H331', 26: 'H330', 36: 'H319', 37: 'H335', 38: 'H315', 41: 'H318', 43: 'H317', 42: 'H334', 40: 'H351', 45: 'H350', 49: 'H350', 48: 'H373', 62: 'H361', 63: 'H361'};
const NEG = /(?:\bnot\b|\bnon[- ]|\bno\b|\bnor\b|\bwithout\b)[^.\n]{0,25}$/i;

const OLD_PHRASES = [
  // Pre-GHS risk-phrase wording (R23-R28, R34-R35) printed as words: these are code hazards and stay with the product.
  [/very toxic (?:by inhalation|if inhaled)/i, 'H330'], [/(?<!very )toxic (?:by inhalation|if inhaled)/i, 'H331'],
  [/very toxic if swallowed/i, 'H300'], [/(?<!very )toxic if swallowed/i, 'H301'], [/(?<!very )toxic in contact with skin/i, 'H311'],
  [/\bcauses (?:severe )?burns\b/i, 'H314'],
  [/harmful if inhaled/i, 'H332'], [/(?<!may be )harmful (?:or fatal )?if (?:swallowed|ingested|inhaled or ingested)/i, 'H302'],
  [/may cause (?:an )?allergic (?:skin )?(?:and respiratory )?(?:skin )?reaction/i, 'H317'], [/may cause cancer/i, 'H350'],
  [/(?:causes?|may cause) (?:severe |serious )?(?:eye[^.]{0,40}irritation|irritation (?:of|to) (?:the )?eyes)/i, 'H319'],
  [/may irritate (?:the )?eyes/i, 'H319'],
  [/(?:causes?|may cause) (?:moderate |mild )?(?:[a-z, ]{0,20})?skin[^.]{0,40}irritation/i, 'H315'],
];
function gatherHazards(s2) {
  const found = new Map(); // code -> {via, text}
  const add = (code, via, text) => { if (code && !found.has(code)) found.set(code, {via, text: clean(text).slice(0, 90)}); };
  for (const m of s2.matchAll(/\bH(2\d\d|3\d\d|4\d\d)(?![0-9A-Za-z])/g)) {
    const code = 'H' + m[1];
    const line = s2.slice(Math.max(s2.lastIndexOf('\n', m.index) + 1, m.index - 40), m.index + 60).split('\n')[0]; // the code's own line, not the one above it
    if (/\(H\d00s\)/i.test(s2.slice(m.index - 1, m.index + 8))) continue;
    add(code, 'code', line);
  }
  const lines = s2.split('\n').map(clean).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    for (const [re, fn] of CLASS_RULES) {
      const m = l.match(re);
      if (!m || NEG.test(l.slice(0, m.index))) continue;
      const code = fn(m);
      if (code) add(code, 'class', l);
    }
    for (const [re, code] of PHRASES) {
      const m = l.match(re);
      if (m && !NEG.test(l.slice(0, m.index))) add(code, 'phrase', l);
    }
  }
  if (!found.size) { // older warning-label wording, used only when nothing more exact was found
    const flat = clean(s2.replace(/\n/g, ' '));
    for (const [re, code] of OLD_PHRASES) { const m = flat.match(re); if (m && !NEG.test(flat.slice(Math.max(0, m.index - 30), m.index))) add(code, 'phrase', m[0]); }
  }
  if (!found.size) {
    const rl = s2.match(/(?:classified|risk phrases?|r[- ]phrases?)[^\n]*?((?:\bR\s?\d{1,2}(?:\/\d{1,2})*\b[\s,;]*)+)/i);
    if (rl) for (const n of rl[1].match(/\d{1,2}/g) || []) if (RPHRASE[Number(n)]) add(RPHRASE[Number(n)], 'r-phrase', 'R' + n);
  }
  return found;
}

/** H-codes in a text, with the shorthand "H225-319-332" (or "H302, 312") read as H225, H319 and H332. */
export function hCodes(text) {
  const out = [];
  for (const m of String(text ?? '').matchAll(/\bH([23]\d\d)(?![0-9A-Za-z])((?:\s*[-\/]\s*[23]\d\d(?![0-9A-Za-z]))*)/g)) {
    out.push('H' + m[1]);
    for (const n of (m[2] || '').match(/[23]\d\d/g) || []) out.push('H' + n);
  }
  return [...new Set(out)];
}

/** The H-codes the ingredient section prints on each ingredient's row: from its CAS number up to the next CAS number. */
function rowCodes(s3) {
  const map = {};
  let cur = null;
  for (const line of String(s3 ?? '').split('\n')) {
    const cas = (dashCas(line).match(/\b\d{2,7}-\d{2}-\d\b/g) || []).filter(validCas);
    if (cas.length) cur = cas[cas.length - 1];
    if (cur) for (const c of hCodes(line)) (map[cur] ||= []).includes(c) || map[cur].push(c);
  }
  return map;
}

/** Read one SDS. `pages` is [{number,text}] for that SDS. */
export function readSds(pages0, opts = {}) {
  const pages = pages0.map(p => ({...p, text: dashCas(despace(p.text))}));
  const S = splitSections(pages);
  // Pre-GHS layout (e.g. 3M MSDS): Section 2 is ingredients and Section 3 is "Hazards identification".
  let oldHazards = false, oldWhere = '';
  if (!S[2]) {
    const all = pages.map(p => p.text).join('\n');
    const head = /^\W*(?:SECTION\s*)?(?:3|III)\s*[.:)\-–—]*\s*HAZARDS?\s+IDENTIFI\w*[^\n]*/im; // "Identificaiton" is a common misspelling
    const m = all.match(new RegExp(head.source + '\\n([\\s\\S]*?)(?=^\\W*(?:SECTION\\s*)?(?:4|IV)\\s*[.:)\\-–—]*\\s*FIRST)', 'im'));
    // Older still: no hazard section at all, only an "Emergency Overview" block ahead of the ingredients.
    const o = m ? null : all.match(/^\W*EMERGENCY\s+OVERVIEW\b[:\s]*([\s\S]{0,2500}?)(?=^\W*SECTION\s*\d)/im);
    const hit = m || o;
    if (hit) {
      const page = pages.find(p => (m ? head : /EMERGENCY\s+OVERVIEW/i).test(p.text))?.number ?? 1;
      S[2] = {text: hit[1], page, pages: [page]};
      oldHazards = true;
      oldWhere = m ? 'Section 3' : 'Emergency Overview';
    }
  }
  // "OSHA Defined Hazards: (Pyrophoric gas, Simple asphyxiant, Combustible dust)" names the categories on a form; it assigns none.
  const s2 = (S[2]?.text ?? '').replace(/OSHA[- ]defined hazards?\s*:?\s*\([^)]*\)/gi, ' '), s3 = ingredientText(S, pages), s7 = S[7]?.text ?? '', s9 = propertyText(S, pages.map(p => p.text).join('\n')).replace(/(?<![\d.])(\d) (\d{1,2}(?:\.\d)?)(?=\s*°)/g, '$1$2'), s10 = S[10]?.text ?? '', s14 = S[14]?.text ?? '';
  const questions = [];
  const where = (n) => (n === 2 && oldHazards ? oldWhere : 'Section ' + n) + ' (p.' + (S[n]?.page ?? '?') + ')';
  const fullText = pages.map(p => p.text).join('\n');
  const sparse = fullText.replace(/\s/g, '').length < 400;
  const garbled = unreadableText(pages);
  if (garbled) questions.push('The PDF text is not readable (its font has no text mapping). OCR the original, then process again.');
  else if (sparse) questions.push('SDS text is missing or too short to read. OCR the original, or enter the hazards by hand.');
  const oldForm = !S[2] && /^\s*Section\s+(?:I|II|III|IV|V|VI|VII|VIII)\b/im.test(fullText);
  if (!sparse && !garbled && oldForm) questions.push('This is the pre-2012 OSHA MSDS form (Sections I to VIII). Its layout is not read; enter the hazards by hand.');
  else if (!sparse && !garbled && !S[2]) questions.push('SDS Section 2 (Hazard identification) heading was not found. Enter the hazards by hand or check the document.');
  if (!sparse && !garbled && !S[9] && !oldForm && !(STRONG_LABEL.test(s9) && (flashPoint(s9) || physicalStateOf(s9)))) questions.push('SDS Section 9 (Physical and chemical properties) heading was not found. Flash point, pH and state could not be read.');

  let found = (garbled || sparse) ? new Map() : gatherHazards(s2);
  // Some layouts (two-column Oerlikon sheets) put the classification list ahead of the Section 2 title in the text order.
  if (!found.size && S[2] && S[1] && !garbled && !sparse && !oldHazards) found = gatherHazards(S[1].text + '\n' + s2);
  const codes = [...found.keys()];
  // Wordings that say the same thing as "not classified", including a label whose answer is printed on the next line.
  const NOT_CLASSIFIED_MORE = /classification\s*:?\s*not applicable\b|no need for classification|does not require a hazard warning label|hazard statements?(?:\(s\))?\s*:?\s*\n\s*(?:none|not applicable)\b/i;
  // Two-column layouts can print the Section 2 answer ahead of its heading, in the Section 1 text (as for hazard codes, below).
  // Transport, regulatory and NFPA lines are left out: "not classified for transport" says nothing about the hazards.
  const s2wide = !oldHazards && S[1] ? S[1].text.split('\n').filter(l => !/transport|shipping|\bDOT\b|IATA|IMDG|\bADR\b|TDG|regulat|NFPA|HMIS|WHMIS/i.test(l)).join('\n') + '\n' + s2 : s2;
  const notHazard = NOT_CLASSIFIED_MORE.test(s2) || (oldHazards ? /not (?:expected to be |considered )?(?:a )?health hazard|not classified as (?:a )?hazardous|non-?hazardous/i
    : /not (?:classified|a hazardous|considered hazardous|hazardous|a dangerous)|non[- ]?hazardous|no (?:known )?(?:significant )?hazards?\b|not regulated as hazardous|not a hazard|no risk exists to the health|no substances[^.]{0,110}hazardous|WHMIS\s*(?:class)?\s*:?\s*exempt|does not meet the criteria for classification|not dangerous according to|not be classifiable as hazardous|not classifiable as hazardous|do not consider this product[^.]{0,60}(?:physical|health) hazard|hazard statements?(?:\(s\))?\s*:?\s*(?:none|not applicable)\b|classification\s*:?\s*non[- ]?hazardous/i).test(s2wide);
  // Older forms print the flash point in Section 5 ("Flash Pt: 1.00 F  Method Used: Setaflash Closed Cup").
  const fp = flashPoint(s9) || flashPoint((S[5]?.text ?? '').replace(/\bflash\s*pt\b\.?/gi, 'Flash point')), bp = boilingPointF(s9);
  // IFC 202 puts Class IIIB at 200 °F (93 °C), so "greater than 93 °C" is Class IIIB.
  if (fp && fp.op === '>' && fp.f >= 199.4 && fp.f < 200) fp.f = 200;
  const state = physicalStateOf(s9) || physicalStateOf(s2) || '';
  const isAerosol = /aerosol/i.test(state) || (oldHazards && /aerosol (?:container|adhesive|spray|product)/i.test(fullText)) || codes.some(c => /^H22[239]$/.test(c)); // H229 (pressurized container) is an aerosol statement too
  const isLiquid = !isAerosol && (/liquid/i.test(state) || (!state && codes.some(c => /^H22[4-7]$/.test(c))));
  // A solid the sheet itself describes as a powder or dust. The code's toxic and highly toxic definitions are tested on a dust,
  // not on a vapour, so for these the GHS inhalation category converts to the code's limits differently (rule R25, owner decision).
  const isArticle = /\bas a solid article\b|physical state\s*:?\s*(?:wire|rod|bar|plate|sheet|ingot)s?\b|product use\s*:?\s*welding (?:wire|rod|electrode)/i.test(fullText);
  const dustForm = /solid|powder/i.test(state) && !isAerosol && !isArticle
    && /\b(?:powder(?:ed|s)?|pulver\w*|\bdusts?\b|fines)\b/i.test(s9 + '\n' + (S[1]?.text ?? '') + '\n' + s2);
  const hazards = [];
  const via = {code: 'hazard statement', class: 'GHS class table', phrase: 'standard hazard wording', 'r-phrase': 'pre-GHS R-phrase'};
  const evidence = (only) => {
    const list = (only || codes).map(c => c + ' (' + (via[found.get(c)?.via] || '') + (found.get(c)?.text ? ': "' + found.get(c).text + '"' : '') + ')');
    return where(2) + ': ' + (list.length ? list.slice(0, 4).join('; ') : 'no hazard statements');
  };
  const ref = /NFPA/i.test(opts.basis || '') ? opts.basis + (opts.edition ? ' ' + opts.edition : '') + ', NFPA 400 hazard definitions'
    : 'IBC/IFC' + (opts.edition ? ' ' + opts.edition : '') + ' (IBC Chapter 2 definitions, Sections 307 and 414; IFC Section 202 and Chapter 50; 2024 IFC Appendix E)';
  const mk = (type, classification, category, ev, rationale) => hazards.push({
    type, classification, category, sdsEvidence: ev, codeReference: ref,
    rationale: 'Read by fixed rules from the SDS (no AI). ' + rationale + ' Reviewer validation required.', databaseChecks: [],
  });
  if (codes.length && found.get(codes[0]) && [...found.values()].every(v => v.via === 'r-phrase')) questions.push('Hazards were read from pre-GHS R-phrases (old-format SDS). Verify them.');
  if (codes.length && [...found.values()].every(v => v.via === 'phrase')) questions.push('Hazards were recognised from standard hazard wording only (no H-codes or class table). Verify them.');

  // Liquids: the code class follows flash point and boiling point (IFC 202), not the GHS category.
  const flamCode = codes.find(c => /^H22[4-7]$/.test(c));
  if (!isAerosol && ((isLiquid && fp && fp.f !== null) || flamCode)) {
    if (fp && fp.f !== null && (isLiquid || flamCode)) {
      const f = fp.f;
      const evd = where(9) + ': ' + fp.text + (bp !== null ? '; boiling point about ' + Math.round(bp) + ' °F' : '');
      const edge = fp.op === '>' ? ' (reported as a minimum or lower bound, so the stricter class is taken)' : fp.op === '<' ? ' (reported as an upper bound)' : '';
      let typ, cls;
      if (f < 100) {
        typ = 'Flammable liquid';
        if (f < 73 && bp !== null) cls = bp < 100 ? 'Class IA' : 'Class IB';
        else if (f < 73) { cls = 'Class IB'; questions.push('Flash point is below 73 °F but no boiling point was read: Class IA (boiling point below 100 °F) was not ruled out. Confirm the boiling point.'); }
        else cls = 'Class IC';
      } else { typ = 'Combustible liquid'; cls = f < 140 ? 'Class II' : f < 200 ? 'Class IIIA' : 'Class IIIB'; }
      if (fp.op === '<' && f >= 100) questions.push('Flash point is reported only as an upper bound; confirm the class.');
      mk(typ, cls, 'Physical', evidence(flamCode ? [flamCode] : []) + '. ' + evd,
        'Flash point ' + Math.round(f) + ' °F' + edge + ' places the liquid in ' + typ.toLowerCase() + ' ' + cls + ' by the IFC 202 flash point and boiling point ranges, whatever its GHS category.');
    } else if (flamCode) {
      const map = {H224: ['Flammable liquid', 'Class IA', 'GHS Category 1 (H224)'], H225: ['Flammable liquid', 'Class IB', 'GHS Category 2 (H225)'], H226: ['Flammable liquid', 'Class IC', 'GHS Category 3 (H226)'], H227: ['Combustible liquid', 'Class IIIA', 'GHS Category 4 (H227)']};
      const [t, c, g] = map[flamCode];
      questions.push('No flash point was read from Section 9, so the ' + t.toLowerCase() + ' class was taken from ' + g + ' and is approximate (' + (flamCode === 'H225' ? 'Class IB or IC' : flamCode === 'H226' ? 'Class IC or II' : c) + '). Confirm the flash point and boiling point.');
      mk(t, c, 'Physical', evidence([flamCode]), 'No flash point was found, so the class comes from the GHS category and may be one class off.');
    }
  } else if (!flamCode && !isAerosol && !/^(solid|gas)$/i.test(state) && !fp && /^(?:liquid|)$/i.test(state)
    && /(?:\bHMIS\b|\bNFPA\b|hazard\s*rating)[\s\S]{0,160}?(?:\bfire\b|flammability)\s*[:=]?\s*(?:F\s*=\s*)?4\b|(?:\bfire\b|flammability)\s*[:=]?\s*(?:F\s*=\s*)?4\b[\s\S]{0,80}?(?:\bHMIS\b|\bNFPA\b)/i.test(pages.map(p => p.text).join('\n'))) {
    // Rule R8: an NFPA or HMIS flammability rating of 4 is a flash point under 73 °F and a boiling point under 100 °F, which is Class IA. Used only when no flash point was read.
    mk('Flammable liquid', 'Class IA', 'Physical', 'NFPA or HMIS flammability rating 4; no flash point was read.', 'Flammability 4 means a flash point under 73 °F and a boiling point under 100 °F, which is Class IA. No flash point was read, so the strictest class is taken (rule R8).');
  } else if (flamCode && isAerosol) {
    questions.push('Flammable-liquid statement on an aerosol product: aerosols are classified by their own rules, not by flash point.');
  }

  if (oldHazards) {
    questions.push('Older (pre-2012) MSDS: hazards were read from its ' + oldWhere + ' wording. Verify them, or get the current SDS from the manufacturer.');
    if (isAerosol) {
      mk('Flammable aerosol', 'Level not determined', 'Physical', where(2) + ': aerosol product' + (fp && fp.f !== null ? '; ' + where(9) + ': ' + fp.text : ''), 'The SDS describes an aerosol but gives no aerosol level.');
      questions.push('Aerosol: the SDS gives no aerosol Level (1, 2 or 3). Determine it before using quantities.');
    }
  }

  const sev = (hi, lo) => { const i = codes.indexOf(lo); if (codes.includes(hi) && i >= 0) codes.splice(i, 1); };
  sev('H220', 'H221'); sev('H222', 'H223'); // the stricter category wins when both appear
  for (const c of codes) {
    if (/^H22[4-7]$/.test(c)) continue; // handled above
    const row = H[c];
    if (!row) continue;
    let [type0, cls0, category] = row;
    // Table E104.2: inhalation Category 2 is Toxic, Category 1 is Highly toxic. Without a category it stays Highly toxic.
    // Rule R25 (owner decision): on a powder or dust the category converts against the code's dust limits instead. OSHA's
    // 4-hour Category 2 range for a dust is 0.05 to 0.5 mg/L, which is 0.2 to 2 mg/L over one hour, at or under the 2 mg/L
    // highly toxic limit (IFC 202), so a Category 2 dust stays highly toxic.
    if (c === 'H330' && /inhal[^\n]{0,40}?category\s*2\b|H330[^\n]{0,30}?category\s*2\b/i.test(s2) && !/inhal[^\n]{0,40}?category\s*1\b/i.test(s2) && !dustForm) { type0 = 'Toxic'; cls0 = 'Acute inhalation Category 2'; }
    let type = type0, cls = cls0, why = 'Hazard recognised as ' + c + ' (' + type0 + ', ' + cls0 + ').';
    if (type === 'Oxidizer') {
      const cats = (s2.match(/oxidi[sz]ing (?:liquid|solid)s?[^\n]*/gi) || []).map(clean).slice(0, 3).join('; ');
      const k = cat(cats, /category\s*([123])|\b([123])\s*$/i);
      if (c === 'H271') { cls = 'Class 3'; why = 'H271 (GHS Category 1) is an oxidizer of Class 3 or Class 4; taken as Class 3 for screening.'; questions.push('Oxidizer from H271: confirm Class 3 or Class 4 (Class 4 is a detonation hazard with different rules).'); }
      else if (k === '3') { cls = 'Class 1'; why = 'H272 with GHS Category 3 corresponds to Class 1.'; }
      else if (k === '2') { cls = 'Class 2'; why = 'H272 with GHS Category 2 corresponds to Class 2.'; }
      else { cls = 'Class 2'; why = 'H272 without a readable category; taken as Class 2 for screening.'; questions.push('Oxidizer category (2 or 3) was not read; confirm Class 1 or Class 2.'); }
    }
    if (type === 'Corrosive') { cls = /liquid|solution|fluid/i.test(state) ? 'liquid' : /solid|powder/i.test(state) ? 'solid' : cls; if (cls === cls0) questions.push('Corrosive hazard: the physical state was not read, so liquid or solid could not be chosen.'); }
    if (type === 'Toxic' || type === 'Highly toxic') {
      const st = /liquid|solution|fluid/i.test(state) || (isAerosol && /physical state\s*:?\s*liquid/i.test(s9)) ? 'liquid' : /solid|powder|paste|grease/i.test(state) ? 'solid' : '';
      if (st) cls = st; else questions.push(type + ': the physical state was not read, so liquid or solid could not be chosen.');
      why += ' Acute toxicity Category ' + (type === 'Toxic' ? '3' : '1 or 2') + ' is taken as ' + type.toLowerCase() + '; confirm against the LD50/LC50 limits in the IFC definition.';
    }
    const dup = hazards.find(h => h.type === type && h.classification === cls);
    if (dup) { if (!dup.sdsEvidence.includes(c)) dup.sdsEvidence += ' ' + c + '.'; continue; }
    mk(type, cls, category, evidence([c]), why);
  }
  // Rule R25 (owner decision): "harmful if inhaled" on a powder or dust is a code toxic. H332 is GHS Category 4, whose
  // 4-hour range for a dust is 1.0 to 5.0 mg/L (OSHA 1910.1200 Appendix A, Table A.1.3); over one hour that is 4 to 20 mg/L,
  // inside the IFC 202 toxic band for a dust (over 2 and up to 20 mg/L). On a liquid, gas or aerosol H332 is not a code hazard.
  if (dustForm && codes.includes('H332') && !hazards.some(h => h.type === 'Toxic' || h.type === 'Highly toxic')) {
    mk('Toxic', 'solid', 'Health', evidence(['H332']) + '. ' + where(9) + ': the product is a powder or dust.',
      'Rule R25: H332 is acute inhalation Category 4. For a dust that is a 4-hour LC50 of 1.0 to 5.0 mg/L, which is 4 to 20 mg/L over one hour, within the toxic band of the IFC definition (over 2 and up to 20 mg/L for a dust, mist or fume).');
  }
  if (codes.includes('H302') && !codes.some(c => c === 'H300' || c === 'H301')) {
    const row = hazards.find(h => h.type === 'Toxic');
    if (row && !codes.some(c => c === 'H311' || c === 'H331')) row.confirm = true;
    const ld = String(S[11]?.text ?? '').split('\n').map(clean).filter(l => /LD\s*50/i.test(l) && /oral|mg\s*\/\s*kg/i.test(l)).slice(0, 4);
    questions.push('H302 (harmful if swallowed): toxic only if the oral LD50 is 500 mg/kg or less. ' + (ld.length ? 'Section 11 reads: ' + ld.join('; ') + '.' : 'No oral LD50 was read from Section 11.'));
  }

  // "No hazard" is concluded only when Section 2 says so. Silence is a question, never a conclusion.
  if (!hazards.length && !sparse && !garbled && S[2]) {
    const sentence = (s2wide === s2 ? s2 : s2wide).split('\n').map(clean).find(l => /not expected to be a health hazard|no risk exists to the health|not (?:classified|a hazardous|considered|hazardous|a dangerous)|non[- ]?hazardous|no hazards?\b|not a hazard|no substances[^.]{0,110}hazardous|WHMIS\s*(?:class)?\s*:?\s*exempt|does not meet the criteria for classification|not dangerous according to|not be classifiable as hazardous|not classifiable as hazardous|do not consider this product[^.]{0,60}(?:physical|health) hazard|hazard statements?(?:\(s\))?\s*:?\s*(?:none|not applicable)\b|classification\s*:?\s*non[- ]?hazardous/i.test(l)) || clean((s2.match(NOT_CLASSIFIED_MORE) || [''])[0].replace(/\n/g, ' '));
    if (notHazard && !codes.length && sentence) mk('No applicable code hazard identified', 'Not applicable', 'Not applicable', where(2) + ': ' + sentence, 'Section 2 states the product is not classified as hazardous.');
    else if (codes.length && codes.every(c => NOT_LISTED.test(c))) mk('No applicable code hazard identified', 'Not applicable', 'Not applicable', evidence(codes), 'The statements read (' + codes.join(', ') + ') are not corrosive, toxic or highly toxic (IBC Table 307.1(2)) and are not a physical hazard.');
    else if (!codes.length) questions.push('No hazard statement, GHS class or hazard wording could be read from Section 2, and it does not say "not hazardous". Check the SDS by hand.');
  }

  // Rule R16 (owner decision): a sheet whose hazard section could not be read, but which states plainly that the product is not hazardous, is taken at its word.
  // Every CAS number on it still goes through the CAS check. Transport lines are ignored, and a hedged "essentially non-hazardous" does not count.
  const unreadQ = /^(?:SDS Section 2 \(Hazard identification\) heading was not found|No hazard statement, GHS class or hazard wording|This is the pre-2012 OSHA MSDS form)/;
  // A flammable or combustible liquid class read from the flash point does not stop it: that class stays, as the SDS's own data.
  const flashOnly = hazards.every(h => /^(?:Flammable|Combustible) liquid$/.test(h.type) && /flash point/i.test(h.sdsEvidence + ' ' + h.rationale));
  if (flashOnly && !sparse && !garbled && questions.some(q => unreadQ.test(q))) {
    const flat = fullText.split('\n').filter(l => !/transport|shipping|\bDOT\b|IATA|IMDG|\bADR\b|\bTDG\b/i.test(l)).join(' ').replace(/\s+/g, ' ');
    const said = flat.match(/(?<!essentially )\b(?:not hazardous according to[^.]{0,60}(?:OSHA|hazard communication)|not (?:a )?hazardous (?:chemical|material|product)[^.]{0,40}(?:OSHA|1910\.1200|hazard communication)|not controlled under the HCS|(?:are |is )non-hazardous, non-flammable|not harmful to health[^.]{0,80}|does not meet the criteria for classification|not classified as hazardous)/i);
    if (said) {
      for (let k = questions.length - 1; k >= 0; k--) if (unreadQ.test(questions[k]) || (/^SDS Section 9 \(Physical/.test(questions[k]) && /fire hazard|non-flammable/i.test(said[0]))) questions.splice(k, 1);
      if (!hazards.length) mk('No applicable code hazard identified', 'Not applicable', 'Not applicable', 'SDS text: "' + clean(said[0]).slice(0, 140) + '"', 'Rule R16: the hazard section could not be read, but the SDS states the product is not hazardous. Its CAS numbers are still checked.');
    }
  }
  if (oldHazards && /\bflammable\b(?!\s*(?:limit|range))/i.test(s2.replace(/(?:non|not)(?:[- ]classified as)?[- ]?flammable/gi, '')) && !hazards.some(h => /flammable|combustible/i.test(h.type))) questions.push('The SDS warns that the product is flammable, but no flash point class was read. Classify it by hand.');
  if (/(?:may )?form combustible dust|^\s*combustible dust\s*$/im.test(s2) && !hazards.some(h => h.type === 'Combustible dust')) {
    const i = hazards.findIndex(h => h.type === 'No applicable code hazard identified'); if (i >= 0) hazards.splice(i, 1);
    const k = questions.findIndex(q => q.startsWith('No hazard statement')); if (k >= 0) questions.splice(k, 1);
    mk('Combustible dust', 'Not tabulated by quantity', 'Physical', where(2) + ': the SDS warns of combustible dust', 'The SDS says the product can form combustible dust.');
    questions.push('Combustible dust: confirm by test data or a dust hazard analysis for the way the material is used.');
  }
  if (!state && !isAerosol && fp && fp.f !== null && !hazards.some(h => /flammable|combustible/i.test(h.type))) questions.push('A flash point of ' + Math.round(fp.f) + ' °F was read but the physical state was not. If this is a liquid it has a flammable or combustible liquid class: confirm.');
  // Irritants and sensitizers are not code hazards, so the old-format and wording-only cautions do not hold such a sheet. Anything in the
  // hazard section that hints at more (or any other open question) still does.
  const irritantOnly = codes.length && codes.every(c => /^H(315|317|319|320|334|335)$/.test(c)) && hazards.every(h => h.type === 'No applicable code hazard identified')
    && !/\bfatal\b|\btoxic\b|poison|corrosi|\bburns?\b|cancer|carcinogen|mutagen|reproduct|damage|necrosis|\bfire\b|flammab|explos/i.test(s2);
  // A sheet that states outright the product is not hazardous, with only irritant wording beside it, needs no wording check.
  const statedNone = /\b(?:material|product|mixture|substance) is not (?:classified as )?hazardous\b/i.test(s2) && codes.every(c => /^H(315|316|317|319|320|335)$/.test(c))
    && hazards.every(h => h.type === 'No applicable code hazard identified' || /^(?:Flammable|Combustible) liquid$/.test(h.type));
  if (statedNone) for (let i = questions.length - 1; i >= 0; i--) if (/standard hazard wording only/.test(questions[i])) questions.splice(i, 1);
  if (irritantOnly) for (let i = questions.length - 1; i >= 0; i--) if (/^Older \(pre-2012\) MSDS|standard hazard wording only/.test(questions[i])) questions.splice(i, 1);
  const comps = components(s3);
  // A code hazard named for an ingredient but not shown for the product turns on concentration, so a person decides it.
  if (!sparse && !garbled) {
    const mine = [...found.keys()];
    const extra = hCodes(s3).filter(c => H[c] && c !== 'H229' && !mine.includes(c));
    if (extra.length) questions.push('Ingredient hazard to confirm: Section 3 lists ' + extra.map(c => c + ' (' + H[c][0].toLowerCase() + ')').join(', ') + ' for an ingredient, not shown for the product. Concentration decides' + (comps.length ? ': ' + comps.slice(0, 8).map(c => c.name + ' ' + c.cas + ' ' + (c.conc || 'percentage not read')).join('; ') : '') + '.');
  }
  const m = {
    components: comps.map(c => c.name + ' (CAS ' + c.cas + ')' + (c.conc ? ' ' + c.conc : '')).join('; '),
    concentration: comps.filter(c => c.conc).map(c => c.conc).join('; '),
    ph: phOf(s9),
    physicalState: state,
    softSolid: SOFT.test(s9),
    // ASTM D4359 is the code's own test for whether a material is a liquid or a solid.
    testedSolid: /\bis a solid\b[^\n]{0,20}ASTM\s*D\s*-?\s*4359/i.test(s9),
    powderForm: /\b(?:powder(?:ed|s)?|pulver|granul\w*|flakes?|thermal spray)\b/i.test(s9 + '\n' + (S[1]?.text ?? '')),
    dustForm,
    // The sheet itself calls the product a solid article or a wire, rod or bar (rule R15).
    solidArticle: /\bas a solid article\b|physical state\s*:?\s*(?:wire|rod|bar|plate|sheet|ingot)s?\b|product use\s*:?\s*welding (?:wire|rod|electrode)/i.test(fullText),
    incompatibilities: '', storageInformation: '', generalNotes: '',
    hazards, questions,
    casSection3: comps.map(c => c.cas),
    section3Codes: rowCodes(s3), // H-codes printed on each ingredient's own row, by CAS number
    // The ingredient section says outright that the product has no hazardous ingredient ("does not contain hazardous chemicals at or above a
    // reportable level", "Contains no hazardous ingredients") and names no CAS number or withheld ingredient.
    section3Empty: !!S[3] && !sparse && !garbled && !/\b\d{2,7}-\d{2}-\d\b/.test(dashCas(s3)) && !/trade secret|proprietary|confidential|withheld|not disclosed/i.test(s3)
      && /\b(?:does not contain (?:any )?(?:hazardous|reportable)|contains no hazardous|no hazardous (?:ingredients|components|substances))\b/i.test(S[3].text),
    casSection3Text: [...new Set(dashCas(s3).match(/\b\d{2,7}-\d{2}-\d\b/g) || [])].filter(validCas), // every CAS printed in the ingredient section, read into a row or not
    productOral: productOral(S[11]?.text),
    oralLow: lowestOral(S[11]?.text),
    secretIngredient: s3.split('\n').some(l => /trade secret|proprietary|confidential/i.test(l) && !/\d{2,7}-\d\d-\d|percentage|concentration|exact|withheld|has been/i.test(l)),
    flashPointF: fp?.f ?? null, boilingPointF: bp,
    readable: !garbled && !sparse,
  };
  const incLine = (s10 + '\n' + s7).split('\n').map(clean).find(l => /^[A-Z]/.test(l) && /^incompatib\w*(?:\s+(?:with\s+)?(?:other\s+)?(?:materials?|products?|substances?))?\b/i.test(l) && l.length > 18 && !/^incompatib\w*\s*[:\-]?\s*$/i.test(l));
  if (incLine) {
    const v = clean(incLine.replace(/^incompatib\w*(?:\s+(?:with\s+)?(?:other\s+)?(?:materials?|products?|substances?))?\s*[:\-]?\s*/i, ''));
    if (v && !/^(?:not applicable|n\/?a|none|no data|not available)/i.test(v)) m.incompatibilities = v.slice(0, 400) + ' (SDS Section 10)';
  }
  const stm = s7.replace(/\n/g, ' ').match(/\b(?:Store|Keep|Storage)\b[^.]{8,200}\./);
  if (stm) m.storageInformation = clean(stm[0]).slice(0, 300) + ' (SDS Section 7)';
  const un = (s14.match(/\bUN\s?-?\s?(\d{4})\b/i) || [])[1];
  const sn = s14.match(/(?:proper shipping name|shipping description)[^:\n]*[:\s]+([^\n]+)/i);
  const dc = s14.match(/(?:hazard class(?:\(es\))?|dot class)[^:\n\d]*[:\s]+(\d(?:\.\d)?)\b/i);
  const pg = s14.match(/packing group[^:\n]*[:\s]+(I{1,3}|N\/A)\b/i);
  const notReg = /not (?:regulated|a regulated|dangerous goods)/i.test(s14);
  if (un || sn || notReg) m.generalNotes = 'Transport (Section 14): ' + (un ? 'UN' + un + '; ' : '') + (sn && !notReg ? clean(sn[1]).slice(0, 120) + '; ' : '') + (dc ? 'class ' + dc[1] + '; ' : '') + (pg ? 'packing group ' + pg[1] + '; ' : '') + (notReg && !un ? 'not regulated as a hazardous material' : '');
  m.generalNotes = clean(m.generalNotes).replace(/;$/, '');
  return m;
}
