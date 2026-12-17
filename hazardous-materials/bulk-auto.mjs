// One-step processing for large SDS deliveries: confirm every clean single-SDS source, then read each SDS by fixed rules (no AI).
// Combined, unreadable (needs OCR) and ambiguous sources are left alone and listed. Nothing here makes a network call.
import {confirmSegments, junkMaker, junkName, rejoinSplit, repairName, touch, validateWorkspace} from './bulk-core.mjs?v=20261216d';
import {readSds} from './sds-reader.mjs?v=20261217a';
import {casTokens, validCas} from './cas.mjs?v=20261203h';
import {checkCas} from './cas-check.mjs?v=20261217a';
import {settleOral} from './oral.mjs?v=20261215b';
import {applyAutoRules} from './auto-rules.mjs?v=20261215a';
import {appendixEClasses} from './appendix-e.mjs?v=20261217a';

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

const RULES = 35;
/** When the reading rules change, every undecided record this app read itself is read again. Saved decisions and hand entries stay. */
// Rule R20 (owner decision): a result imported from an earlier AI batch (its evidence names the SDS file id) and not yet decided by a person is read
// again by the fixed rules too, so its stale AI notes do not hold it. Hazards a person entered ("Added by ... after checking the SDS") are never replaced.
const aiImported = h => /^SDS-[0-9a-f]{8}-[0-9a-f-]{27}\b/i.test(String(h.sdsEvidence || '')) && !/Reviewer determination|Added by .* after checking/i.test(String(h.rationale || '') + ' ' + h.sdsEvidence);
export const needsRecheck = p => !p.reviewedBy && p.lowRule !== RULES && p.readingStatus !== 'Needs OCR'
  && p.hazards.every(h => h.fromCasTable || h.type === 'No applicable code hazard identified' || /^Read by fixed rules/.test(h.rationale) || aiImported(h));

const JOIN_CHECK = 1;
/** A confirmed source split into several SDSs that has not been checked for a one-record-per-page split. */
export const needsJoinCheck = s => s.status === 'Ranges confirmed' && s.segments?.length > 1 && s.joinCheck !== JOIN_CHECK;

/** A saved name that is label wording or a file name, or a maker that is a file-copy marker: fixed on the next run. */
export const needsNameFix = p => (junkName(p.name) || junkMaker(p.manufacturer)) && !!p.sourceId;

const LATE_SECTION = /^\W{0,3}(?:SECTION\s*)?1[0-6]\s*[.:)\-]+\s*[A-Za-z]/im;
/** True when every page still needing OCR comes after the page where Section 10 or a later section starts, and that page has text. */
export function lateOcrOnly(src, pages, p) {
  if (!src?.pages?.length || !pages?.length) return false;
  const range = n => n >= p.pageStart && n <= p.pageEnd;
  const ocr = src.pages.filter(x => range(x.number) && x.needsOcr).map(x => x.number);
  const late = pages.find(x => range(x.number) && !src.pages.find(y => y.number === x.number)?.needsOcr && LATE_SECTION.test(x.text || ''));
  return ocr.length > 0 && !!late && ocr.every(n => n > late.number);
}

