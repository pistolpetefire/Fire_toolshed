// No-AI SDS reader. Reads Sections 2, 3, 7, 9, 10 and 14 of an extracted SDS by fixed rules and returns an analysis-shaped
// record (components, CAS, concentration, pH, physical state, hazards with evidence, questions). It never calls the network or an AI.
// Every hazard it writes cites the SDS section and page it came from. A reviewer still validates the result.
import {validCas} from './cas.mjs';

// Some PDFs (monospace, or text drawn one word at a time) come out of the reader with every word gap three spaces wide.
// When wide gaps outnumber single spaces, the wide gaps are word gaps, so collapse them. Genuine two-column layouts keep theirs.
export function despace(value) {
  const t=String(value??''),wide=(t.match(/ {3,}/g)||[]).length,single=(t.match(/(?<! ) (?! )/g)||[]).length;
  return wide>single?t.replace(/[ \t]{2,}/g,' '):t;
}
const clean = s => String(s ?? '').replace(/ /g, ' ').replace(/[ \t]+/g, ' ').trim();
const TITLES = {
  1: /identif|product and company/i, 2: /hazard/i, 3: /composition|ingredient/i, 4: /first.?aid/i, 5: /fire.?fight/i,
  6: /accidental|release/i, 7: /handling|storage/i, 8: /exposure|personal protect/i, 9: /physical|chemical prop/i,
  10: /stability|reactiv/i, 11: /toxicolog/i, 12: /ecolog/i, 13: /disposal/i, 14: /transport/i, 15: /regulat/i, 16: /other information/i,
};
const HEAD = /^\s*(?:SECTION\s*)?0?(\d{1,2})\s*[.:\-–—)]?\s*([A-Za-z][^\n]*)$/i;

/** Split text into numbered SDS sections. `pages` is [{number,text}]; returns {n:{text,page}} where page is where the section starts. */
export function splitSections(pages) {
  const lines = [];
  for (const p of pages) for (const l of String(p.text ?? '').split('\n')) lines.push({t: l, page: p.number});
  const found = {};
  let from = 0;
  for (let n = 1; n <= 16; n++) {
    for (let i = from; i < lines.length; i++) {
      const m = lines[i].t.match(HEAD);
      if (m && Number(m[1]) === n && TITLES[n].test(m[2]) && m[2].length < 90 && !/\bwas (?:modified|added|deleted)\b/i.test(m[2])) {
        found[n] = {start: i, page: lines[i].page};
        from = i + 1;
        break;
      }
    }
  }
  const out = {};
  const keys = Object.keys(found).map(Number).sort((a, b) => a - b);
  keys.forEach((n, k) => {
    const end = k + 1 < keys.length ? found[keys[k + 1]].start : lines.length;
    const slice = lines.slice(found[n].start + 1, end);
    out[n] = {text: slice.map(l => l.t).join('\n'), page: found[n].page, pages: [...new Set(slice.map(l => l.page))]};
  });
  return out;
}

// ---- hazard statement table -------------------------------------------------------------------------------------------
// family: how the app types it. Physical or Health follows the IFC grouping.
const H = {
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
  H314: ['Corrosive', 'Skin corrosion Category 1', 'Health'], H318: ['Corrosive', 'Serious eye damage Category 1', 'Health'],
};
const OTHER_HEALTH = /^H(302|312|332|315|319|335|336|317|334|340|341|350|351|360|361|362|370|371|372|373)$/;

const num = s => Number(String(s).replace(/[−–]/g, '-'));
const toF = (v, u) => (/c/i.test(u) ? v * 9 / 5 + 32 : v);

