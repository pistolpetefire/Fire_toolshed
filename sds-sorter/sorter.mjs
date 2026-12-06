// SDS Sorter: takes the products the SDS reader has already read and sorts them into three lists.
//   hazard  - read cleanly, at least one hazard the IBC/IFC tables cover (kept)
//   review  - anything a person still has to decide (kept on the list, never dropped)
//   removed - read cleanly, no hazard the tables cover, and the CAS hazard list agrees (taken off the list)
// Rule from the owner: a product is only removed when the SDS AND the CAS list both come back clean.
// "Cannot read it" or "no CAS to check" always stays on the list.
import {maqConcern} from '../hazardous-materials/client-copy.mjs?v=20261203n';

const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const fileName = n => clean(String(n || '').replace(/#U([0-9a-f]{4})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))));
const NONE = 'No applicable code hazard identified';

/** Decide one product. Pure: reads the product, changes nothing. */
export function verdict(p) {
  const c = maqConcern(p);
  if (c === 'yes') {
    const kinds = [...new Set(p.hazards.filter(h => h.type !== NONE && h.type !== 'Other health hazard').map(h => h.type + (h.classification && h.classification !== 'Not applicable' ? ' (' + h.classification + ')' : '')))];
    return {kind: 'hazard', why: kinds.join('; ')};
  }
  if (c === 'no') {
    if (!clean(p.name)) return {kind: 'review', why: 'no product name read'};
    if (p.identityStatus && p.identityStatus !== 'Confirmed') return {kind: 'review', why: 'product identity not confirmed'};
    if (!p.casChecked) return {kind: 'review', why: 'no valid CAS number was found to check against the CAS hazard list'};
    return {kind: 'removed', why: 'SDS reports no hazard the IBC/IFC tables cover; no ingredient CAS on the hazard list'};
  }
  const why = p.readingStatus === 'Needs OCR' ? 'scanned page: text not readable (OCR needed)'
    : p.questions?.length ? p.questions[0]
    : !p.hazards?.length ? 'no hazard result could be read from the SDS' : 'needs a person to decide';
  return {kind: 'review', why};
}

/** Sort every product in a processed workspace. `left` is processAll's list of files it could not turn into products. */
export function sortWorkspace(w, left = []) {
  const sourceOf = p => fileName((w.sources.find(s => s.id === p.sourceId) || {}).name);
  const out = {hazard: [], review: [], removed: [], notRead: left.map(x => ({source: fileName(x.source), why: x.why}))};
  for (const p of w.products) {
    const v = verdict(p);
    out[v.kind].push({product: p, id: p.id, name: clean(p.name) || '(unnamed)', file: sourceOf(p), why: v.why});
  }
  const byName = (a, b) => a.name.localeCompare(b.name);
  for (const k of ['hazard', 'review', 'removed']) out[k].sort(byName);
  out.counts = {total: w.products.length + out.notRead.length, hazard: out.hazard.length, review: out.review.length + out.notRead.length, removed: out.removed.length};
  return out;
}

const stateOf = v => { const t = String(v || '').toLowerCase(); return /aerosol/.test(t) ? 'Aerosol' : /\bgas\b/.test(t) && !/liquid/.test(t) ? 'Gas' : /liquid|fluid|solution/.test(t) ? 'Liquid' : /solid|powder|paste|gel|grease|wax/.test(t) ? 'Solid' : ''; };
const hazardText = p => p.hazards.filter(h => h.type !== NONE).map(h => h.type + (h.classification && h.classification !== 'Not applicable' ? ' — ' + h.classification : '')).join('\n');

/** Workbook sheets for xlsxBytes(null, sheets). Internal file: the removed log and review reasons are for the engineer, not the client. */
export function sortedSheets(w, sorted, {reviewer = '', date = new Date().toISOString().slice(0, 10)} = {}) {
  const c = sorted.counts;
  const sheet = (name, rows, widths, note) => ({name, rows, headerRows: [4], titleRows: [1], sectionRows: [], merges: ['A1:' + String.fromCharCode(64 + widths.length) + '1', 'A2:' + String.fromCharCode(64 + widths.length) + '2', 'A3:' + String.fromCharCode(64 + widths.length) + '3'], freeze: 'B5', widths});
  const head = (n, note) => [[n], [clean(w.project.name) || 'Project'], [note + (reviewer ? ' Sorted for ' + reviewer + ', ' + date + '.' : ' ' + date + '.')]];
  const sheets = [
    sheet('Summary', [
      ...head('SDS SORT SUMMARY', 'Internal working file.'),
      ['LIST', 'PRODUCTS', 'WHAT IT MEANS'],
      ['Hazard list', c.hazard, 'Read cleanly; at least one hazard the IBC/IFC tables cover. Stays on the list.'],
      ['Needs review', c.review, 'A person decides. Stays on the list until decided. Includes files that could not be read.'],
      ['Removed (no hazard)', c.removed, 'SDS and CAS hazard list both clean. Taken off the list; kept in the Removed sheet as the audit record.'],
      ['Total', c.total, ''],
    ], [26, 12, 90]),
    sheet('Hazard list', [
      ...head('HAZARD LIST', 'Products that stay on the list because of a hazard.'),
      ['PRODUCT', 'MANUFACTURER', 'PRODUCT NO.', 'SDS REVISION', 'PHYSICAL STATE', 'COMPONENTS (CAS)', 'HAZARDS', 'SDS FILE'],
      ...sorted.hazard.map(({product: p, file}) => [clean(p.name), clean(p.manufacturer), clean(p.productNumber), clean(p.sdsRevision), stateOf(p.physicalState), clean(p.components), hazardText(p), file]),
    ], [34, 26, 16, 16, 16, 44, 44, 44]),
    sheet('Needs review', [
      ...head('NEEDS REVIEW', 'Not removed. Decide each one; the reason is the first thing the reader could not settle.'),
      ['PRODUCT', 'MANUFACTURER', 'PRODUCT NO.', 'WHY IT IS HELD', 'HAZARDS FOUND SO FAR', 'SDS FILE'],
      ...sorted.review.map(({product: p, file, why}) => [clean(p.name), clean(p.manufacturer), clean(p.productNumber), why, hazardText(p), file]),
      ...sorted.notRead.map(x => [x.source, '', '', x.why, '', x.source]),
    ], [34, 26, 16, 70, 44, 44]),
    sheet('Removed (no hazard)', [
      ...head('REMOVED: NO HAZARD', 'Audit record of what was taken off the list and why. Not for the client.'),
      ['PRODUCT', 'MANUFACTURER', 'PRODUCT NO.', 'SDS REVISION', 'COMPONENTS (CAS)', 'BASIS FOR REMOVAL', 'SDS EVIDENCE', 'SDS FILE'],
      ...sorted.removed.map(({product: p, file, why}) => [clean(p.name), clean(p.manufacturer), clean(p.productNumber), clean(p.sdsRevision), clean(p.components) || clean(p.cas), why, clean(p.hazards[0]?.sdsEvidence), file]),
    ], [34, 26, 16, 16, 44, 60, 60, 44]),
  ];
  return sheets;
}

/** Files that never became a product (combined PDF, scan, failed read). They stay on the review list, never dropped. */
export function unreadSources(w) {
  return w.sources.filter(s => !w.products.some(p => p.sourceId === s.id)).map(s => ({
    source: fileName(s.name),
    why: s.status === 'Failed' ? 'could not be read: ' + (s.error || 'unknown error')
      : s.pages?.some(p => p.needsOcr) ? 'scanned pages: needs OCR'
      : s.suggestions?.length > 1 ? 'combined PDF: more than one SDS in the file; split it or confirm the page ranges'
      : 'no product name found',
  }));
}
