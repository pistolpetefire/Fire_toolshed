import test from 'node:test';
import assert from 'node:assert/strict';
import {freshWorkspace, newPackage, registerSource, setExtractedPages, suggestSegments, validateWorkspace} from './bulk-core.mjs';
import {processAll} from './bulk-auto.mjs';

const FILL = ' This safety data sheet applies to the product as supplied. Read before use.'.repeat(5);
const sheet = (name, s2, s9) => [`SAFETY DATA SHEET\nSECTION 1: IDENTIFICATION\nProduct identifier: ${name}\nManufacturer: Test Maker Inc.${FILL}\nSECTION 2: HAZARDS IDENTIFICATION\n${s2}\nSECTION 3: COMPOSITION\nIngredient 67-64-1 >99 %\nSECTION 9: PHYSICAL AND CHEMICAL PROPERTIES\n${s9}`];

async function workspace(items) {
  const w = freshWorkspace({edition: '2024'});
  const pkg = newPackage(w, 'test');
  const store = new Map();
  let n = 0;
  for (const [name, pages] of items) {
    const {source} = registerSource(w, {name: name + '.pdf', sha256: (++n).toString(16).padStart(64, '0'), bytes: 1000}, pkg.id, name + '.pdf');
    setExtractedPages(w, source.id, pages.map(text => ({text})));
    source.suggestions = suggestSegments(source);
    store.set(source.sha256, source.pages);
    source.pages = source.pages.map(({text, ...p}) => p); // the app keeps page text outside the workspace
  }
  return {w, getPages: async s => store.get(s.sha256)};
}

test('one step: confirms every clean SDS (no 25 limit) and reads hazards from page text kept outside the workspace', async () => {
  const items = [];
  for (let i = 0; i < 60; i++) items.push(['Solvent ' + i, sheet('Solvent ' + i, 'H225 Highly flammable liquid', 'Physical state: Liquid\nBoiling point: 133 °F\nFlash point: -4 °F')]);
  items.push(['Water', sheet('Water treatment', 'Not a hazardous mixture.', 'Physical state: Liquid')]);
  items.push(['Scan', [' ']]);
  const {w, getPages} = await workspace(items);
  const r = await processAll(w, getPages);
  validateWorkspace(r.workspace);
  assert.equal(r.confirmed, 61);
  assert.equal(r.read, 61);
  assert.equal(r.workspace.products.length, 61);
  assert.equal(r.workspace.products.filter(p => p.hazards[0]?.classification === 'Class IB').length, 60);
  assert.equal(r.workspace.products.find(p => /Water/.test(p.name)).hazards[0].category, 'Not applicable');
  assert.ok(r.left.some(x => /Scan/.test(x.source) && /OCR/.test(x.why)), 'unreadable file is listed, not guessed');
  assert.equal(w.products.length, 0, 'the original workspace is untouched');
});

test('running it twice does not duplicate or overwrite existing hazard records', async () => {
  const {w, getPages} = await workspace([['A', sheet('A', 'H226 Flammable liquid', 'Physical state: Liquid\nFlash point: 38 °C (100 °F)')]]);
  const a = await processAll(w, getPages);
  const b = await processAll(a.workspace, getPages);
  assert.equal(b.confirmed, 0);
  assert.equal(b.read, 0);
  assert.equal(b.workspace.products.length, 1);
  assert.equal(b.workspace.products[0].hazards[0].classification, 'Class II');
});

// Per-hazard review: keep one, drop another, add Class IIIB, or keep none.
{
  const {decideReview} = await import('./bulk-auto.mjs');
  const {freshWorkspace, newProduct} = await import('./bulk-core.mjs?v=20261216d');
  const hz = (type, classification) => ({type, classification, category: 'Physical', sdsEvidence: 'x', codeReference: 'IBC/IFC', rationale: 'x', databaseChecks: []});
  const w = freshWorkspace(), p = newProduct('MAT-1', 'X', []);
  Object.assign(p, {identityStatus: 'Confirmed', hazards: [hz('Flammable liquid', 'Class IB'), hz('Toxic', 'liquid')], questions: ['q']});
  w.products.push(p);
  const types = (picks) => decideReview(w, 'MAT-1', 'pick', 'Kev', picks).products[0].hazards.map(h => h.type + ' ' + h.classification).join('|');
  const check = (got, want) => { if (got !== want) throw Error('pick: ' + got + ' != ' + want); };
  check(types({keep: [0]}), 'Flammable liquid Class IB');
  check(types({keep: [1]}), 'Toxic liquid');
  check(types({keep: []}), 'No applicable code hazard identified Not applicable');
  check(types({keep: [], addIIIB: true}), 'Combustible liquid Class IIIB');
  const last = decideReview(w, 'MAT-1', 'pick', 'Kev', {keep: [0]}).audit.at(-1);
  if (!JSON.stringify(last).includes('"Toxic"')) throw Error('rejected hazard not recorded');
  console.log('ok per-hazard decision');
}

