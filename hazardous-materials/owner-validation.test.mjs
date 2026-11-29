import test from 'node:test';
import assert from 'node:assert/strict';
import * as fflate from './vendor/fflate.mjs';
import {ownerValidationXml, hardenOwnerSheetXml, hardenOwnerWorkbook, LISTS} from './owner-validation.mjs';
import {OWNER_COLUMNS} from './bulk-core.mjs';

test('validation covers every enumerated and numeric owner column', () => {
  const x = ownerValidationXml();
  assert.equal((x.match(/<dataValidation /g) || []).length, 13);
  assert.match(x, /type="list"[^>]*sqref="G2:G5000"/);
  assert.ok(x.includes(LISTS.unit.join(',')));
});
test('sheet XML gets a frozen pane and validations in schema order', () => {
  const xml = '<worksheet><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetData/><autoFilter ref="A1:Y3"/><pageMargins left="0.7"/></worksheet>';
  const out = hardenOwnerSheetXml(xml, Object.keys(OWNER_COLUMNS));
  assert.ok(out.indexOf('<pane') < out.indexOf('<sheetData'));
  assert.ok(out.indexOf('<autoFilter') < out.indexOf('<dataValidations') && out.indexOf('<dataValidations') < out.indexOf('<pageMargins'));
  assert.equal(hardenOwnerSheetXml(out, []), out, 'idempotent');
});
test('a workbook that cannot be patched is returned unchanged', () => {
  const zip = fflate.zipSync({'xl/workbook.xml': fflate.strToU8('<workbook><sheets/></workbook>'), 'xl/_rels/workbook.xml.rels': fflate.strToU8('<Relationships/>')});
  assert.equal(hardenOwnerWorkbook(zip, fflate), zip);
});