/** Read every material that has readable text and no hazard record yet. */
export async function autoRead(w, getPages, table, ld50) {
  let read = 0;
  const attention = [];
  const scanned = [];
  // Names saved as label wording ("used on the label:") are read again from the page text, whatever the record's review state.
  const makers = w.products.map(p => p.manufacturer);
  // One SDS saved as one record per page (its pages print "2/14", "Page 3 of 9"...) is joined back into one record and read again.
  for (const s of w.sources.filter(needsJoinCheck)) {
    const joined = rejoinSplit(w, s, (await getPages(s)) || [], makers);
    s.joinCheck = JOIN_CHECK;
    if (joined.length) attention.push({material: s.name, why: 'pages ' + joined.join(', ') + ' had been saved as separate materials; joined back into one SDS and read again'});
  }
  for (const p of w.products.filter(needsNameFix)) {
    const src = w.sources.find(s => s.id === p.sourceId);
    const old = src && repairName(p, src, (await getPages(src)) || [], makers);
    if (old) touch(w, 'Product name read again', {id: p.id, from: old, to: p.name + (p.manufacturer ? ' / ' + p.manufacturer : '')});
  }
  for (const p of w.products) {
    // A page with no text after Section 10 has started (a blank or picture-only last page) holds none of the Sections 2, 3 and 9 read here.
    if (p.readingStatus === 'Needs OCR') {
      const src = w.sources.find(s => s.id === p.sourceId), all = src ? (await getPages(src)) || [] : [];
      if (lateOcrOnly(src, all, p)) p.readingStatus = 'Text available';
    }
    const stale = table && needsRecheck(p);
    if ((p.hazards.length && !stale) || p.readingStatus === 'Needs OCR') { if (p.readingStatus === 'Needs OCR') attention.push({material: p.name, why: 'needs OCR'}); continue; }
    const src = w.sources.find(s => s.id === p.sourceId);
    if (!src) continue;
    const all = (await getPages(src)) || src.pages || [];
    const mine = all.filter(pg => pg.number >= p.pageStart && pg.number <= p.pageEnd);
    const pages = mine.map(pg => ({number: pg.number, text: pg.text}));
    if (!pages.length) { attention.push({material: p.name, why: 'page text not found; retry reading this source'}); continue; }
    const r = readSds(pages, {basis: w.project.basis, edition: w.project.edition});
    if (!r.readable) { p.readingStatus = 'Needs OCR'; attention.push({material: p.name, why: 'text not readable: OCR needed, or enter the hazards by hand'}); continue; }
    if (r.physicalState) p.physicalState = r.physicalState; // the reader's value is a clean Liquid / Solid / Gas / Aerosol; identity text can carry stray words
    else if (r.hazards.some(h => h.type === 'Flammable aerosol')) p.physicalState = 'Aerosol';
    for (const k of ['components', 'concentration', 'ph', 'incompatibilities', 'generalNotes', 'storageInformation']) if (r[k]) p[k] = r[k];
    if (!p.cas && r.casSection3.length) p.cas = r.casSection3.join('; ');
    // Old layouts have no readable ingredient section: take every valid CAS on the sheet so the CAS list can still check them.
    if (!p.cas && !r.casSection3.length) p.cas = casTokens(pages.map(x => x.text).join('\n')).filter(validCas).join('; ');
    p.hazards = r.hazards;
    p.softSolid = !!r.softSolid;
    p.testedSolid = !!r.testedSolid;
    p.powderForm = !!r.powderForm;
    p.dustForm = !!r.dustForm;
    p.solidArticle = !!r.solidArticle;
    p.flashPointF = r.flashPointF;
    p.section3Cas = [...new Set([...r.casSection3, ...(r.casSection3Text || [])])];
    p.section3Codes = r.section3Codes || {};
    p.section3Empty = !!r.section3Empty;
    p.lowRule = RULES; delete p.sdsNone; delete p.casChecked; delete p.casCleared; delete p.oralSafe; delete p.oralNote;
    if (mine.some(pg => pg.ocr)) { scanned.push(p.name); for (const h of p.hazards) h.sdsEvidence += ' [Read from a scanned page; compare with the original.]'; }
    p.questions = r.questions;
    p.reviewedBy = ''; p.reviewedAt = '';
    // Records joined back into this SDS had been reviewed page by page: ask for one review of the whole sheet. The old decisions are in the history.
    if (p.joinedReviews?.length) { p.questions.push('This SDS had been saved as separate materials, one per page, and is now one record read from all its pages. Earlier reviews of the separate pages (' + p.joinedReviews.map(j => j.name + ', p.' + j.pages + ', by ' + j.reviewedBy).join('; ') + ') are kept in the history. Review the whole SDS again.'); delete p.joinedReviews; }
    if (table && ld50) { settleOral(p, r, table, ld50); if (p.oralNote) p.casCleared = [p.oralNote]; }
    read++;
    if (p.questions.length || !p.hazards.length) attention.push({material: p.name, why: p.questions[0] || 'no hazards found'});
  }
  const hits = [];
  if (table) for (const p of w.products) if (checkCas(p, table)) { hits.push(p.name); if (!attention.some(a => a.material === p.name)) attention.push({material: p.name, why: p.questions.at(-1)}); }
  if (table) for (const p of w.products) {
    const fired = applyAutoRules(p, table);
    if (fired.length && !p.questions.length && p.hazards.length) { const i = attention.findIndex(a => a.material === p.name); if (i >= 0) attention.splice(i, 1); }
  }
  // Rules R22 to R24: IFC Appendix E classes for water-reactive, unstable (reactive) and organic peroxide materials. These come
  // from the code and the chemical, not from the CAS hazard list, so they run whether or not a hazard table was supplied.
  for (const p of w.products) {
    if (p.reviewedBy || !Array.isArray(p.questions) || p.readingStatus === 'Needs OCR') continue;
    const {hazards: extra, questions: asks} = appendixEClasses(p);
    if (extra.length) p.hazards.push(...extra);
    for (const q of asks) if (!p.questions.includes(q)) p.questions.push(q);
    if ((extra.length || asks.length) && !attention.some(a => a.material === p.name)) attention.push({material: p.name, why: asks[0] || extra[0].type + ' ' + extra[0].classification});
  }
  return {read, attention, scanned, hits};
}

