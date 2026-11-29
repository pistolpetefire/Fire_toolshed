import test from 'node:test';
import assert from 'node:assert/strict';
import * as fflate from './vendor/fflate.mjs';
import {archiveWithPdfs} from './bulk-documents.mjs';
import {casReference} from './cas-cache.mjs';
import {semanticChecks} from './semantic.mjs';

const good = {database: 'PubChem', url: 'https://pubchem.ncbi.nlm.nih.gov/compound/180', accessed: '2026-01-02', identity: 'Acetone 67-64-1 pure', evidence: 'Flash point -20 C closed cup', result: 'Supports hazard'};
const earlier = {id: 'MAT-old', name: 'Acetone 99%', cas: '67-64-1', components: 'acetone', hazards: [{type: 'Flammable liquid', databaseChecks: [good, {...good, url: 'bad url'}]}]};
const w = {
  sources: [{id: 'SDS-1', sha256: 'a'.repeat(64), name: 'combo.pdf'}],
  products: [earlier, {id: 'MAT-new', cas: '67-64-1; 67-56-1', hazards: []}]
};
const pages = Array.from({length: 6}, (_, i) => ({number: i + 1, text: 'page ' + (i + 1) + ' text', needsOcr: false}));
const manifest = {batchId: 'BATCH-1', workspaceId: 'W', project: {basis: 'IBC Chapter 3'}, documents: [], materials: [
  {id: 'MAT-new', name: 'Cleaner', manufacturer: 'X', productNumber: '1', sdsRevision: '', physicalState: 'Liquid', cas: '67-64-1; 67-56-1', sdsIds: ['SDS-1'], sourceId: 'SDS-1', pageStart: 3, pageEnd: 4},
  {id: 'MAT-other', name: 'Other', cas: '', sdsIds: ['SDS-1'], sourceId: 'SDS-1', pageStart: 5, pageEnd: 6}]};

test('each material gets a shard with only its own pages and CAS reference records', async () => {
  const zip = await archiveWithPdfs(w, manifest, {loadPdf: async () => new Blob(['%PDF']), loadPages: async () => pages, sourceIds: ['SDS-1'], includeText: true});
  const files = fflate.unzipSync(zip), shard = id => JSON.parse(fflate.strFromU8(files['materials/' + id + '.json']));
  assert.deepEqual(shard('MAT-new').pages.map(p => p.number), [3, 4]);
  assert.deepEqual(shard('MAT-other').pages.map(p => p.number), [5, 6]);
  assert.ok(!JSON.stringify(shard('MAT-new')).includes('page 5 text'), 'no text from another material');
  assert.equal(shard('MAT-new').referenceRecords.length, 1, 'only the complete record is offered');
  assert.equal(shard('MAT-new').referenceRecords[0].recordedFor.materialId, 'MAT-old');
  assert.equal(shard('MAT-other').referenceRecords.length, 0);
  assert.match(fflate.strFromU8(files['AI-INSTRUCTIONS.txt']), /materials\/<material ID>\.json/);
});
test('reference records never include the material itself or unrelated CAS numbers', () => {
  assert.equal(casReference([{id: 'MAT-new', cas: '67-64-1', hazards: []}], {id: 'MAT-new', cas: '67-64-1'}).length, 0);
  assert.equal(casReference([earlier], {id: 'X', cas: '7732-18-5'}).length, 0);
});
test('semantic checks: clean record gives no warnings; mismatches are reported', () => {
  const ok = {cas: '67-64-1', physicalState: 'Liquid', sdsIds: ['SDS-aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'], hazards: [{type: 'Flammable liquid', classification: 'Class IB', sdsEvidence: 'Section 9, page 3: flash point -20 °C closed cup', databaseChecks: [good]}]};
  assert.deepEqual(semanticChecks(ok), []);
  const bad = {...ok, physicalState: 'Solid', hazards: [{...ok.hazards[0], sdsEvidence: 'Section 9 flash point 95 °C'}]};
  const msgs = semanticChecks(bad).join('\n');
  assert.match(msgs, /expects a liquid/); assert.match(msgs, /not below the 100/);
  assert.match(semanticChecks({...ok, hazards: [{type: 'Combustible liquid', sdsEvidence: 'Section 9 flash point 40 °F', databaseChecks: []}]}).join(), /below the 100/);
  assert.match(semanticChecks({...ok, cas: '67-64-2'}).join(), /check-digit/);
  assert.match(semanticChecks({...ok, hazards: [{...ok.hazards[0], databaseChecks: [{...good, url: 'https://example.org/a'}]}]}).join(), /not a PubChem address/);
});
