import test from 'node:test';
import assert from 'node:assert/strict';
import {extractIdentity} from './bulk-core.mjs';
// Layouts seen in real SDSs (text reduced to the identity lines; no vendor content copied beyond field values).
test('bare product name under the Section 1 heading, plural product-number label, unlabeled company block', () => {
  const r = extractIdentity(['Revision Date:   August 21, 2024','SECTION 1 PRODUCT AND COMPANY IDENTIFICATION','Example Hydraulic Oil AW 32, 46, 68','Product Use:   Hydraulic Oil','Product Number(s):   219612, 230340','Company Identification','Example Products Company','a division of Example Inc.','SECTION 2 HAZARDS IDENTIFICATION'].join('\n'));
  assert.equal(r.name, 'Example Hydraulic Oil AW 32, 46, 68');
  assert.equal(r.productNumber, '219612, 230340');
  assert.equal(r.manufacturer, 'Example Products Company');
  assert.equal(r.sdsRevision, 'August 21, 2024');
});
test('colon-less two-column layout; current revision wins over original issue date', () => {
  const r = extractIdentity(['1.Identification','Product identifier   Example ®   Wash Buffer','Product code   10-0176','Manufacturer/Importer/Supplier/Distributor information','Manufacturer/Supplier   Example Finetek USA, Inc.','Physical state   Clear Liquid','Issue date   09/28/2021','Revision date   10/22/2021'].join('\n'));
  assert.equal(r.name, 'Example ® Wash Buffer');
  assert.equal(r.manufacturer, 'Example Finetek USA, Inc.');
  assert.equal(r.sdsRevision, '10/22/2021');
  assert.equal(r.physicalState, 'Clear Liquid');
});
test('labeled layouts still work and a missing field stays blank', () => {
  const r = extractIdentity('Product identifier: Acetone\nProduct code: A-100\nCompany name: ACME Chem\nRevision date: 2023-01-05');
  assert.deepEqual([r.name, r.productNumber, r.manufacturer, r.sdsRevision, r.physicalState], ['Acetone','A-100','ACME Chem','2023-01-05','']);
});

