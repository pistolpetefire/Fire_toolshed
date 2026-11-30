import {evaluate, FIELDS, EDITIONS, EXAMPLE_INPUT, fromAssignment} from './core.mjs';
const $ = id => document.getElementById(id);
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'class' ? e.className = v : e.setAttribute(x, v); for (const c of k) e.append(c); return e; };
let state = {}, handoff = null;
const cls = {APPLIES: 's-trig', DOES_NOT_APPLY: 's-ok', UNRESOLVED: 's-unres', EXEMPT: 's-exempt'};
const lab = {APPLIES: 'Applies', DOES_NOT_APPLY: 'Does not apply', UNRESOLVED: 'Needs facts', EXEMPT: 'Exempt'};
function field(f) {
  const id = 'f-' + f.k; const wrap = el('label', {}, f.label); let inp;
  if (f.t === 'tri') { inp = el('select', {id}, ...[['', 'Unknown'], ['yes', 'Yes'], ['no', 'No']].map(([v, t]) => el('option', {value: v}, t))); inp.value = state[f.k] === true ? 'yes' : state[f.k] === false ? 'no' : ''; }
  else if (f.t === 'edition') { inp = el('select', {id}, el('option', {value: ''}, 'Choose'), ...EDITIONS.map(g => el('option', {value: g}, g + ' IBC'))); inp.value = state[f.k] || ''; }
  else { inp = el('input', {id, type: 'number', min: '0', step: 'any'}); inp.value = state[f.k] ?? ''; }
  inp.addEventListener('input', () => { const v = inp.value; state[f.k] = f.t === 'tri' ? (v === 'yes' ? true : v === 'no' ? false : null) : f.t === 'num' ? (v === '' ? null : +v) : (v || null); render(); });
  wrap.append(inp); return wrap;
}
function buildForm() {
  const host = $('form'); host.textContent = '';
  [...new Set(FIELDS.map(f => f.s))].forEach((s, n) => { const p = el('section', {class: 'panel'}, el('h2', {}, `${n + 1}. ${s}`)); const g = el('div', {class: 'grid'}); FIELDS.filter(f => f.s === s).forEach(f => g.append(field(f))); p.append(g); host.append(p); });
}
const badge = s => el('span', {class: 'badge ' + cls[s]}, lab[s]);
function card(p) {
  const c = el('div', {class: 'card'}, el('h4', {}, `${p.section} ${p.title} `, badge(p.status)), el('div', {}, p.detail));
  if (p.note) c.append(el('div', {class: 'ex'}, p.note));
  if (p.finding) c.append(el('div', {class: 'warn'}, p.finding));
  for (const x of p.exceptions || []) c.append(el('div', {class: 'ex'}, `${x.state}: ${x.text}`));
  return c;
}
function applyHandoff(json) {
  const h = fromAssignment(json);
  if (h.error) { handoff = {error: h.error}; return false; }
  state = {...state, ...h.fields}; handoff = {filled: h.filled, left: FIELDS.filter(f => state[f.k] == null || state[f.k] === '').length};
  return true;
}
function render() {
  const r = evaluate({...state}), out = $('results'); out.textContent = '';
  if (r.errors.length) { r.errors.forEach(e => out.append(el('p', {class: 'err'}, e))); return; }
  out.append(el('div', {class: 'answer ' + (r.detachedBuildingRequired === true ? 'REQUIRED' : r.detachedBuildingRequired === false ? 'NOT_REQUIRED' : 'UNRESOLVED')}, r.detachedBuildingRequired === true ? 'Detached building required (Table 415.6.5)' : r.detachedBuildingRequired === false ? 'Table 415.6.5: no detached building required' : 'Table 415.6.5: answer the quantity questions to settle detached building'));
  out.append(el('div', {class: 'warn'}, `${r.summary.applies} apply, ${r.summary.unresolved} need facts, ${r.summary.exempt} exempt, ${r.summary.doesNotApply} do not apply. ${r.caveat}`));
  if (handoff) out.append(el('div', {class: handoff.error ? 'err' : 'warn'}, handoff.error || `Filled from the H-Class Assigner (${handoff.filled.length} answers, nothing retyped): ${handoff.filled.map(x => x.k + ' (' + x.why + ')').join('; ')}. ${handoff.left} questions still need an answer; blank stays unknown.`));
  r.provisions.forEach(p => out.append(card(p)));
  const d = el('details', {}, el('summary', {}, 'Not evaluated')); const u = el('ul'); r.notEvaluated.forEach(n => u.append(el('li', {}, n))); d.append(u); out.append(d);
}
$('load-example').onclick = () => { state = {...EXAMPLE_INPUT}; buildForm(); render(); };
$('clear').onclick = () => { state = {}; buildForm(); render(); };
$('print').onclick = () => window.print();
$('export-json').onclick = () => { const a = el('a', {href: URL.createObjectURL(new Blob([JSON.stringify({...state}, null, 2)], {type: 'application/json'})), download: 'h-occupancy-requirements.json'}); a.click(); };
$('import-saved').onchange = async e => { try { state = JSON.parse(await e.target.files[0].text()); buildForm(); render(); } catch { $('results').textContent = 'Could not read that file.'; } };
document.querySelectorAll('a.popup').forEach(a => a.addEventListener('click', e => { const w = window.open(a.href, 'ufc-lookup', 'popup=yes,width=1000,height=800,noopener,noreferrer'); if (w) e.preventDefault(); }));
$('import-assigner').onchange = async e => { try { if (applyHandoff(JSON.parse(await e.target.files[0].text()))) buildForm(); } catch { handoff = {error: 'Could not read that file.'}; } render(); };
try { const raw = localStorage.getItem('fireToolshed.hHandoff.v1'); if (raw) { localStorage.removeItem('fireToolshed.hHandoff.v1'); applyHandoff(JSON.parse(raw)); } } catch { /* storage unavailable: use the file import */ }
buildForm(); render();