/** Flash point in degrees F from Section 9 text. Returns {f, text, op, none} or null. */
export function flashPoint(text) {
  const lines = String(text ?? '').split('\n').map(clean);
  for (let i = 0; i < lines.length; i++) {
    if (!/flash\s*-?\s*point/i.test(lines[i])) continue;
    const chunk = lines[i] + ' ' + (lines[i + 1] || '');
    const body = chunk.replace(/.*?flash\s*-?\s*point/i, '');
    if (/^[\s:()a-z\-,\/.]*?(?:not applicable|n\/?a\b|none|no data|not available|not determined|not flammable|does not flash)/i.test(body.replace(/\(.*?\)/g, ' ')) && !/\d/.test(body.slice(0, 25))) return {f: null, text: clean(lines[i]), none: true};
    const fm = body.match(/(-?\d+(?:\.\d+)?)\s*\u00b0?\s*F\b/i), cm = body.match(/(-?\d+(?:\.\d+)?)\s*\u00b0?\s*C\b/i);
    if (fm || cm) {
      const f = fm ? num(fm[1]) : toF(num(cm[1]), 'C');
      const op = /[>\u2265]|greater than|minimum|\bmin\b/i.test(body) ? '>' : /[<\u2264]|less than/i.test(body) ? '<' : '';
      return {f, op, text: clean(lines[i]) + (lines[i + 1] && !(fm || cm) ? ' ' + lines[i + 1] : '')};
    }
  }
  return null;
}
export function boilingPointF(text) {
  const lines = String(text ?? '').split('\n').map(clean);
  for (let i = 0; i < lines.length; i++) {
    if (!/(?:initial\s+)?boiling\s*point/i.test(lines[i])) continue;
    const body = (lines[i] + ' ' + (lines[i + 1] || '')).replace(/.*?boiling\s*point(?: and boiling range| range)?/i, '');
    const m = body.match(/(-?\d+(?:\.\d+)?)\s*°?\s*([CF])\b/i);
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

export function physicalStateOf(text) {
  for (const l of String(text ?? '').split('\n').map(clean)) {
    const m = l.match(/^(?:physical (?:state|form)|general physical form|physical form|form|state|appearance(?:\s*\/\s*physical state)?)\b[^:]{0,20}[:\s]\s*(.*)$/i);
    if (!m) continue;
    const t = m[1].toLowerCase();
    if (/aerosol/.test(t)) return 'Aerosol';
    if (/\bgas\b/.test(t) && !/liquid/.test(t)) return 'Gas';
    if (/liquid|fluid|solution/.test(t)) return 'Liquid';
    if (/solid|powder|crystal|granul|pellet|flake|dust|paste|wax|tablet/.test(t)) return 'Solid';
  }
  return '';
}

/** Section 3 components: name, CAS and concentration from table lines. */
export function components(text) {
  const rows = [];
  const lines = String(text ?? '').split('\n').map(clean).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const cm = lines[i].match(/\b(\d{2,7}-\d{2}-\d)\b/);
    if (!cm || !validCas(cm[1])) continue;
    let name = clean(lines[i].slice(0, cm.index)).replace(/[|:]+$/, '').trim();
    if (!name || /^(?:cas|components?|ingredients?|chemical name)/i.test(name)) name = i > 0 && !/\d{2,7}-\d{2}-\d/.test(lines[i - 1]) && !/^(?:cas|components?|chemical|hazardous|ingredient|name)/i.test(lines[i - 1]) ? lines[i - 1] : '';
    const after = lines[i].slice(cm.index + cm[1].length) + ' ' + (lines[i + 1] && !/\d{2,7}-\d{2}-\d/.test(lines[i + 1]) && /^[<>≤≥~]?\s*\d/.test(lines[i + 1]) ? lines[i + 1] : '');
    const cc = after.match(/([<>≤≥~]?\s*\d+(?:\.\d+)?\s*(?:(?:-|to|–)\s*\d+(?:\.\d+)?)?\s*%?)\s*(?:w\/w|wt\.?\s*%?|weight|by weight|%weight)?/i);
    const conc = cc && /\d/.test(cc[1]) ? clean(cc[1]).replace(/\s*%?$/, '%') : '';
    if (!rows.some(r => r.cas === cm[1])) rows.push({name: name || '(name not on same line)', cas: cm[1], conc});
  }
  return rows;
}

function cat(text, re) { const m = String(text).match(re); return m ? m[1] : ''; }

/** Read one SDS. `pages` is [{number,text}] for that SDS. */
export function readSds(pages0, opts = {}) {
  const pages = pages0.map(p => ({...p, text: despace(p.text)}));
  const S = splitSections(pages);
  const s2 = S[2]?.text ?? '', s3 = S[3]?.text ?? '', s7 = S[7]?.text ?? '', s9 = S[9]?.text ?? '', s10 = S[10]?.text ?? '', s14 = S[14]?.text ?? '';
  const questions = [];
  const where = (n) => 'Section ' + n + ' (p.' + (S[n]?.page ?? '?') + ')';
  const fullText = pages.map(p => p.text).join('\n');
  const sparse = fullText.replace(/\s/g, '').length < 400;
  if (sparse) questions.push('SDS text is missing or too short to read. OCR the original, or enter the hazards by hand.');
  if (!sparse && !S[2]) questions.push('SDS Section 2 (Hazard identification) heading was not found. Enter the hazards by hand or check the document.');
  if (!sparse && !S[9]) questions.push('SDS Section 9 (Physical and chemical properties) heading was not found. Flash point, pH and state could not be read.');

  const codes = [...new Set((s2.match(/\bH\d{3}[A-Za-z]?\b/g) || []).map(c => c.toUpperCase().replace(/[A-Z]$/, '')))].filter(c => /^H[2-4]\d\d$/.test(c));
  const notHazard = /not (?:classified|a hazardous|considered hazardous|hazardous)|non-?hazardous|no (?:known )?(?:significant )?hazards?\b|not regulated as hazardous/i.test(s2);
  const fp = flashPoint(s9), bp = boilingPointF(s9);
  const state = physicalStateOf(s9) || physicalStateOf(s2) || '';
  const isLiquid = /liquid/i.test(state) || (!state && codes.some(c => /^H22[4-7]$/.test(c)));
  const hazards = [];
  const evidence = (extra) => where(2) + ': ' + (codes.length ? codes.join(', ') : 'no hazard statements') + (extra ? '. ' + extra : '');
  const catTexts = (re) => (s2.match(re) || []).map(clean).slice(0, 3).join('; ');
  const ref = (opts.basis || 'IBC Chapter 3') + (opts.edition ? ' ' + opts.edition : '') + (/NFPA/i.test(opts.basis || '') ? ', NFPA 400 hazard definitions' : ', IFC Section 202 and Chapter 50 hazard definitions');
  const mk = (type, classification, category, ev, rationale) => hazards.push({
    type, classification, category, sdsEvidence: ev, codeReference: ref,
    rationale: 'Read by fixed rules from the SDS (no AI). ' + rationale + ' Reviewer validation required.', databaseChecks: [],
  });

  // Liquids: the code class follows flash point and boiling point (IFC 202), not the GHS category.
  const flamCode = codes.find(c => /^H22[4-7]$/.test(c));
  if ((isLiquid && fp && fp.f !== null) || flamCode) {
    let cls = '', typ = '', why = '';
    if (fp && fp.f !== null && (isLiquid || flamCode)) {
      const f = fp.f;
      const evd = where(9) + ': ' + fp.text + (bp !== null ? '; boiling point about ' + Math.round(bp) + ' °F' : '');
      const edge = fp.op === '>' ? ' (reported as a minimum or lower bound)' : fp.op === '<' ? ' (reported as an upper bound)' : '';
      if (f < 100) {
        typ = 'Flammable liquid';
        if (f < 73 && bp !== null) cls = bp < 100 ? 'Class IA' : 'Class IB';
        else if (f < 73) { cls = 'Class IB'; questions.push('Flash point is below 73 °F but no boiling point was read: Class IA (boiling point below 100 °F) was not ruled out. Confirm the boiling point.'); }
        else cls = 'Class IC';
      } else {
        typ = 'Combustible liquid';
        cls = f < 140 ? 'Class II' : f < 200 ? 'Class IIIA' : 'Class IIIB';
      }
      why = 'Flash point ' + Math.round(f) + ' °F' + edge + ' places the liquid in ' + typ.toLowerCase() + ' ' + cls + ' by the IFC 202 flash point and boiling point ranges, whatever its GHS category.';
      if (fp.op === '<' && f >= 100) questions.push('Flash point is reported only as an upper bound; confirm the class.');
      if (fp.op === '>' && f < 200 && f >= 100) questions.push('Flash point is reported only as a lower bound (">" or "minimum"); the class could be higher than ' + cls + '. Confirm.');
      mk(typ, cls, 'Physical', evidence(catTexts(/flammable liquids?[^\n]*/gi)) + '. ' + evd, why);
    } else if (flamCode) {
      const map = {H224: ['Flammable liquid', 'Class IA', 'GHS Category 1 (H224)'], H225: ['Flammable liquid', 'Class IB', 'GHS Category 2 (H225)'], H226: ['Flammable liquid', 'Class IC', 'GHS Category 3 (H226)'], H227: ['Combustible liquid', 'Class IIIA', 'GHS Category 4 (H227)']};
      const [t, c, g] = map[flamCode];
      questions.push('No flash point was read from Section 9, so the ' + t.toLowerCase() + ' class was taken from ' + g + ' and is approximate (' + (flamCode === 'H225' ? 'Class IB or IC' : flamCode === 'H226' ? 'Class IC or II' : c) + '). Confirm the flash point and boiling point.');
      mk(t, c, 'Physical', evidence(catTexts(/flammable liquids?[^\n]*/gi)), 'No flash point was found, so the class comes from the GHS category and may be one class off.');
    }
  } else if (flamCode && !isLiquid) {
    mk(H[flamCode][0], H[flamCode][1], 'Physical', evidence(), 'Hazard statement ' + flamCode + ' with a physical state of "' + (state || 'not read') + '".');
    questions.push(flamCode + ' is a flammable-liquid statement but the physical state is not a liquid. Check the SDS.');
  }

  for (const c of codes) {
    if (/^H22[4-7]$/.test(c)) continue; // handled above
    const row = H[c];
    if (!row) continue;
    const [type0, cls0, category] = row;
    let type = type0, cls = cls0, why = 'Hazard statement ' + c + ' (' + type0 + ', ' + cls0 + ').';
    if (type === 'Oxidizer') {
      const cats = catTexts(/oxidizing (?:liquid|solid)s?[^\n]*/gi);
      const k = cat(cats, /category\s*([123])/i);
      if (c === 'H271') { cls = 'Class 3'; why = 'H271 (GHS Category 1) is an oxidizer of Class 3 or Class 4; taken as Class 3 for screening.'; questions.push('Oxidizer from H271: confirm Class 3 or Class 4 (Class 4 is a detonation hazard with different rules).'); }
      else if (k === '3') { cls = 'Class 1'; why = 'H272 with GHS Category 3 corresponds to Class 1.'; }
      else if (k === '2') { cls = 'Class 2'; why = 'H272 with GHS Category 2 corresponds to Class 2.'; }
      else { cls = 'Class 2'; why = 'H272 without a readable category; taken as Class 2 for screening.'; questions.push('Oxidizer category (2 or 3) was not read; confirm Class 1 or Class 2.'); }
    }
    if (type === 'Corrosive') { cls = /liquid|solution|fluid/i.test(state) ? 'liquid' : /solid|powder/i.test(state) ? 'solid' : cls; if (cls === cls0) questions.push('Corrosive hazard: the physical state was not read, so liquid or solid could not be chosen.'); }
    if (type === 'Toxic' || type === 'Highly toxic') {
      const st = /liquid|solution|fluid/i.test(state) ? 'liquid' : /solid|powder/i.test(state) ? 'solid' : '';
      if (st) cls = st; else questions.push(type + ': the physical state was not read, so liquid or solid could not be chosen.');
      why += ' Acute toxicity Category ' + (type === 'Toxic' ? '3' : '1 or 2') + ' is taken as ' + type.toLowerCase() + '; confirm against the LD50/LC50 limits in the IFC definition.';
    }
    if (hazards.some(h => h.type === type && h.classification === cls)) {
      const h = hazards.find(h => h.type === type && h.classification === cls);
      if (!h.sdsEvidence.includes(c)) h.sdsEvidence += ' ' + c + '.';
      continue;
    }
    mk(type, cls, category, evidence(), why);
  }
  const others = codes.filter(c => OTHER_HEALTH.test(c));
  if (others.length) mk('Other health hazard', others.join(', '), 'Health', where(2) + ': ' + others.join(', '), 'Irritant, sensitizer or chronic-effect statements. These are not tabulated for MAQ.');

  // Combustible liquid by flash point even when the SDS says "not classified" (oils are combustible liquids under the IFC).
  if (!hazards.length) {
    if (S[2] || sparse) {
      if (!sparse && (notHazard || !codes.length)) mk('No applicable code hazard identified', 'Not applicable', 'Not applicable', where(2) + ': ' + clean((s2.split('\n').find(l => /not (?:classified|a hazardous|considered|hazardous)|non-?hazardous|no hazards/i.test(l)) || 'no hazard statements found')), 'Section 2 lists no GHS hazard classes.');
    }
  }

  const comps = components(s3);
  const m = {
    components: comps.map(c => c.name + ' (CAS ' + c.cas + ')' + (c.conc ? ' ' + c.conc : '')).join('; '),
    concentration: comps.filter(c => c.conc).map(c => c.conc).join('; '),
    ph: phOf(s9),
    physicalState: state,
    incompatibilities: '', storageInformation: '', generalNotes: '',
    hazards, questions,
    casSection3: comps.map(c => c.cas),
    flashPointF: fp?.f ?? null, boilingPointF: bp,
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
