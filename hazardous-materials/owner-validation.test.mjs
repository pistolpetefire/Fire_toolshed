import test from 'node:test';
import assert from 'node:assert/strict';
import * as fflate from './vendor/fflate.mjs';
import {ownerValidationXml,buildOwnerWorkbook,clientFormDefaults,passwordHash,COLUMN_ORDER,VISIBLE,LISTS} from './owner-validation.mjs';
import {OWNER_COLUMNS} from './bulk-core.mjs';

test('validation covers every enumerated and numeric owner column', () => {
  const x = ownerValidationXml();
  assert.equal((x.match(/<dataValidation /g) || []).length, 13);
  assert.ok(x.includes(LISTS.unit.join(',')));
});
test('client workbook shows only client columns, is locked, and keeps every import column', () => {
  const files = fflate.unzipSync(buildOwnerWorkbook([{inventoryId:'INV-1',materialId:'MAT-1',product:'A & B <x>',productNumber:'007'}], fflate, {password:'test'}));
  const sheet = fflate.strFromU8(files['xl/worksheets/sheet1.xml']);
  assert.deepEqual([...COLUMN_ORDER].sort(), Object.keys(OWNER_COLUMNS).sort());
  assert.equal((sheet.match(/hidden="1"/g) || []).length, COLUMN_ORDER.length - Object.keys(VISIBLE).length);
  assert.ok(!('inventoryId' in VISIBLE) && !('materialId' in VISIBLE));
  assert.ok(sheet.includes('A &amp; B &lt;x&gt;') && sheet.includes('>007<'));
  const order = ['<sheetViews','<cols','<sheetData','<sheetProtection','<autoFilter','<dataValidations','<pageMargins','<pageSetup'].map(a => sheet.indexOf(a));
  assert.deepEqual(order, [...order].sort((a,b) => a-b));
  assert.ok(order.every(i => i > 0));
  assert.match(fflate.strFromU8(files['xl/workbook.xml']), /workbookProtection workbookPassword="[0-9A-F]{4}" lockStructure="1"/);
});
test('password hash matches the Excel algorithm', () => { assert.equal(passwordHash('password'), '83AF'); });
test('returned client form takes presence and basis only from entered quantities', () => {
  assert.deepEqual(clientFormDefaults({storage:'',onSite:''}), {storage:'',onSite:''});
  assert.deepEqual(clientFormDefaults({storage:5}), {storage:5,quantityBasis:'Maximum expected',onSite:'Yes'});
  assert.equal(clientFormDefaults({storage:0}).onSite, undefined);
});
