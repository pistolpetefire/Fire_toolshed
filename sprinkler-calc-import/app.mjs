import { parse, resolve, buildHandoff, htmlToText, mergeCalcs, chainHandoff } from './core.mjs';
import { extractPdfText } from './pdf.mjs';
const SC = window.SupplyCheck;
const K = { spr: 'fireToolshed.sprinklerHandoff.v1', flow: 'fireToolshed.flowTestHandoff.v1', proj: 'fireToolshed.project.v1', basis: 'fireToolshed.supplyBasis.v1', calcs: 'fireToolshed.calcImports.v1' };
let fileName = '';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const get = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const SAMPLE = `SYNTHETIC EXAMPLE - not from any real product
Hydraulic Calculation Summary
Hazard: Ordinary Hazard Group 2
Density 0.20 gpm/ft2 over 1,500 ft2
Sprinkler flow 720.4 gpm
Hose allowance 250 gpm
Total flow at source 970.4 gpm
Required pressure at source 71.3 psi
Static pressure at source 68.0 psi
Duration 90 minutes`;
const LABEL = { flow: 'Flow at source (gpm, incl. hose)', pressure: 'Pressure at source (psi)', hose: 'Hose allowance (gpm)', duration: 'Duration (min)' };
let parsed = null; const choice = {};
const basis = Object.assign({ testElevFt: '', riserElevFt: '', marginPct: 10, leadInLossPsi: '' }, get(K.basis) || {});
const numOrNull = (v) => (v === '' || v == null || !isFinite(Number(v)) ? null : Number(v));

function drawFound() {
  if (!parsed) return;
  const f = parsed.fields;
  $('found').innerHTML = (parsed.software ? `<p class="note">Looks like ${esc(parsed.software)} output.</p>` : '') +
    Object.keys(LABEL).map((k) => {
      const x = f[k];
      let body = '';
      if (x.status === 'FOUND') body = `<code>line ${x.candidates[0].line}: ${esc(x.candidates[0].text)}</code>`;
      else if (x.status === 'AMBIGUOUS') body = x.candidates.map((c, i) => `<label class="opt"><input type="radio" name="c-${k}" value="${c.value}" ${choice[k] === c.value ? 'checked' : ''}> ${c.value} <code>line ${c.line}: ${esc(c.text)}</code></label>`).join('');
      else if (k === 'duration') body = `<select data-k="${k}"><option value="">choose</option>${[30, 45, 60, 90, 120, 180].map((m) => `<option ${choice[k] === m ? 'selected' : ''}>${m}</option>`).join('')}</select> <span class="note">not found in the text</span>`;
      else body = `<input type="number" step="any" data-k="${k}" value="${choice[k] ?? ''}"> <span class="note">not found in the text</span>`;
      const shown = x.status === 'FOUND' ? x.value : (choice[k] ?? '');
      return `<div class="row"><b>${LABEL[k]}</b><span class="${x.status}">${x.status}${shown !== '' ? ' ' + shown : ''}</span><div>${body}</div></div>`;
    }).join('');
  $('found').querySelectorAll('input[type=radio]').forEach((r) => r.addEventListener('change', () => { choice[r.name.slice(2)] = Number(r.value); update(); }));
  $('found').querySelectorAll('[data-k]').forEach((e) => e.addEventListener('input', () => { choice[e.dataset.k] = numOrNull(e.value); update(false); }));
  update();
}

function drawBasis() {
  const ft = get(K.flow);
  const t = ft ? `Flow test saved: static ${ft.staticPressure ?? ft.staticPsi} / residual ${ft.residualPressure ?? ft.residualPsi} psi at ${ft.flowAtResidual ?? ft.flowGpm} gpm${ft.label ? ' (' + esc(ft.label) + ')' : ''}.` : 'No flow test saved. Open Flow Test Report and capture it, then come back.';
  $('basis').innerHTML = `<p class="note">${t}</p><div class="grid">
  <label>Test hydrant elevation (ft)<input id="b-te" type="number" step="any" value="${basis.testElevFt}"></label>
  <label>Riser base elevation (ft)<input id="b-re" type="number" step="any" value="${basis.riserElevFt}"></label>
  <label>Supply margin (%)<input id="b-m" type="number" step="any" value="${basis.marginPct}"></label>
  <label>Lead-in friction loss (psi, optional)<input id="b-l" type="number" step="any" value="${basis.leadInLossPsi}"></label></div>
  <p class="note">Elevations come from the civil utility sheets, same datum for both. Margin is a project policy.</p>`;
  [['b-te', 'testElevFt'], ['b-re', 'riserElevFt'], ['b-m', 'marginPct'], ['b-l', 'leadInLossPsi']].forEach(([id, k]) => $(id).addEventListener('input', () => { basis[k] = $(id).value; put(K.basis, basis); update(false); }));
}