{ // SDS request list: old-format sheets are pre-checked, unread ones are offered unchecked, other holds are left out
  const {sdsRequests} = await import('./bulk-auto.mjs');
  const make = (id, q, extra = {}) => ({id, name: id, questions: [q], hazards: [{type: 'x'}], reviewedBy: '', ...extra});
  const rows = sdsRequests({sources: [], products: [
    make('old', 'Older (pre-2012) MSDS: hazards were read from its Section 3 wording.'),
    make('unread', 'SDS Section 2 (Hazard identification) heading was not found.', {sdsRevision: '2022-01-01'}),
    make('metal', 'CAS database hit not shown by the SDS result.'),
    make('fp226', 'No flash point was read from Section 9, so the flammable liquid class was taken from GHS Category 3 (H226) and is approximate (Class IC or II).'),
    make('fp225', 'No flash point was read from Section 9, so the flammable liquid class was taken from GHS Category 2 (H225) and is approximate (Class IB or IC).'),
    make('oral', 'H302 (harmful if swallowed): toxic only if the oral LD50 is 500 mg/kg or less. No oral LD50 was read from Section 11. Not settled by calculation: the listed ingredients do not explain the H302 warning.'),
    make('close', 'H302 (harmful if swallowed): toxic only if the oral LD50 is 500 mg/kg or less. Not settled by calculation: the calculated value is about 725 mg/kg, too close to or under the 500 limit (x).'),
    make('y98', 'SDS Section 9 (Physical and chemical properties) heading was not found.', {sdsRevision: '2/2/98'})]});
  const got = JSON.stringify(rows.map(r => [r.id, r.checked]));
  if (got !== '[["old",true],["unread",false],["fp226",true],["fp225",false],["oral",true],["y98",true]]') throw Error('request list: ' + got);
  console.log('ok sds request list');
}

// R20: an undecided AI-imported result is read again; a reviewer's own entry is not.
{
  const {needsRecheck} = await import('./bulk-auto.mjs');
  const ai = {reviewedBy: '', lowRule: 1, readingStatus: 'Text available', hazards: [{type: 'Corrosive material', sdsEvidence: 'SDS-d0981898-feb7-45b2-81eb-d3c8554ea705 p3', rationale: 'Product skin burns support tissue-corrosive definition'}]};
  const cassie = {reviewedBy: '', lowRule: 1, readingStatus: 'Text available', hazards: [{type: 'Combustible liquid', sdsEvidence: 'Added by Cassie Joy after checking the SDS.', rationale: 'Reviewer determination.'}]};
  if (!needsRecheck(ai)) throw Error('R20: an AI-imported result is read again');
  if (needsRecheck(cassie)) throw Error('R20 never replaces a reviewer entry');
  if (needsRecheck({...ai, reviewedBy: 'Cassie'})) throw Error('R20 leaves decided records alone');
  console.log('ok R20');
}