/** Materials a person still has to decide: anything with an open question, or read with no hazard result. */
export const reviewQueue = w => w.products.filter(p => p.questions?.length || (!p.hazards?.length && p.identityStatus === 'Confirmed'));

const NONE = 'No applicable code hazard identified';

/** Record a person's decision. 'pick' keeps the checked hazards (and can add Class IIIB); 'accept' keeps the proposed hazards; 'sds' drops the proposed extras (CAS list hits, H302); 'none' records that there is no code hazard. */
export function decideReview(w, id, decision, reviewer, picks = {}) {
  const who = String(reviewer ?? '').trim();
  if (!who) throw Error('Enter your name as reviewer first.');
  const next = copy(w), p = next.products.find(x => x.id === id);
  if (!p) throw Error('Unknown material.');
  if (decision === 'accept' && !p.hazards.length) throw Error('There is no proposed hazard to accept.');
  const open = p.questions || [], before = p.hazards;
  const ref = before[0]?.codeReference || p.sdsNone?.codeReference || 'IBC/IFC';
  const noHazard = () => ({type: NONE, classification: 'Not applicable', category: 'Not applicable', sdsEvidence: 'Determined by ' + who + ' after checking the SDS.', codeReference: ref, rationale: 'Reviewer determination.', databaseChecks: []});
  let removed = decision === 'accept' ? [] : before;
  if (decision === 'none') p.hazards = [noHazard()];
  else if (decision === 'pick') {
    // keep holds positions in the proposed list; the 'no hazard' line is never a checkbox.
    const keep = new Set(picks.keep || []);
    const kept = before.filter((h, i) => h.type !== NONE && keep.has(i));
    removed = before.filter((h, i) => h.type !== NONE && !keep.has(i));
    if (picks.addIIIB && !kept.some(h => /^(Flammable|Combustible) liquid$/.test(h.type))) kept.push({type: 'Combustible liquid', classification: 'Class IIIB', category: 'Physical', sdsEvidence: 'Added by ' + who + ' after checking the SDS.', codeReference: ref, rationale: 'Reviewer determination.', databaseChecks: []});
    p.hazards = kept.length ? kept : [noHazard()];
  }
  else if (decision === 'sds') {
    p.hazards = p.hazards.filter(h => !h.fromCasTable && !h.confirm);
    if (!p.hazards.length && p.sdsNone) p.hazards = [p.sdsNone];
    if (!p.hazards.length) throw Error('The SDS gave no hazard result. Choose Accept proposed or No code hazard.');
  }
  else if (decision !== 'accept') throw Error('Unknown decision.');
  p.questions = []; p.reviewedBy = who; p.reviewedAt = new Date().toISOString();
  touch(next, 'Review decision', {id, decision, reviewer: who, questions: open, replaced: removed});
  validateWorkspace(next);
  return next;
}

