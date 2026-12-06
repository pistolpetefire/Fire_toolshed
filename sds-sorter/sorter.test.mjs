import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {freshWorkspace, newPackage, registerSource, setExtractedPages, suggestSegments, validateWorkspace} from '../hazardous-materials/bulk-core.mjs?v=20261203m';
import {processAll} from '../hazardous-materials/bulk-auto.mjs?v=20261203m';
import {xlsxBytes} from '../hazardous-materials/xlsx.mjs?v=20261130i';
import {verdict, sortWorkspace, sortedSheets} from './sorter.mjs';

const table = JSON.parse(readFileSync(new URL('../hazardous-materials/cas-hazards.json', import.meta.url)));
const FILL = ' This safety data sheet applies to the product as supplied. Read before use.'.repeat(6);
// One SDS. `cas` is the Section 3 ingredient; pass '' to leave the ingredient table without a CAS number.
const sheet = (name, s2, {cas = '56-81-5', s9 = 'Physical state: Liquid\nFlash point: Not applicable'} = {}) =>
  [`SAFETY DATA SHEET\nSECTION 1: IDENTIFICATION\nProduct identifier: ${name}\nManufacturer: Test Maker Inc.${FILL}\nSECTION 2: HAZARDS IDENTIFICATION\n${s2}\nSECTION 3: COMPOSITION\n${cas ? 'Chemical name  CAS No.  Concentration\nIngredient ' + cas + ' >99 %' : 'Mixture of non-hazardous ingredients.'}\nSECTION 9: PHYSICAL AND CHEMICAL PROPERTIES\n${s9}\nSECTION 14: TRANSPORT INFORMATION\nNot regulated.`];

async function run(items) {
  const w = freshWorkspace({edition: '2024'});
  const pkg = newPackage(w, 'test');
  const store = new Map();
  let n = 0;
  for (const [name, pages] of items) {
    const {source} = registerSource(w, {name: name + '.pdf', sha256: (++n).toString(16).padStart(64, '0'), bytes: 1000}, pkg.id, name + '.pdf');
    setExtractedPages(w, source.id, pages.map(text => ({text})));
    source.suggestions = suggestSegments(source);
    store.set(source.sha256, source.pages);
    source.pages = source.pages.map(({text, ...p}) => p);
  }
  const r = await processAll(w, async s => store.get(s.sha256), table);
  validateWorkspace(r.workspace);
  return {w: r.workspace, sorted: sortWorkspace(r.workspace, r.left)};
}
const names = list => list.map(x => x.name || x.source).sort();

test('sorts into hazard, review and removed; every file lands in exactly one list', async () => {
  const {sorted, w} = await run([
    ['Acetone', sheet('Acetone', 'H225 Highly flammable liquid', {cas: '67-64-1', s9: 'Physical state: Liquid\nBoiling point: 133 °F\nFlash point: -4 °F'})],
    ['Glycerin', sheet('Glycerin 99', 'Not classified as hazardous according to GHS.')],
    ['Hand soap', sheet('Hand soap', 'H315 Causes skin irritation.\nH319 Causes serious eye irritation.')],
    ['Scan', [' ']],
  ]);
  assert.deepEqual(names(sorted.hazard), ['Acetone']);
  assert.match(sorted.hazard[0].why, /Flammable liquid/);
  assert.deepEqual(names(sorted.removed), ['Glycerin 99', 'Hand soap']);
  assert.deepEqual(names(sorted.review), []);
  assert.deepEqual(names(sorted.notRead), ['Scan.pdf']);
  assert.equal(sorted.counts.total, 4);
  assert.equal(sorted.counts.hazard + sorted.counts.review + sorted.counts.removed, 4, 'nothing is lost or counted twice');
  assert.equal(w.products.length, 3);
});

test('irritants and sensitisers alone are not hazards', async () => {
  const {sorted} = await run([['Irritant', sheet('Skin cleaner', 'H315 Causes skin irritation.\nH317 May cause an allergic skin reaction.')]]);
  assert.deepEqual(names(sorted.removed), ['Skin cleaner']);
});

test('a clean SDS does not remove a product whose ingredient CAS is on the hazard list ("CAS before SDS")', async () => {
  // The sheet says "not hazardous" but lists acetone (67-64-1, flammable liquid H225).
  const {sorted} = await run([['Liar', sheet('Cleaner X', 'Not classified as hazardous according to GHS.', {cas: '67-64-1'})]]);
  assert.equal(sorted.removed.length, 0);
  assert.equal(sorted.hazard.length + sorted.review.length, 1);
});

test('no CAS number to check: stays on the list for review, never removed', async () => {
  const {sorted} = await run([['No CAS', sheet('Mystery mix', 'Not classified as hazardous according to GHS.', {cas: ''})]]);
  assert.equal(sorted.removed.length, 0);
  assert.match(sorted.review[0].why, /CAS/);
});

test('H302 alone is a question, so it is held for review rather than removed', async () => {
  const {sorted} = await run([['Harmful', sheet('Harmful stuff', 'H302 Harmful if swallowed.')]]);
  assert.equal(sorted.removed.length, 0);
  assert.equal(sorted.hazard.length + sorted.review.length, 1);
});

test('verdict never removes a product that was not read', () => {
  assert.equal(verdict({name: 'X', hazards: [], questions: [], readingStatus: 'Needs OCR'}).kind, 'review');
  assert.equal(verdict({name: 'X', hazards: [], questions: []}).kind, 'review');
  assert.equal(verdict({name: 'X', hazards: [{type: 'Flammable liquid', classification: 'Class IB'}], questions: ['check flash point']}).kind, 'review');
});

test('sorted workbook builds with all four sheets', async () => {
  const {sorted, w} = await run([['Acetone', sheet('Acetone', 'H225 Highly flammable liquid', {cas: '67-64-1', s9: 'Physical state: Liquid\nBoiling point: 133 °F\nFlash point: -4 °F'})], ['Glycerin', sheet('Glycerin 99', 'Not classified as hazardous according to GHS.')]]);
  const sheets = sortedSheets(w, sorted, {reviewer: 'K. Clay'});
  assert.deepEqual(sheets.map(s => s.name), ['Summary', 'Hazard list', 'Needs review', 'Removed (no hazard)']);
  const bytes = xlsxBytes(null, sheets);
  assert.equal(String.fromCharCode(bytes[0], bytes[1]), 'PK');
  assert.ok(!JSON.stringify(sheets).match(/https?:|github\.io|toolshed/i), 'no link back to the tool shed in any output');
});

test('each row shows the H numbers read and what the CAS list said', async () => {
  const {sorted} = await run([
    ['Soap', sheet('Hand soap', 'H315 Causes skin irritation.\nH319 Causes serious eye irritation.')],
    ['Liar', sheet('Cleaner X', 'Not classified as hazardous according to GHS.', {cas: '67-64-1'})],
  ]);
  const soap = sorted.removed[0];
  assert.match(soap.h, /H315/); assert.match(soap.h, /H319/);
  assert.equal(soap.cas, '56-81-5'); assert.equal(soap.casResult, 'none listed');
  const liar = [...sorted.hazard, ...sorted.review].find(x => x.name === 'Cleaner X');
  assert.match(liar.casResult, /LISTED/); assert.match(liar.cas, /67-64-1/);
});
