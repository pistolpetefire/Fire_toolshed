// One-step processing for large SDS deliveries: confirm every clean single-SDS source, then read each SDS by fixed rules (no AI).
// Combined, unreadable (needs OCR) and ambiguous sources are left alone and listed. Nothing here makes a network call.
import {confirmSegments, touch, validateWorkspace} from './bulk-core.mjs?v=20261203h';
import {readSds} from './sds-reader.mjs?v=20261203h';

const copy = x => structuredClone(x);

/** Confirm every source that has exactly one proposed product, readable text and no linked material yet. */
export function confirmClean(w) {
  const left = [];
  let confirmed = 0;
  for (const s of w.sources) {
    if (s.status === 'Ranges confirmed' || s.status === 'Failed') continue;
    const ok = s.status === 'Review page ranges' && s.suggestions?.length === 1 && s.suggestions[0].name
      && !s.pages.some(p => p.needsOcr) && !w.products.some(p => p.sdsIds.includes(s.id));
    if (!ok) { left.push({source: s.name, why: s.suggestions?.length > 1 ? 'combined PDF: confirm page ranges' : s.pages?.some(p => p.needsOcr) ? 'needs OCR' : !s.suggestions?.[0]?.name ? 'no product name found' : 'already linked or not ready'}); continue; }
    confirmSegments(w, s.id, copy(s.suggestions));
    confirmed++;
  }
  return {confirmed, left};
}

/** Read every material that has readable text and no hazard record yet. */
export async function autoRead(w, getPages) {
  let read = 0;
  const attention = [];
  const scanned = [];
  for (const p of w.products) {
    if (p.hazards.length || p.readingStatus === 'Needs OCR') { if (p.readingStatus === 'Needs OCR') attention.push({material: p.name, why: 'needs OCR'}); continue; }
    const src = w.sources.find(s => s.id === p.sourceId);
    if (!src) continue;
    const all = (await getPages(src)) || src.pages || [];
    const mine = all.filter(pg => pg.number >= p.pageStart && pg.number <= p.pageEnd);
    const pages = mine.map(pg => ({number: pg.number, text: pg.text}));
    if (!pages.length) { attention.push({material: p.name, why: 'page text not found; retry reading this source'}); continue; }
    const r = readSds(pages, {basis: w.project.basis, edition: w.project.edition});
    if (!r.readable) { p.readingStatus = 'Needs OCR'; attention.push({material: p.name, why: 'text not readable: OCR needed, or enter the hazards by hand'}); continue; }
    if (r.physicalState) p.physicalState = r.physicalState; // the reader's value is a clean Liquid / Solid / Gas / Aerosol; identity text can carry stray words
    for (const k of ['components', 'concentration', 'ph', 'incompatibilities', 'generalNotes', 'storageInformation']) if (r[k]) p[k] = r[k];
    if (!p.cas && r.casSection3.length) p.cas = r.casSection3.join('; ');
    p.hazards = r.hazards;
    if (mine.some(pg => pg.ocr)) { scanned.push(p.name); for (const h of p.hazards) h.sdsEvidence += ' [Read from a scanned page; compare with the original.]'; }
    p.questions = r.questions;
    p.reviewedBy = ''; p.reviewedAt = '';
    read++;
    if (r.questions.length || !r.hazards.length) attention.push({material: p.name, why: r.questions[0] || 'no hazards found'});
  }
  return {read, attention, scanned};
}

/** The one-step flow. Returns a summary; mutates a copy only, so a failure leaves the workspace untouched. */
export async function processAll(w, getPages) {
  const next = copy(w);
  const a = confirmClean(next);
  const b = await autoRead(next, getPages);
  touch(next, 'Batch processing (no AI)', {confirmed: a.confirmed, read: b.read, left: a.left.length, attention: b.attention.length});
  validateWorkspace(next);
  return {workspace: next, confirmed: a.confirmed, left: a.left, read: b.read, attention: b.attention, scanned: b.scanned};
}