/** The one-step flow. Returns a summary; mutates a copy only, so a failure leaves the workspace untouched. */
export async function processAll(w, getPages, table, ld50) {
  const next = copy(w);
  const a = confirmClean(next);
  const b = await autoRead(next, getPages, table, ld50);
  touch(next, 'Batch processing (no AI)', {confirmed: a.confirmed, read: b.read, left: a.left.length, attention: b.attention.length});
  validateWorkspace(next);
  return {workspace: next, confirmed: a.confirmed, left: a.left, read: b.read, attention: b.attention, scanned: b.scanned, hits: b.hits};
}

const OLD_FORMAT = /^(?:Older \(pre-2012\) MSDS|Hazards were read from pre-GHS R-phrases)/;
const NO_FLASH = /^No flash point was read from Section 9/;
const H302_OPEN = /^H302 \(harmful if swallowed\).*Not settled by calculation: (?!the calculated value)/s; // unsettled for lack of data, not because the numbers came out close
const NO_FLASH_FIRM = /\(H225\)/; // GHS Category 2 means a flash point under 73 F, so the class is firm enough to leave unchecked
const NOT_READ = /^(?:SDS Section [29] |No hazard statement|The PDF text is not readable)/;

/** Held materials worth asking the owner to resend. Old-format sheets are pre-checked; sheets that only failed to read are not. */
export function sdsRequests(w) {
  return reviewQueue(w).concat(w.products.filter(p => p.readingStatus === 'Needs OCR' && !p.hazards.length)).filter((p, i, all) => all.indexOf(p) === i).flatMap(p => {
    const date = String(p.sdsRevision || ''), short = date.match(/\b\d{1,2}[\/.-]\d{1,2}[\/.-](\d\d)\b/)?.[1];
    const year = Number(date.match(/\b(?:19|20)\d\d\b/)?.[0]) || (short ? Number(short) + (Number(short) > 80 ? 1900 : 2000) : 0);
    const old = (p.questions || []).some(q => OLD_FORMAT.test(q));
    const unread = p.readingStatus === 'Needs OCR' || (p.questions || []).some(q => NOT_READ.test(q));
    const noFlash = (p.questions || []).find(q => NO_FLASH.test(q));
    const oral = (p.questions || []).some(q => H302_OPEN.test(q));
    if (!old && !unread && !noFlash && !oral) return [];
    const dated = year > 0 && year < 2015;
    return [{id: p.id, product: p.name, manufacturer: p.manufacturer || '', productNumber: p.productNumber || '', revision: p.sdsRevision || '',
      file: w.sources.find(s => s.id === p.sourceId)?.name || '', checked: old || dated || (!!noFlash && !NO_FLASH_FIRM.test(noFlash) && !unread) || (oral && !unread),
      why: old ? 'Old-format sheet' : oral && !unread && !noFlash ? 'SDS says harmful if swallowed and the numbers cannot settle it. Ask the manufacturer for the oral LD50 or acute toxicity estimate of the product.' : noFlash && !unread ? 'No flash point on the SDS; the class is an estimate. Ask the manufacturer for the flash point and boiling point.' : dated ? 'Could not be read; dated ' + year : 'Could not be read. Open the PDF before asking for a new copy.'}];
  });
}