test('saved names that are label wording are read again, even on reviewed records; typed names stay', async () => {
  const page = 'SAFETY DATA SHEET\nSECTION 1 : IDENTIFICATION\nProduct identifier used on\nthe label:\nProduct Name:   Example Mounted Wheel\nProduct Code:   Bonded\nManufacturer Name:   Example Abrasives, Inc.\n' + FILL + '\nSECTION 2 : HAZARD(S) IDENTIFICATION\nNot a hazardous mixture.\nSECTION 9: PHYSICAL AND CHEMICAL PROPERTIES\nPhysical state: Solid';
  const {w, getPages} = await workspace([['Example Mounted Wheel_Example Abrasives, Inc_[1]', [page]], ['Other_Example Abrasives, Inc', [page]]]);
  const a = (await processAll(w, getPages)).workspace;
  // Records saved before the fix: the old reader gave "used on" and the file-copy marker as maker. One was already decided by a person.
  Object.assign(a.products[0], {name: 'used on the label:', manufacturer: '[1]', reviewedBy: 'Cassie'});
  Object.assign(a.products[1], {name: 'Typed by hand'});
  const b = (await processAll(a, getPages)).workspace;
  assert.equal(b.products[0].name, 'Example Mounted Wheel');
  assert.equal(b.products[0].manufacturer, 'Example Abrasives, Inc.');
  assert.equal(b.products[0].reviewedBy, 'Cassie', 'the review decision stays');
  assert.equal(b.products[1].name, 'Typed by hand');
  assert.ok(b.audit.some(e => e.type === 'Product name read again'));
});

// One 3-page SDS that was saved as one record per page before pages printing "2/3" stopped starting new SDSs.
test('a sheet saved one record per page is joined back into one record on the next run; reviews, notes and inventory are kept', async () => {
  const {confirmSegments} = await import('./bulk-core.mjs');
  const {needsJoinCheck, reviewQueue} = await import('./bulk-auto.mjs');
  const one = sheet('Grabber Adhesive', 'H225 Highly flammable liquid', 'Physical state: Liquid\nBoiling point: 130 °F\nFlash point: -0.4 °F')[0];
  // Later pages repeat a Section 1 block with a different name (the rebranded maker's original), as the real sheet does.
  const head = 'SECTION 1: IDENTIFICATION\nProduct identifier: Titebond Adhesive\n';
  const pages = [one + '\n1/3', head + 'Name CAS number %\n2/3\n' + FILL, head + 'Section 16 other\n3/3\n' + FILL];
  const two = [sheet('Other A', 'H225 Highly flammable liquid', 'Flash point: -4 °F\nBoiling point: 133 °F')[0], sheet('Other B', 'Not a hazardous mixture.', 'Physical state: Liquid')[0]];
  const {w, getPages} = await workspace([['Grabber', pages], ['Two', two]]);
  const [g, t] = w.sources;
  // The ranges as the app confirmed them before the fix, one per page.
  confirmSegments(w, g.id, [1, 2, 3].map(n => ({start: n, end: n, kind: 'SDS', name: n === 1 ? 'Grabber Adhesive' : n + '/3'})));
  assert.equal(t.suggestions.length, 2);
  confirmSegments(w, t.id, structuredClone(t.suggestions));
  const parts = w.products.filter(p => p.sourceId === g.id);
  Object.assign(parts[1], {reviewedBy: 'Cassie', reviewedAt: '2026-12-16T00:00:00Z', reviewerNotes: 'Shelf 4'});
  w.inventory.push({id: 'INV-1', materialId: parts[2].id, storage: 5, closedUse: null, openUse: null, totalQuantity: null, unit: 'gal', location: '', process: '', inventorySource: '', roomId: ''});
  const other = w.products.find(p => p.sourceId === t.id && /Other B/.test(p.name));
  Object.assign(other, {reviewedBy: 'Cassie', reviewedAt: '2026-12-16T00:00:00Z', hazards: [{type: 'No applicable code hazard identified', classification: 'Not applicable', category: 'Not applicable', sdsEvidence: 'Determined by Cassie after checking the SDS.', codeReference: 'IBC/IFC', rationale: 'Reviewer determination.', databaseChecks: []}]});
  assert.equal(w.sources.filter(needsJoinCheck).length, 2);

  const r = await processAll(w, getPages);
  const n = r.workspace;
  validateWorkspace(n);
  const mine = n.products.filter(p => p.sourceId === g.id);
  assert.deepEqual(mine.map(p => [p.id, p.name, p.pageStart, p.pageEnd]), [[parts[0].id, 'Grabber Adhesive', 1, 3]]);
  assert.deepEqual(n.sources.find(s => s.id === g.id).segments.map(s => [s.start, s.end]), [[1, 3]]);
  const p = mine[0];
  // Read again from all three pages: -0.4 F flash point, 130 F boiling point is Class IB (IFC 202).
  assert.equal(p.hazards[0].classification, 'Class IB');
  assert.equal(p.reviewerNotes, 'Shelf 4');
  assert.equal(n.inventory.find(i => i.id === 'INV-1').materialId, p.id);
  assert.equal(p.reviewedBy, '');
  assert.ok(p.questions.some(q => /one per page/.test(q) && /2\/3, p\.2, by Cassie/.test(q)), 'the reviewed page is named and the whole SDS goes back for review');
  assert.ok(reviewQueue(n).includes(p));
  assert.equal(n.audit.filter(a => a.type === 'Materials merged').length, 2, 'removed records are copied whole into the history');
  assert.ok(n.audit.some(a => a.type === 'Pages joined into one SDS' && a.detail.kept.id === p.id));
  // A real two-product PDF is left alone, review included.
  const keptOther = n.products.find(x => x.id === other.id);
  assert.equal(n.products.filter(x => x.sourceId === t.id).length, 2);
  assert.equal(keptOther.reviewedBy, 'Cassie');
  assert.equal(n.sources.filter(needsJoinCheck).length, 0, 'checked once');
});

