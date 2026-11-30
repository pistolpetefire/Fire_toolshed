import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { extractPdfText } from './pdf.mjs';
import { parse, resolve } from './core.mjs';
const fx = (n) => new URL('./fixtures/' + n, import.meta.url).pathname;

// Fixtures are synthetic reports built in the layout of a Viking vCalc summary, from four different PDF producers.
for (const f of ['chromium-text.pdf', 'objstm-text.pdf', 'reportlab-text.pdf']) {
  test(`pdf import: ${f} gives the calc values`, async () => {
    const r = await extractPdfText(readFileSync(fx(f)));
    assert.equal(r.hasTextLayer, true); assert.deepEqual(r.problems, []);
    const p = parse(r.text);
    assert.equal(p.fields.flow.value, 2485.15); assert.equal(p.fields.pressure.value, 128.96); assert.equal(p.fields.hose.value, 500);
    assert.deepEqual(p.test, { staticPsi: 167, residualPsi: 155, flowGpm: 2500 });
    assert.equal(resolve(p, { duration: 120 }).ready, true);
  });
}

test('pdf import: object streams and Flate compression are read (qpdf object-stream copy)', async () => {
  const r = await extractPdfText(readFileSync(fx('objstm-text.pdf')));
  assert.match(r.text, /Total water required \(including hose streams\) 2485\.15 gpm @ 128\.96 psi/);
  assert.match(r.text, /Static Pressure +167\.00 psi/);
});

function type3Pdf() {
  const objs = [
    '<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</R9 5 0 R>>>>>>',
    null, '<</Type/Font/Subtype/Type3/FontBBox[0 0 10 10]/FontMatrix[0.001 0 0 0.001 0 0]/CharProcs<</a 6 0 R>>/Encoding<</Type/Encoding/Differences[65/a]>>/FirstChar 65/LastChar 65/Widths[500]>>',
    null,
  ];
  const content = 'BT /R9 12 Tf 50 700 Td (AAAA AAAA 2485.15 gpm) Tj ET';
  const cp = '500 0 0 0 10 10 d1 0 0 m 10 10 l S';
  const body = [objs[0], objs[1], objs[2], `<</Length ${content.length}>>\nstream\n${content}\nendstream`, objs[4], `<</Length ${cp.length}>>\nstream\n${cp}\nendstream`];
  let out = '%PDF-1.4\n'; body.forEach((b, i) => { out += `${i + 1} 0 obj\n${b}\nendobj\n`; }); out += 'trailer<</Root 1 0 R>>\n%%EOF';
  return new TextEncoder().encode(out);
}

test('pdf import: a Type 3 font with no text mapping is reported as no text layer, never read as garbage', async () => {
  const r = await extractPdfText(type3Pdf());
  assert.equal(r.hasTextLayer, false); assert.deepEqual(r.blind, [1]);
  assert.equal(r.text.replace(/\s/g, ''), '');
  assert.match(r.problems.join(' '), /no text layer/);
});

test('pdf import: not a PDF, and a PDF with a missing structure, fail cleanly', async () => {
  assert.match((await extractPdfText(new TextEncoder().encode('hello'))).problems[0], /not a PDF/);
  const r = await extractPdfText(new TextEncoder().encode('%PDF-1.4\n%%EOF'));
  assert.equal(r.hasTextLayer, false); assert.ok(r.problems.length);
});

test('pdf import: the customer Bluebeam-processed sample (local only) is detected as having no readable summary pages', async (t) => {
  const f = '/mnt/user-data/attachments/38aab813-f93d-5649-a5d7-c372c5b04dd8/44b767c8-Keystone_Storage_ESFR_Hydraulic_Calculation_Report_V2.pdf';
  if (!existsSync(f)) return t.skip('sample not present');
  const r = await extractPdfText(readFileSync(f));
  assert.ok(r.blind.includes(1) && r.blind.includes(2));
  assert.equal(parse(r.text).fields.flow.status, 'MISSING');
});
