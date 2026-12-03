import {evaluate, toCsv, linesFromItems, parseScales, findLabels, FIELDS, ITEMS, MEASURE_RULES, CONFIRM_RULES, EXAMPLE_INPUT} from './core.mjs';
const $ = id => document.getElementById(id);
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'class' ? e.className = v : e.setAttribute(x, v); for (const c of k) e.append(c); return e; };
const fresh = () => ({basis: 'ufc2016', facilityKind: 'other', sheet: {printFactor: 1, scales: [], calibration: null}, measurements: [], labels: {}, items: {}, rules: {}, confirms: {}});
let state = fresh();
let pdf = null, page = null, vp1 = null, renderScale = 1, mode = 'off', activeRule = null, tempPt = null, calTemp = null, hitKey = null, token = 0, pdfjs = null;
const cls = {COMPLETE: 's-ok', PASS: 's-ok', FAIL: 's-trig', INCOMPLETE: 's-unres', UNRESOLVED: 's-unres', NA: 's-exempt'};
const lab = {COMPLETE: 'Complete', PASS: 'Pass', FAIL: 'Fail', INCOMPLETE: 'Open', UNRESOLVED: 'Needs facts', NA: 'Not applicable'};
const sub = (o, k) => (o[k] = o[k] || {});
const triVal = v => v === true ? 'yes' : v === false ? 'no' : ''; const fromTri = v => v === 'yes' ? true : v === 'no' ? false : null;
function triSelect(get, set) { const s = el('select', {}, ...[['', 'Unknown'], ['yes', 'Yes'], ['no', 'No']].map(([v, t]) => el('option', {value: v}, t))); s.value = triVal(get()); s.addEventListener('input', () => { set(fromTri(s.value)); render(); }); return s; }
const lbl = (text, child) => el('label', {}, text, child);
const badge = () => el('span', {class: 'badge'}, '');
function fact(f) {
  let inp;
  if (f.t === 'tri') inp = triSelect(() => state[f.k], v => state[f.k] = v);
  else if (f.t === 'sel') { inp = el('select', {}, ...f.opts.map(([v, t]) => el('option', {value: v}, t))); inp.value = state[f.k] || f.opts[0][0]; inp.addEventListener('input', () => { state[f.k] = inp.value; render(); }); }
  else { inp = el('input', {type: f.t === 'num' ? 'number' : 'text', ...(f.t === 'num' ? {min: '0', step: 'any'} : {})}); inp.value = state[f.k] ?? ''; inp.addEventListener('input', () => { state[f.k] = f.t === 'num' ? (inp.value === '' ? null : +inp.value) : inp.value; render(); }); }
  return lbl(f.label, inp);
}
function naRow(bag, k) {
  const u = sub(bag, k); const na = el('input', {type: 'checkbox'}); na.checked = u.na === true; na.addEventListener('input', () => { u.na = na.checked; render(); });
  const why = el('input', {type: 'text', placeholder: 'Why this does not apply'}); why.value = u.naReason || ''; why.addEventListener('input', () => { u.naReason = why.value; render(); });
  return el('div', {class: 'ch-row'}, el('label', {class: 'inline'}, na, ' Not applicable '), why);
}
function ruleCard(r) {
  const c = el('div', {class: 'card', 'data-k': 'r-' + r.k}, el('h4', {}, r.t + ' ', badge()), el('div', {class: 'rel'}, `UFC 3-600-01 ${r.ref}`), el('div', {class: 'note'}, r.how));
  const list = el('div', {class: 'meas-list'}); c.append(list);
  if (r.kind === 'count') {
    const n = el('input', {type: 'number', min: '0', step: '1', placeholder: 'Hydrants on a lateral'}); const add = el('button', {type: 'button'}, 'Add count');
    add.onclick = () => { if (n.value !== '') { state.measurements.push({id: 'm' + Date.now() + Math.random().toString(36).slice(2, 5), rule: r.k, label: '', count: +n.value}); n.value = ''; buildRules(); render(); } };
    c.append(el('div', {class: 'ch-row'}, n, add));
  } else {
    const b = el('button', {type: 'button'}, 'Measure on the sheet'); b.onclick = () => startMeasure(r.k); c.append(el('div', {class: 'ch-row'}, b));
  }
  c.append(naRow(state.rules, r.k), el('div', {class: 'flags'})); return c;
}
function measRow(m, r) {
  const row = el('div', {class: 'meas', 'data-mid': m.id}); const t = el('input', {type: 'text', placeholder: 'What you measured'}); t.value = m.label || ''; t.addEventListener('input', () => { m.label = t.value; render(); });
  const rm = el('button', {type: 'button', class: 'danger'}, 'Remove'); rm.onclick = () => { state.measurements = state.measurements.filter(x => x.id !== m.id); buildRules(); render(); };
  row.append(t, el('span', {class: 'val'}, ''), rm); return row;
}
function confirmCard(r) {
  const c = el('div', {class: 'card', 'data-k': 'c-' + r.k}, el('h4', {}, r.t + ' ', badge()), el('div', {class: 'rel'}, `UFC 3-600-01 ${r.ref}`));
  c.append(lbl('Met on the sheet or in the design?', triSelect(() => (state.confirms || {})[r.k], v => { state.confirms = state.confirms || {}; state.confirms[r.k] = v; })), el('div', {class: 'flags'})); return c;
}
function itemCard(it) {
  const u = sub(state.items, it.k); const c = el('div', {class: 'card', 'data-k': 'i-' + it.k}, el('h4', {}, it.t + ' ', badge()));
  const hits = el('div', {class: 'rel hits'}); c.append(hits);
  const show = el('button', {type: 'button'}, 'Show labels on the sheet'); show.onclick = () => { hitKey = it.k; drawOverlay(true); }; c.append(el('div', {class: 'ch-row'}, show));
  c.append(lbl('Shown on the sheet?', triSelect(() => u.shown, v => u.shown = v)), naRow(state.items, it.k));
  const n = el('input', {type: 'text'}); n.value = u.note || ''; n.addEventListener('input', () => { u.note = n.value; render(); }); c.append(lbl('Note', n), el('div', {class: 'flags'})); return c;
}
function buildFacts() { const h = $('facts'); h.textContent = ''; FIELDS.forEach(f => h.append(fact(f))); }
function buildRules() { const h = $('rules'); h.textContent = ''; MEASURE_RULES.forEach(r => { const c = ruleCard(r); const list = c.querySelector('.meas-list'); state.measurements.filter(m => m.rule === r.k).forEach(m => list.append(measRow(m, r))); h.append(c); }); }
function buildConfirms() { const h = $('confirms'); h.textContent = ''; CONFIRM_RULES.forEach(r => h.append(confirmCard(r))); }
function buildItems() { const h = $('items'); h.textContent = ''; ITEMS.forEach(i => h.append(itemCard(i))); }
function buildAll() { buildFacts(); buildRules(); buildConfirms(); buildItems(); buildSheetInfo(); }
function buildSheetInfo() {
  const h = $('sheet-info'); h.textContent = ''; const s = state.sheet;
  const pf = el('input', {type: 'number', min: '1', max: '400', step: 'any'}); pf.value = Math.round((s.printFactor ?? 1) * 100); pf.addEventListener('input', () => { s.printFactor = pf.value === '' ? '' : +pf.value / 100; render(); });
  const man = el('input', {type: 'number', min: '0', step: 'any', placeholder: 'ft per inch'}); man.value = s.manualFeetPerInch ?? ''; man.addEventListener('input', () => { s.manualFeetPerInch = man.value === '' ? null : +man.value; render(); });
  h.append(el('div', {class: 'grid'}, lbl('Print size (percent of the original sheet). 100 = full size, 50 = half size', pf), lbl('Enter the scale by hand only if none was found: 1 in. = ___ ft', man)));
  h.append(el('div', {id: 'scale-chips', class: 'chips'}), el('div', {id: 'sheet-line', class: 'note'}));
}
function sheetLine(r) {
  const s = r.sheet, chips = $('scale-chips'); if (!chips) return; chips.textContent = '';
  const sc = state.sheet.scales || [];
  if (sc.length > 1) sc.forEach((x, n) => { const rb = el('input', {type: 'radio', name: 'scale'}); rb.checked = state.sheet.scaleIndex === n; rb.addEventListener('input', () => { state.sheet.scaleIndex = n; render(); }); chips.append(el('label', {class: 'inline'}, rb, ' ' + x.text + ` (1 in. = ${Math.round(x.feetPerInch * 100) / 100} ft)`)); });
  const parts = [state.sheet.fileName ? `${state.sheet.fileName}, page ${state.sheet.page || 1}` : 'No PDF open'];
  if (s.size) parts.push(`${s.size.widthIn} x ${s.size.heightIn} in.${s.size.name ? ' (' + s.size.name + ')' : ''}`);
  parts.push(s.feetPerInch ? `scale: ${s.scaleText}, 1 in. = ${Math.round(s.feetPerInch * 100) / 100} ft` : 'scale: not resolved');
  parts.push({CONFIRMED: 'cross-check passed', MISMATCH: 'cross-check FAILED', NOT_CHECKED: 'not cross-checked'}[s.calibration]);
  $('sheet-line').textContent = parts.join(' | ');
}
// ---- PDF
async function lib() { if (!pdfjs) { pdfjs = await import('../hazardous-materials/vendor/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = new URL('../hazardous-materials/vendor/pdf.worker.min.mjs', import.meta.url).href; } return pdfjs; }
async function openPdf(file) {
  const note = $('pdf-note'); note.textContent = 'Reading the PDF...';
  try {
    const L = await lib(); const buf = new Uint8Array(await file.arrayBuffer());
    pdf = await L.getDocument({data: buf, isEvalSupported: false, useSystemFonts: true}).promise;
    if (state.sheet.fileName && state.sheet.fileName !== file.name) { state.measurements = []; state.sheet.calibration = null; state.sheet.scaleIndex = null; state.sheet.manualFeetPerInch = null; buildRules(); note.textContent = 'This is a different file than the saved review, so the saved measurements and cross-check were cleared.'; }
    state.sheet.fileName = file.name;
    const sel = $('page-sel'); sel.textContent = ''; for (let n = 1; n <= pdf.numPages; n++) sel.append(el('option', {value: String(n)}, String(n))); sel.disabled = pdf.numPages < 2; sel.value = '1';
    await loadPage(1);
  } catch (e) { pdf = null; note.textContent = 'Could not read that PDF. It may be encrypted or damaged.'; }
}
async function loadPage(n) {
  const my = ++token; page = await pdf.getPage(n); vp1 = page.getViewport({scale: 1}); state.sheet.page = n;
  const tc = await page.getTextContent();
  const items = tc.items.filter(t => typeof t.str === 'string').map(t => ({str: t.str, x: t.transform[4], y: t.transform[5], w: t.width, h: t.height || Math.abs(t.transform[3]) || 8}));
  const lines = linesFromItems(items), sc = parseScales(lines);
  const keep = state.sheet; state.sheet = {...keep, widthPt: vp1.width, heightPt: vp1.height, scales: sc.scales, nts: sc.nts, scaleIndex: sc.scales.length === 1 ? 0 : (keep.scaleIndex ?? null)};
  state.labels = findLabels(lines);
  if (!lines.length) $('pdf-note').textContent = 'No text was found in this PDF (a scanned or flattened print). Enter the scale by hand and review items yourself.';
  else if (!$('pdf-note').textContent.startsWith('This is a different')) $('pdf-note').textContent = `${lines.length} lines of text read. ${sc.scales.length ? 'Scale found: ' + sc.scales.map(s => s.text).join('; ') : 'No scale found.'}`;
  buildSheetInfo(); await renderPage(my); render();
}
async function renderPage(my = token) {
  if (!page) return; const v = $('viewer'); const fit = Math.max(300, (v.clientWidth || 900) - 24) / vp1.width; renderScale = fit * (+$('zoom').value / 100);
  const vp = page.getViewport({scale: renderScale}), cv = $('pdf-canvas'), ov = $('overlay');
  cv.width = ov.width = Math.floor(vp.width); cv.height = ov.height = Math.floor(vp.height);
  $('viewer-empty').hidden = true;
  await page.render({canvasContext: cv.getContext('2d'), viewport: vp}).promise; if (my !== token) return; drawOverlay();
}
// ---- overlay and clicks
const P = (x, y) => [x * renderScale, y * renderScale];
function drawOverlay(scroll = false) {
  const ov = $('overlay'), g = ov.getContext('2d'); g.clearRect(0, 0, ov.width, ov.height); if (!vp1) return;
  const r = evaluateSafe(); const res = new Map(); if (r) r.rules.forEach(x => x.measurements.forEach(m => res.set(m.id, m)));
  g.lineWidth = 2; g.font = '13px sans-serif';
  if (hitKey && state.labels[hitKey]) { g.fillStyle = 'rgba(255,200,0,.45)'; state.labels[hitKey].forEach((h, n) => { const [ax, ay] = vp1.convertToViewportPoint(h.x, h.y), [bx, by] = vp1.convertToViewportPoint(h.x + h.w, h.y + h.h); const [x, y] = P(Math.min(ax, bx), Math.min(ay, by)); const [w, hh] = P(Math.abs(bx - ax), Math.abs(by - ay)); g.fillRect(x - 3, y - 3, w + 6, hh + 6); if (scroll && n === 0) $('viewer').scrollTo({left: Math.max(0, x - 80), top: Math.max(0, y - 80), behavior: 'smooth'}); }); }
  for (const m of state.measurements) { if (!m.a || !m.b) continue; const rr = res.get(m.id); g.strokeStyle = g.fillStyle = rr && rr.ok === false ? '#b00020' : rr && rr.ok ? '#17612a' : '#17365d'; const [x1, y1] = P(...m.a), [x2, y2] = P(...m.b); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.fillRect(x1 - 3, y1 - 3, 6, 6); g.fillRect(x2 - 3, y2 - 3, 6, 6); if (rr && rr.value != null) g.fillText(rr.value + ' ft', (x1 + x2) / 2 + 4, (y1 + y2) / 2 - 4); }
  const c = state.sheet.calibration; if (c && c.a && c.b) { g.strokeStyle = g.fillStyle = '#7a2fa0'; const [x1, y1] = P(...c.a), [x2, y2] = P(...c.b); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.fillText(c.knownFeet + ' ft (cross-check)', (x1 + x2) / 2 + 4, (y1 + y2) / 2 - 4); }
  if (calTemp) { g.strokeStyle = '#7a2fa0'; const [x1, y1] = P(...calTemp.a), [x2, y2] = P(...calTemp.b); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  if (tempPt) { g.fillStyle = '#e07000'; const [x, y] = P(...tempPt); g.fillRect(x - 4, y - 4, 8, 8); }
}
$('overlay').addEventListener('click', e => {
  if (mode === 'off' || !vp1) return; const ov = $('overlay'), rc = ov.getBoundingClientRect();
  const pt = [(e.clientX - rc.left) * (ov.width / rc.width) / renderScale, (e.clientY - rc.top) * (ov.height / rc.height) / renderScale];
  if (!tempPt) { tempPt = pt; drawOverlay(); return; }
  const a = tempPt, b = pt, d = Math.hypot(b[0] - a[0], b[1] - a[1]); tempPt = null;
  if (mode === 'measure') { state.measurements.push({id: 'm' + Date.now() + Math.random().toString(36).slice(2, 5), rule: activeRule, label: '', pts: d, a, b}); buildRules(); render(); }
  else if (mode === 'cal') { calTemp = {pts: d, a, b}; $('cal-form').hidden = false; $('cal-ft').focus(); drawOverlay(); }
});
function setMode(m) { mode = m; tempPt = null; if (m !== 'cal') { calTemp = null; $('cal-form').hidden = true; } for (const [id, v] of [['mode-measure', 'measure'], ['mode-cal', 'cal'], ['mode-off', 'off']]) $(id).classList.toggle('on', m === v);
  $('mode-note').textContent = m === 'measure' ? `Measuring: ${MEASURE_RULES.find(r => r.k === activeRule)?.t}. Click two points. Press Stop when done.` : m === 'cal' ? 'Click both ends of a known length (a graphic scale bar or a labeled dimension), then enter its length.' : 'Choose a rule below, then Measure, then click two points.'; drawOverlay(); }
function startMeasure(k) { if (!vp1) { $('mode-note').textContent = 'Open a PDF first.'; return; } activeRule = k; setMode('measure'); $('stage').scrollIntoView({block: 'nearest'}); }
$('mode-measure').onclick = () => { if (!activeRule) $('mode-note').textContent = 'Press "Measure on the sheet" on a rule below first.'; else setMode('measure'); };
$('mode-cal').onclick = () => { if (!vp1) { $('mode-note').textContent = 'Open a PDF first.'; return; } setMode('cal'); };
$('mode-off').onclick = () => setMode('off');
$('cal-set').onclick = () => { const ft = +$('cal-ft').value; if (calTemp && ft > 0) { state.sheet.calibration = {pts: calTemp.pts, knownFeet: ft, a: calTemp.a, b: calTemp.b}; $('cal-ft').value = ''; setMode('off'); render(); } };
$('cal-clear').onclick = () => { state.sheet.calibration = null; calTemp = null; setMode('off'); render(); };
$('zoom').addEventListener('input', () => renderPage());
$('page-sel').addEventListener('input', e => pdf && loadPage(+e.target.value));
$('pdf-file').addEventListener('change', e => e.target.files[0] && openPdf(e.target.files[0]));
// ---- evaluate and render
const evaluateSafe = () => { try { const r = evaluate(JSON.parse(JSON.stringify(state))); return r.errors.length ? null : r; } catch { return null; } };
function render() {
  const r = evaluate(JSON.parse(JSON.stringify(state))), out = $('results'); out.textContent = '';
  if (r.errors.length) { r.errors.forEach(e => out.append(el('p', {class: 'err'}, e))); return; }
  sheetLine(r);
  const s = r.summary, kind = s.fail ? 'FAIL' : r.readiness.ready ? 'READY' : 'OPEN';
  out.append(el('div', {class: 'answer ' + kind}, kind === 'FAIL' ? `${s.fail} rule${s.fail === 1 ? '' : 's'} not met` : kind === 'READY' ? 'Review complete: no open items' : `${r.readiness.blockers.length} open item${r.readiness.blockers.length === 1 ? '' : 's'}`));
  out.append(el('div', {class: 'warn'}, `${r.basisLabel}. Rules: ${s.pass} pass, ${s.fail} fail, ${s.open} open, ${s.na} not applicable. Site plan items: ${s.itemsComplete} confirmed, ${s.itemsOpen} open, ${s.itemsNa} not applicable. ${r.caveat}`));
  r.crossChecks.forEach(x => out.append(el('div', {class: x.level === 'error' ? 'warn err' : 'warn'}, (x.level === 'error' ? 'Fix: ' : x.level === 'warn' ? 'Check: ' : 'Note: ') + x.text)));
  if (r.readiness.blockers.length) { const d = el('details', {}, el('summary', {}, `Open items (${r.readiness.blockers.length})`)); const u = el('ul'); r.readiness.blockers.forEach(b => u.append(el('li', {}, b))); d.append(u); out.append(d); }
  const nd = el('details', {}, el('summary', {}, 'Not evaluated')); const u2 = el('ul'); r.notEvaluated.forEach(n => u2.append(el('li', {}, n))); nd.append(u2); out.append(nd);
  const rows = new Map([...r.rules.map(x => ['r-' + x.key, x]), ...r.confirms.map(x => ['c-' + x.key, x]), ...r.items.map(x => ['i-' + x.key, x])]);
  document.querySelectorAll('.card[data-k]').forEach(c => { const x = rows.get(c.dataset.k); if (!x) return; const b = c.querySelector('.badge'); b.className = 'badge ' + (cls[x.status] || ''); b.textContent = lab[x.status] || x.status;
    const f = c.querySelector('.flags'); if (f) f.textContent = x.flags.join(' ');
    if (x.hits !== undefined) { const h = c.querySelector('.hits'); h.textContent = x.hits ? `Found on the sheet ${x.hits} time${x.hits === 1 ? '' : 's'}: ${x.hitText.join('; ')}` : 'No matching label found on the sheet.'; }
    if (x.measurements) x.measurements.forEach(m => { const v = c.querySelector(`[data-mid="${m.id}"] .val`); if (v) { v.className = 'val ' + (m.ok === false ? 'bad' : m.ok ? 'ok' : ''); v.textContent = m.value == null ? 'no value' : `${m.value}${x.unit === 'ft' ? ' ft' : ''} (${x.op === 'max' ? 'max' : 'min'} ${x.limit ?? '?'}${x.unit === 'ft' ? ' ft' : ''})${m.near ? ' close to the limit' : ''}`; } }); });
  drawOverlay();
}
// ---- toolbar
$('load-example').onclick = () => { state = JSON.parse(JSON.stringify(EXAMPLE_INPUT)); buildAll(); render(); };
$('clear').onclick = () => { state = fresh(); activeRule = null; setMode('off'); buildAll(); render(); };
$('print').onclick = () => window.print();
const dl = (name, type, body) => { const a = el('a', {href: URL.createObjectURL(new Blob([body], {type})), download: name}); a.click(); };
$('export-json').onclick = () => dl('dod-site-compliance.json', 'application/json', JSON.stringify(state, null, 2));
$('export-csv').onclick = () => { const r = evaluate(JSON.parse(JSON.stringify(state))); if (!r.errors.length) dl('dod-site-compliance.csv', 'text/csv', toCsv(r)); };
$('import-saved').onchange = async e => { try { state = {...fresh(), ...JSON.parse(await e.target.files[0].text())}; state.sheet = {...fresh().sheet, ...state.sheet}; buildAll(); render(); } catch { $('results').textContent = 'Could not read that file.'; } };
document.querySelectorAll('a.popup').forEach(a => a.addEventListener('click', e => { const w = window.open(a.href, 'ufc-lookup', 'popup=yes,width=1000,height=800,noopener,noreferrer'); if (w) e.preventDefault(); }));
buildAll(); render();