import {suggestSegments, setExtractedPages, freshWorkspace, registerSource, newPackage, validCas, compositionCas} from './bulk-core.mjs';
const split = pages => { const w = freshWorkspace(), pkg = newPackage(w, 't'); const {source} = registerSource(w, {name: 'x.pdf', sha256: 'a'.repeat(64), bytes: 1}, pkg.id, 'x'); setExtractedPages(w, source.id, pages.map(text => ({text}))); return suggestSegments(source); };
const filler = 'handling and storage text '.repeat(6);
test('a running Section 1 header on later pages does not split one SDS', () => {
  const r = split(['SECTION 1: IDENTIFICATION\nProduct name: Foo\n' + filler, 'SECTION 1: IDENTIFICATION (continued)\nProduct name: Foo\n' + filler, 'Section 9 ' + filler]);
  assert.deepEqual(r.map(x => [x.start, x.end, x.name]), [[1, 3, 'Foo']]);
});
// Grabber GDWAV layout: every page carries the first page's text (Section 1 heading, product identifier) as a hidden layer,
// then its own page number on a bare line ("2/14"). Bare-line text taken from the SDS; the filler stands for the rest of the page.
test('pages printing their own page number 2 or more never start a new SDS', async () => {
  const {laterPage} = await import('./bulk-core.mjs');
  const head = 'Safety Data Sheet\nTitebond PROvantage Subfloor Adhesive\nGHS product identifier\nSection 1.   Identification\nSection 2. Hazards identification\n';
  const pages = [head + 'Section 3: Composition/information on ingredients\n1/14\n' + filler];
  for (let n = 2; n <= 14; n++) pages.push(head + 'Section 4: First-aid measures\n' + n + '/14\nName   CAS number   %\n' + filler);
  assert.deepEqual(split(pages).map(x => [x.start, x.end]), [[1, 14]]);
  assert.equal(laterPage('Page 2 of 9'), true);
  assert.equal(laterPage('Page: 3/9'), true);
  assert.equal(laterPage('x\n 5 / 14 \ny'), true);
  assert.equal(laterPage('Page 1 of 4'), false);
  assert.equal(laterPage('Revision date 6/2/2015'), false, 'dates are not page numbers');
  assert.equal(laterPage('x\n12/4\ny'), false, 'a number larger than the page total is not a page number');
  // A second SDS whose first page says "Page 1 of 3" still splits off.
  const r = split(['SECTION 1: IDENTIFICATION\nProduct name: Foo\nPage 1 of 2\n' + filler, 'Page 2 of 2\n' + filler, 'SECTION 1: IDENTIFICATION\nProduct name: Bar\nPage 1 of 1\n' + filler]);
  assert.deepEqual(r.map(x => [x.start, x.end, x.name]), [[1, 2, 'Foo'], [3, 3, 'Bar']]);
});
test('a page number or table heading is never taken as the product name', () => {
  const w = freshWorkspace(), pkg = newPackage(w, 't');
  const {source} = registerSource(w, {name: 'Grabber GDWAV Drywall Adhesive_Grabber Construction Products.pdf', sha256: 'b'.repeat(64), bytes: 1}, pkg.id, 'x');
  setExtractedPages(w, source.id, [{text: 'Section 1.   Identification\nSection 2. Hazards identification\nName   CAS number   %\n' + filler}]);
  assert.equal(suggestSegments(source)[0].name, 'Grabber GDWAV Drywall Adhesive');
});
test('two different products in one PDF still split', () => {
  const r = split(['SECTION 1: IDENTIFICATION\nProduct name: Foo\n' + filler, 'Section 9 ' + filler, 'SECTION 1: IDENTIFICATION\nProduct name: Bar\n' + filler]);
  assert.deepEqual(r.map(x => [x.start, x.end, x.name]), [[1, 2, 'Foo'], [3, 3, 'Bar']]);
});
test('flattened one-line identity labels are separated', () => {
  const r = extractIdentity('SECTION 1: IDENTIFICATION\nProduct Name Acetone Product Code A-1 Company name ACME Chem\nSECTION 2 HAZARDS');
  assert.deepEqual([r.name, r.productNumber, r.manufacturer], ['Acetone', 'A-1', 'ACME Chem']);
});
test('CAS numbers come from Section 3 only and must pass the check digit', () => {
  assert.equal(validCas('64742-54-7'), true); assert.equal(validCas('64742-54-8'), false); assert.equal(validCas('7732-18-5'), true);
  const text = ['Product identifier: Cleaner', 'SECTION 3 COMPOSITION', 'Water 7732-18-5 90%', 'Bad 7732-18-4 1%', 'SECTION 8 EXPOSURE', 'Methanol 67-56-1 limit', 'SECTION 15 REGULATORY', 'HCl 7647-01-0'].join('\n');
  const c = compositionCas(text);
  assert.deepEqual(c.main, ['7732-18-5']); assert.deepEqual(c.other, ['67-56-1', '7647-01-0']); // 7732-18-4 fails the check digit
  assert.deepEqual(compositionCas('no section three here 67-56-1'), {main: [], other: ['67-56-1']});
  assert.equal(extractIdentity(text).cas, '7732-18-5 | outside Section 3: 67-56-1; 7647-01-0');
});

test('identity cleanup: labels stripped, long lists trimmed, revision cut, hash file names ignored', async () => {
  const {identityFromFileName} = await import('./bulk-core.mjs');
  assert.deepEqual(identityFromFileName('a'.repeat(64)+'.pdf'), {name:'', manufacturer:''});
  const out = split(['SECTION 1: IDENTIFICATION\nProduct name: Foo\nSupplier:   ACME CORP\nProduct code: 1, 2, 3, 4, 5\nRevision date: 04/03/2014   Date of issue: 04/03/2014   Version: 1.0\nSECTION 2: HAZARDS IDENTIFICATION\nx'])[0];
  assert.equal(out.manufacturer, 'ACME CORP'); assert.equal(out.sdsRevision, '04/03/2014'); assert.ok(out.productNumber.endsWith('...'));
});

test('revision and manufacturer cleanup: label and bullet stripped, text without a digit dropped', () => {
  const out = split(['SECTION 1: IDENTIFICATION\nProduct name: Foo\nManufacturer: • Special Metals\nSECTION 2: HAZARDS IDENTIFICATION\nRevision date: /Date of revision : 10/5/2024\nx'])[0];
  assert.equal(out.manufacturer, 'Special Metals');
  assert.ok(!/revision/i.test(out.sdsRevision));
});

