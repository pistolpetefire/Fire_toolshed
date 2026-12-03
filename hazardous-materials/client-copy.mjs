import {basisLabel} from './core.mjs?v=20261203a';
// Client-facing SDS summary. Contains only what was read from each manufacturer SDS for products with no open reading question.
// Internal wording (outstanding items, verification status, reader questions) is deliberately absent; held-back products are returned to the engineer, never written to the client file.
const fileName = n => String(n || '').replace(/#U([0-9a-f]{4})/gi, (m, h) => String.fromCharCode(parseInt(h, 16)));
const stateOf = v => { const t = String(v || '').toLowerCase(); return /aerosol/.test(t) ? 'Aerosol' : /\bgas\b/.test(t) && !/liquid/.test(t) ? 'Gas' : /liquid|fluid|solution/.test(t) ? 'Liquid' : /solid|powder|paste|gel|grease|wax/.test(t) ? 'Solid' : ''; };
const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim();

const NOT_MAQ = ['No applicable code hazard identified', 'Other health hazard'];
/** 'no' only when the SDS was read cleanly and every hazard found is one the MAQ tables do not cover. Anything unread stays 'unknown' (kept on the owner list). */
export function maqConcern(p) {
  if (!p.hazards?.length || p.questions?.length || p.readingStatus === 'Needs OCR') return 'unknown';
  return p.hazards.some(h => !NOT_MAQ.includes(h.type)) ? 'yes' : 'no';
}

export function clientCopy(w) {
  const reviewer = clean(w.project.reviewer);
  if (!reviewer) throw Error('Type the reviewer name in the box next to this button. The client copy states who reviewed it.');
  const included = [], held = [];
  let notMaq = 0;
  for (const p of w.products) {
    if (maqConcern(p) === 'no') { notMaq++; continue; }
    const why = !clean(p.name) ? 'no product name' : p.readingStatus === 'Needs OCR' ? 'needs OCR' : !p.hazards.length ? 'hazards not read'
      : p.questions?.length ? p.questions[0] : p.hazards.some(h => h.category === 'Unassigned' || !h.type) ? 'unassigned hazard' : '';
    (why ? held : included).push(why ? {material: p.name || '(unnamed)', why} : p);
  }
  const date = new Date().toISOString().slice(0, 10);
  const hazardText = p => p.hazards.map(h => h.type === 'No applicable code hazard identified' ? 'No code-classified hazard stated on the SDS' : h.type + (h.classification ? ' — ' + h.classification : '')).join('\n');
  const src = p => fileName((w.sources.find(s => s.id === p.sourceId) || {}).name);
  const listed = included.some(p => p.hazards.some(h => h.fromCasTable));
  const rows = [
    ['SDS HAZARD SUMMARY'], [clean(w.project.name) || 'Project'],
    ['Hazard classes below are taken from Section 2 and Section 9 of each manufacturer SDS' + (listed ? ', with ingredient hazards from the EU CLP Annex VI CAS list where shown' : '') + '. Reviewed by ' + reviewer + ', ' + date + '. Basis: ' + basisLabel(clean(w.project.basis)) + (w.project.edition ? ' ' + clean(w.project.edition) : '') + '.'],
    ['PRODUCT', 'MANUFACTURER', 'PRODUCT NO.', 'SDS REVISION', 'PHYSICAL STATE', 'COMPONENTS (CAS)', listed ? 'HAZARDS' : 'HAZARDS PER SDS', 'SDS FILE'],
    ...included.sort((a, b) => a.name.localeCompare(b.name)).map(p => [clean(p.name), clean(p.manufacturer), clean(p.productNumber), clean(p.sdsRevision), stateOf(p.physicalState), clean(p.components), hazardText(p), src(p)]),
  ];
  const need = [
    ['INFORMATION NEEDED FROM THE OWNER'],
    ['To finish the quantity and occupancy review we need, for each product listed: whether it is on site, where it is kept (building, room), how it is used (storage, closed system, open system), the maximum quantity expected, and the unit.'],
    ['Please complete the Owner inventory workbook that accompanies this summary. Leave a cell blank if you are not sure; enter 0 only if the product is confirmed absent.'],
  ];
  const sheets = [
    {name: 'SDS Summary', rows, headerRows: [4], titleRows: [1], sectionRows: [], merges: ['A1:H1', 'A2:H2', 'A3:H3'], freeze: 'B5', widths: [34, 26, 16, 16, 16, 44, 44, 44]},
    {name: 'Information needed', rows: need, headerRows: [1], titleRows: [1], sectionRows: [], merges: ['A1:A1'], freeze: 'A2', widths: [120]},
  ];
  return {sheets, included: included.length, held, notMaq};
}