function flowTest() {
  const f = get(K.flow); if (!f) return null;
  const t = { staticPsi: Number(f.staticPressure ?? f.staticPsi), residualPsi: Number(f.residualPressure ?? f.residualPsi), flowGpm: Number(f.flowAtResidual ?? f.flowGpm) };
  return SC.testOk(t) ? Object.assign(t, { label: f.label || '', source: 'Flow Test Report capture' }) : null;
}

let current = null;
function update() {
  if (!parsed) return;
  const r = resolve(parsed, choice);
  const svc = get('fireToolshed.serviceLineHandoff.v1');
  const saved = flowTest();
  const calcT = parsed.test ? { staticPsi: parsed.test.staticPsi, residualPsi: parsed.test.residualPsi, flowGpm: parsed.test.flowGpm, label: 'Flow test as entered in the calc report', source: 'Third-party calc report' } : null;
  const ft = saved || calcT;
  const supply = r.ready ? SC.check({ test: ft, demandGpm: r.vals.flow, demandPsi: r.vals.pressure, testElevFt: numOrNull(basis.testElevFt), riserElevFt: numOrNull(basis.riserElevFt), marginPct: numOrNull(basis.marginPct), leadInLossPsi: numOrNull(basis.leadInLossPsi) ?? (svc && svc.lossExElevationPsi >= 0 ? svc.lossExElevationPsi : null) }) : null;
  current = { r, ft, supply };
  let h = '';
  if (!r.ready) h += `<div class="big UNRESOLVED">Not ready: ${r.problems.map(esc).join(' ')}</div>`;
  r.checks.forEach((c) => { h += `<p class="note">⚠ ${esc(c)}</p>`; });
  if (!saved && calcT) h += '<p class="note">⚠ No flow test is saved in the Toolshed. Using the test printed in the calc report (static ' + calcT.staticPsi + ' / residual ' + calcT.residualPsi + ' psi at ' + calcT.flowGpm + ' gpm). Capture the real Flow Test Report to replace it.</p>';
  if (saved && calcT) { const d = (a, b) => Math.abs(a - b) > 0.01 * Math.max(a, b); if (d(saved.staticPsi, calcT.staticPsi) || d(saved.residualPsi, calcT.residualPsi) || d(saved.flowGpm, calcT.flowGpm)) h += '<p class="note">⚠ The saved flow test (' + saved.staticPsi + '/' + saved.residualPsi + ' psi at ' + saved.flowGpm + ' gpm) differs from the test in the calc report (' + calcT.staticPsi + '/' + calcT.residualPsi + ' at ' + calcT.flowGpm + '). The saved test is used. Make sure the calc was run on the same test.</p>'; }
  if (supply) {
    h += `<div class="big ${supply.status}">${supply.status === 'UNRESOLVED' ? 'Supply not checked' : 'Supply ' + supply.status}: ${esc(supply.message)}</div>`;
    if (supply.status !== 'UNRESOLVED') h += `<table><tr><td>Curve at ${Math.round(supply.demandGpm)} gpm</td><td>${supply.curvePsi} psi</td></tr><tr><td>Elevation</td><td>${supply.elevationApplied ? supply.elevationPsi + ' psi' : 'not applied'}</td></tr><tr><td>After ${supply.marginPct}% margin</td><td>${supply.usablePsi} psi</td></tr><tr><td>Lead-in loss</td><td>${supply.leadInLossPsi == null ? 'not deducted' : supply.leadInLossPsi + ' psi'}</td></tr><tr><td>Net available / demand</td><td>${supply.netAvailablePsi} / ${supply.demandPsi} psi</td></tr></table>`;
    supply.notes.forEach((n) => { h += `<p class="note">⚠ ${esc(n)}</p>`; });
  } else if (r.ready) h += '<p class="note">Supply not checked: no valid flow test saved. The demand can still be sent.</p>';
  $('result').innerHTML = h;
  $('send').disabled = $('sendopen').disabled = !r.ready;
}