test('file-name guess keeps a multi-word maker together', async () => {
  const {identityFromFileName: f} = await import('./bulk-core.mjs');
  assert.deepEqual(f('LOCTITE_495_Henkel_Corporation.pdf'), {name:'LOCTITE 495', manufacturer:'Henkel Corporation'});
  assert.deepEqual(f('Marsh_Blue_Spray_Stencil_Ink_MSSC__LLC.pdf'), {name:'Marsh Blue Spray Stencil Ink', manufacturer:'MSSC LLC'});
  assert.deepEqual(f('Methanol_Fisher_Scientific.pdf'), {name:'Methanol Fisher Scientific', manufacturer:''});
  assert.deepEqual(f('MOBIL_SHC_634_EXXON_MOBIL_CORPORATION.pdf', ['Exxon Mobil Corporation']), {name:'MOBIL SHC 634', manufacturer:'Exxon Mobil Corporation'});
  const g = f('MOBIL_SHC_634_EXXON_MOBIL_CORPORATION.pdf');
  assert.notEqual(g.manufacturer, 'CORPORATION');
});

test('"Product identifier used on the label" is a label: the name is read from its own line or the Product Name line', async () => {
  const {identityFromFileName: f, junkName} = await import('./bulk-core.mjs');
  // Wrapped heading, name on a "Product Name:" line, two makers side by side.
  const a = split(['SAFETY DATA SHEET\nSECTION 1 : IDENTIFICATION\nProduct identifier used on\nthe label:\nProduct Name:   Example Discs\nProduct Code:   Example\nManufacturer Name:   Example Abrasives, Inc.   Example Canada, Inc.\nSECTION 2 : HAZARD(S) IDENTIFICATION\nx'])[0];
  assert.equal(a.name, 'Example Discs'); assert.equal(a.manufacturer, 'Example Abrasives, Inc.');
  // Name on the same line; "Product Code(s)" keeps only the code.
  const b = split(['SECTION 1. IDENTIFICATION\nProduct identifier used on the label :   EXAMPLE BRAKE CLEANER\nProduct Code(s)   M705C\nSECTION 2. HAZARDS IDENTIFICATION\nx'])[0];
  assert.equal(b.name, 'EXAMPLE BRAKE CLEANER'); assert.equal(b.productNumber, 'M705C');
  // Name on the next line with a stray " :" after it.
  assert.equal(extractIdentity('SECTION 1. IDENTIFICATION\nProduct identifier used on the label\nExample Z60 :\nProduct Code(s)   :   Z60').name, 'Example Z60');
  // Empty "Product identifier" heading over a "Product Code(s)" line: the name is on the "Product Name" line.
  const c = extractIdentity('Section 1: Identification\n1.1. Product identifier\nProduct Code(s)   471\nProduct Name   Example 550\nSynonyms   x');
  assert.equal(c.name, 'Example 550'); assert.equal(c.productNumber, '471');
  // File-copy markers are not part of the maker.
  assert.deepEqual(f('Example Wheel_Example Abrasives, Inc_[1].pdf'), {name: 'Example Wheel', manufacturer: 'Example Abrasives, Inc'});
  assert.deepEqual(f('Example Wheel_Example Abrasives, Inc_.pdf'), {name: 'Example Wheel', manufacturer: 'Example Abrasives, Inc'});
  for (const n of ['used on', 'used on the label:', 'USED ON LABEL:', 'Product Code(s) 471', 'Red Grease_Example Industries, Inc', 'Product form: Mixture', 'Product Description AFA-6749 NP ACETATE', 'FINISH Classic Powder - Regular Product Identification Code']) assert.ok(junkName(n), n);
  for (const n of ['Example Discs', 'Used Oil Absorbent', 'R-22', 'Product Formulation Cleaner']) assert.ok(!junkName(n), n);
});

// Section 1 layouts from the Bremen sheets (field values only).
test('"Product form" ahead of the name, a "Product Description" name line, and "Product Identification Code" on the name line', () => {
  assert.equal(extractIdentity('SECTION 1: Identification of the substance/mixture and of the company/undertaking\n1.1.   Product identifier\nProduct form:   Mixture\nProduct name:   SONIC-KLEEN\nProduct code:   SK-06; SK-30').name, 'SONIC-KLEEN');
  assert.equal(extractIdentity('1. IDENTIFICATION OF THE SUBSTANCE/PREPARATION AND OF THE COMPANY/UNDERTAKING\nProduct Identifier\nProduct Description   AFA-6749 NP ACETATE\nProduct Identifier   3.470.3.006749').name, 'AFA-6749 NP ACETATE');
  assert.equal(extractIdentity('1. IDENTIFICATION OF THE PREPARATION AND THE COMPANY IDENTIFICATION.\nTrade Name:   FINISH Classic Powder - Regular   Product Identification Code\n03635-01018-Xi').name, 'FINISH Classic Powder - Regular');
});