test('joining ranges by hand merges the page records instead of refusing; cutting a record in two is still refused', async () => {
  const {confirmSegments} = await import('./bulk-core.mjs');
  const {w} = await workspace([['Four', ['a', 'b', 'c', 'd'].map(x => x + FILL)]]);
  const s = w.sources[0];
  confirmSegments(w, s.id, [{start: 1, end: 1, kind: 'SDS', name: 'A'}, {start: 2, end: 3, kind: 'SDS', name: 'B'}, {start: 4, end: 4, kind: 'SDS', name: 'C'}]);
  assert.throws(() => confirmSegments(w, s.id, [{start: 1, end: 2, kind: 'SDS', name: 'A'}, {start: 3, end: 4, kind: 'SDS', name: 'C'}]), /already has linked material records/);
  const a = w.products.find(p => p.name === 'A');
  confirmSegments(w, s.id, [{start: 1, end: 3, kind: 'SDS', name: 'A'}, {start: 4, end: 4, kind: 'SDS', name: 'C'}]);
  assert.deepEqual(w.products.map(p => [p.id === a.id, p.name, p.pageStart, p.pageEnd]), [[true, 'A', 1, 3], [false, 'C', 4, 4]]);
});

// EXXSOL D60 FLUID: 12 pages, the last holds only the running header (17 characters), so it was marked Needs OCR and the whole SDS went unread.
test('a short or blank page after Section 10 has started does not stop the SDS being read', async () => {
  const {w, getPages} = await workspace([['Exxsol', [
    sheet('EXXSOL D60 FLUID', 'H227 Combustible liquid', 'Physical state: Liquid\nAuto-ignition temperature\nFlash point\n248°C (478.4°F) [ASTM E659]\nClosed cup: 64°C (147.2°F) [ASTM D-56]\nBoiling point: 190 to 211°C (374 to 411.8°F)')[0],
    'Section 10. Stability and reactivity\n' + FILL, 'EXXSOL™ D60 FLUID']], ['Scan', [sheet('Scanned', 'H225', 'x')[0], ' ', 'Section 10. Stability\n' + FILL]]]);
  const {confirmSegments} = await import('./bulk-core.mjs');
  for (const s of w.sources) confirmSegments(w, s.id, structuredClone(s.suggestions)); // confirmed by hand, as the app requires for pages needing OCR
  assert.ok(w.products.every(p => p.readingStatus === 'Needs OCR'));
  const r = await processAll(w, getPages);
  const ex = r.workspace.products.find(p => /EXXSOL/.test(p.name));
  // 147.2 F is at or above 140 F and below 200 F: Class IIIA (IFC 202).
  assert.equal(ex.readingStatus, 'Text available');
  assert.equal(ex.hazards[0].classification, 'Class IIIA');
  // A missing page before Section 10 still holds the record for OCR.
  assert.equal(r.workspace.products.find(p => /Scanned/.test(p.name)).readingStatus, 'Needs OCR');
});