function send(open) {
  if (!current || !current.r.ready) return;
  const proj = get(K.proj) || {};
  if (parsed.project && parsed.project.name && !proj.projectName) { proj.projectName = parsed.project.name; if (parsed.project.location && !proj.facility) proj.facility = parsed.project.location; put(K.proj, proj); }
  const payload = buildHandoff({ vals: current.r.vals, parsed, project: proj, supply: current.supply && current.supply.status !== 'UNRESOLVED' ? current.supply : null, flowTest: current.ft });
  const list = mergeCalcs(get(K.calcs), payload, fileName);
  const chain = chainHandoff(list);
  if (!put(K.calcs, list) || !put(K.spr, chain)) { $('sendnote').textContent = 'Could not save in this browser (storage blocked).'; return; }
  const ctl = chain.calcs.find((c) => c.controlling);
  $('sendnote').textContent = `Sent: ${Math.round(payload.flowGpm)} gpm at ${payload.pressurePsi} psi for ${payload.durationMin} min${payload.areaName ? ' (' + payload.areaName + ')' : ''}. ` + (list.length > 1 ? `${list.length} calcs are kept; the chain uses the controlling one (${ctl.areaName || ctl.fileName || 'calc'}: ${Math.round(ctl.flowGpm)} gpm at ${ctl.pressurePsi} psi). ` : '') + 'Pump, Tank, Service Line, Loop and Summary now read it.';
  if (open) location.href = '../fire-pump-sizer/';
}

function read() {
  parsed = parse($('src').value);
  Object.keys(choice).forEach((k) => delete choice[k]);
  const t = $('src').value;
  const garbled = t.length > 60 && !parsed.seen && !/[a-z]{4,}/i.test(t.replace(/[^\x20-\x7e]/g, ''));
  $('srcnote').textContent = parsed.seen ? `Found ${parsed.seen} numbers with units.` : garbled
    ? 'That text is unreadable. The PDF has no text layer. This happens when a vCalc report has been run through Bluebeam (Brewery / optimize) or printed as images. Paste from the original vCalc PDF instead.'
    : 'No numbers with units found. Paste the summary page text.';
  drawFound();
}
$('read').addEventListener('click', read);
$('sample').addEventListener('click', () => { $('src').value = SAMPLE; read(); });
$('file').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  fileName = f.name;
  const buf = await f.arrayBuffer();
  const isPdf = /\.pdf$/i.test(f.name) || String.fromCharCode(...new Uint8Array(buf.slice(0, 5))) === '%PDF-';
  if (!isPdf) {
    const raw = new TextDecoder().decode(buf);
    const isHtml = /\.html?$/i.test(f.name) || /^\s*(<!doctype html|<html)/i.test(raw);
    $('src').value = isHtml ? htmlToText(raw) : raw; read();
    $('srcnote').textContent = isHtml ? 'Read the HTML report ' + f.name + '.' : '';
    return;
  }
  $('srcnote').textContent = 'Reading the PDF…';
  let r; try { r = await extractPdfText(buf); } catch (err) { r = { text: '', hasTextLayer: false, problems: ['The PDF could not be read: ' + err.message] }; }
  $('src').value = r.text; read();
  const found = parsed && parsed.fields && (parsed.fields.flow.status !== 'MISSING' || parsed.fields.pressure.status !== 'MISSING');
  const probs = (r.problems || []).join(' ');
  $('srcnote').textContent = (found ? 'Read ' + r.pages + ' page(s) from ' + f.name + '. ' : '') + (found ? probs : (probs || 'No calc values were found in this PDF.') + ' If this report was run through Bluebeam or printed as images, use the original vCalc PDF; otherwise use the manual entry button.');
});
$('manual').addEventListener('click', () => { $('src').value = ''; read(); $('srcnote').textContent = 'Enter the four values from the calc summary sheet.'; });
$('clearcalcs').addEventListener('click', () => { try { localStorage.removeItem(K.calcs); localStorage.removeItem(K.spr); } catch {} $('sendnote').textContent = 'Removed every imported calc and the sprinkler demand the chain was reading.'; });
$('send').addEventListener('click', () => send(false));
$('sendopen').addEventListener('click', () => send(true));
$('send').disabled = $('sendopen').disabled = true;
drawBasis();
