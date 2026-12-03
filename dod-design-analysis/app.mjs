import {evaluate, toCsv, FIELDS, ITEMS, LIFE_SAFETY, PACKAGE, EQUIV_REQUIRES, EQUIV_LABELS, EXAMPLE_INPUT, BASES} from './core.mjs';
const $ = id => document.getElementById(id);
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'class' ? e.className = v : e.setAttribute(x, v); for (const c of k) e.append(c); return e; };
let state = {basis: 'ufc2016', phase: 'initial', items: {}, ls: {}, pkg: {}, equivalencies: [], linked: {}};
const cls = {COMPLETE: 's-ok', INCOMPLETE: 's-trig', NA: 's-exempt', UNRESOLVED: 's-unres', INPROGRESS: 's-unres', LATER: 's-exempt'};
const lab = {COMPLETE: 'Complete', INCOMPLETE: 'Incomplete', NA: 'Not applicable', UNRESOLVED: 'Needs facts', INPROGRESS: 'In progress', LATER: 'Later'};
const sub = (o, k) => (o[k] = o[k] || {});
const triVal = v => v === true ? 'yes' : v === false ? 'no' : '';
const fromTri = v => v === 'yes' ? true : v === 'no' ? false : null;
function triSelect(get, set, id) {
  const s = el('select', id ? {id} : {}, ...[['', 'Unknown'], ['yes', 'Yes'], ['no', 'No']].map(([v, t]) => el('option', {value: v}, t)));
  s.value = triVal(get()); s.addEventListener('input', () => { set(fromTri(s.value)); render(); }); return s;
}
function headerField(f) {
  const wrap = el('label', {}, f.label); let inp;
  if (f.t === 'tri') inp = triSelect(() => state[f.k], v => state[f.k] = v, 'f-' + f.k);
  else if (f.t === 'sel') { inp = el('select', {id: 'f-' + f.k}, ...f.opts.map(([v, t]) => el('option', {value: v}, t))); inp.value = state[f.k] || f.opts[0][0]; inp.addEventListener('input', () => { state[f.k] = inp.value; if (f.k === 'basis') { buildForm(); } render(); }); }
  else { inp = el('input', {id: 'f-' + f.k, type: 'text'}); inp.value = state[f.k] || ''; inp.addEventListener('input', () => { state[f.k] = inp.value; render(); }); }
  wrap.append(inp); return wrap;
}
function ta(get, set, rows = 2) { const t = el('textarea', {rows: String(rows)}); t.value = get() || ''; t.addEventListener('input', () => { set(t.value); render(); }); return t; }
function lbl(text, child) { return el('label', {}, text, child); }
const badge = () => el('span', {class: 'badge'}, '');
function itemCard(it, n) {
  const basis = state.basis, ref = basis === 'ufc2016' ? `item ${it.a}` : `bullet ${it.u}`;
  const u = sub(state.items, it.k);
  const c = el('div', {class: 'card', 'data-k': it.k}, el('h4', {}, `${basis === 'ufc2016' ? it.a + '.' : it.u + '.'} ${it.t} `, badge()), el('div', {class: 'note'}, it.text));
  const links = it.links.map(([t, h]) => el('a', {href: h}, t)); if (links.length) { const p = el('div', {class: 'rel'}, 'Tools: '); links.forEach((a, x) => { if (x) p.append(' · '); p.append(a); }); c.append(p); }
  const na = el('input', {type: 'checkbox'}); na.checked = u.na === true; na.addEventListener('input', () => { u.na = na.checked; render(); });
  const reason = el('input', {type: 'text', placeholder: 'Why this line does not apply'}); reason.value = u.naReason || ''; reason.addEventListener('input', () => { u.naReason = reason.value; render(); });
  c.append(el('div', {class: 'ch-row'}, el('label', {class: 'inline'}, na, ' Not applicable '), reason));
  c.append(el('div', {class: 'two'}, lbl('Required', ta(() => u.req, v => u.req = v)), lbl('Provided', ta(() => u.prov, v => u.prov = v))));
  const eq = el('input', {type: 'checkbox'}); eq.checked = u.equiv === true; eq.addEventListener('input', () => { u.equiv = eq.checked; render(); });
  c.append(el('div', {class: 'ch-row'}, el('label', {class: 'inline'}, eq, ' Provided through an approved equivalency ')));
  const sg = el('div', {class: 'sugg', hidden: ''}); c.append(sg);
  c.append(lbl('Note or source (sheet, calculation, tool run)', el('input', {type: 'text', value: u.note || ''})));
  c.querySelector('label:last-child input').addEventListener('input', e => { u.note = e.target.value; render(); });
  c.append(el('div', {class: 'flags'})); return c;
}
function simpleRow(title, text, k, bag, kind) {
  const u = sub(bag, k); const c = el('div', {class: 'card', 'data-k': k}, el('h4', {}, title + ' ', badge()), el('div', {class: 'note'}, text));
  if (kind === 'tri') c.append(lbl('Shown on the life safety plans?', triSelect(() => u.done, v => u.done = v)));
  else { const s = el('select', {}, ...[['', 'Not started'], ['progress', 'In progress'], ['done', 'Done']].map(([v, t]) => el('option', {value: v}, t))); s.value = u.state || ''; s.addEventListener('input', () => { u.state = s.value; render(); }); c.append(lbl('Status', s)); }
  const n = el('input', {type: 'text'}); n.value = u.note || ''; n.addEventListener('input', () => { u.note = n.value; render(); }); c.append(lbl('Note or source', n)); if (k[0] === 'p') c.append(el('div', {class: 'sugg', hidden: ''})); c.append(el('div', {class: 'flags'})); return c;
}
function equivBlock() {
  const host = el('div'); state.equivalencies = state.equivalencies || [];
  state.equivalencies.forEach((e, n) => {
    const c = el('div', {class: 'card'}); const t = el('input', {type: 'text', placeholder: 'What is being treated as equivalent'}); t.value = e.title || ''; t.addEventListener('input', () => { e.title = t.value; render(); });
    c.append(lbl(`Equivalency ${n + 1}`, t));
    const g = el('div', {class: 'checks'});
    for (const k of EQUIV_REQUIRES) { const b = el('input', {type: 'checkbox'}); b.checked = e[k] === true; b.addEventListener('input', () => { e[k] = b.checked; render(); }); g.append(el('label', {class: 'inline'}, b, ' ' + EQUIV_LABELS[k])); }
    c.append(g);
    c.append(lbl('Approved?', triSelect(() => e.approved, v => e.approved = v)));
    const by = el('input', {type: 'text', placeholder: 'Approver, date'}); by.value = e.approvedBy || ''; by.addEventListener('input', () => { e.approvedBy = by.value; render(); }); c.append(lbl('Approved by', by));
    const rm = el('button', {class: 'danger', type: 'button'}, 'Remove'); rm.onclick = () => { state.equivalencies.splice(n, 1); buildForm(); render(); }; c.append(rm);
    host.append(c);
  });
  const add = el('button', {type: 'button'}, 'Add an equivalency'); add.onclick = () => { state.equivalencies.push({}); buildForm(); render(); }; host.append(add); return host;
}
function section(title, ...kids) { const p = el('section', {class: 'panel'}, el('h2', {}, title)); kids.forEach(k => p.append(k)); return p; }
function buildForm() {
  const host = $('form'); host.textContent = ''; const basis = state.basis;
  [...new Set(FIELDS.map(f => f.s))].forEach((s, n) => { const g = el('div', {class: 'grid'}); FIELDS.filter(f => f.s === s).forEach(f => g.append(headerField(f))); host.append(section(`${n + 1}. ${s}`, g)); });
  const inA = ITEMS.filter(i => basis === 'ufc2016' ? i.a : i.u);
  host.append(section(`5. Fire protection design analysis: required vs. provided (${inA.length} lines)`, el('p', {class: 'note'}, BASES[basis].note), ...inA.map((it, n) => itemCard(it, n))));
  host.append(section('6. Life safety plans (7 lines)', ...LIFE_SAFETY.map(l => simpleRow(l.t, l.text, l.k, state.ls, 'tri'))));
  host.append(section('7. Equivalency register', el('p', {class: 'note'}, 'Each request needs written justification, hazard analysis, compensatory features, first and life cycle cost comparisons and the criteria used. Lack of funds is not justification.'), equivBlock()));
  host.append(section('8. Submittal package', ...PACKAGE.filter(p => !p.only || p.only === basis).map(p => simpleRow(p.t, (typeof p.text === 'object' ? p.text[basis] : p.text), p.k, state.pkg, 'state'))));
}
function linkedPanel() {
  const r = r_ => r;
  const note = $('linked-note'); const L = state.linked || {}; const out = [];
  out.push(L.fireAlarm ? 'DoD Fire Alarm input loaded.' : 'No DoD Fire Alarm input loaded.'); out.push(L.mns ? 'DoD Mass Notification input loaded.' : 'No DoD Mass Notification input loaded.'); out.push(L.site ? 'Site Compliance review loaded.' : 'No Site Compliance review loaded.');
  note.textContent = out.join(' ');
}
const flagsOf = r => r.flags.length ? r.flags.join(' ') : '';
function render() {
  const r = evaluate(JSON.parse(JSON.stringify(state))), out = $('results'); out.textContent = ''; linkedPanel();
  if (r.errors.length) { r.errors.forEach(e => out.append(el('p', {class: 'err'}, e))); return; }
  const req = {REQUIRED: 'Design analysis and life safety plans: REQUIRED (Major Project)', WAIVED: 'Major Project, DFPE waiver on file: confirm in writing', NOT_MAJOR: 'Not a Major Project by the five tests: confirm with the DFPE', UNRESOLVED: 'Major Project status: needs facts'}[r.required];
  out.append(el('div', {class: 'answer ' + (r.required === 'REQUIRED' ? 'REQUIRED' : r.required === 'UNRESOLVED' ? 'UNRESOLVED' : 'NOT_REQUIRED')}, req));
  out.append(el('div', {class: 'warn'}, r.requiredDetail));
  const rd = r.readiness;
  out.append(el('div', {class: 'warn'}, `${r.basisLabel}. Lines: ${r.summary.complete} complete, ${r.summary.incomplete} incomplete, ${r.summary.unresolved} need facts, ${r.summary.na} not applicable. ` + (rd.ready === null ? 'Readiness is not assessed until the project is confirmed as a Major Project.' : rd.ready ? `Checklist complete for the ${rd.phase} submission. This is not a compliance determination.` : `${rd.blockers.length} open item${rd.blockers.length === 1 ? '' : 's'} before the ${rd.phase} submission.`)));
  r.crossChecks.forEach(x => out.append(el('div', {class: x.level === 'error' ? 'warn err' : 'warn'}, (x.level === 'error' ? 'Fix: ' : x.level === 'warn' ? 'Check: ' : 'Note: ') + x.text)));
  if (rd.ready === false) { const d = el('details', {}, el('summary', {}, `Open items (${rd.blockers.length})`)); const u = el('ul'); rd.blockers.forEach(b => u.append(el('li', {}, b))); d.append(u); out.append(d); }
  const nd = el('details', {}, el('summary', {}, 'Not evaluated')); const u2 = el('ul'); r.notEvaluated.forEach(n => u2.append(el('li', {}, n))); nd.append(u2); out.append(nd);
  // update badges and flags in the form in place
  const rows = new Map([...r.items, ...r.lifeSafety, ...r.package].map(x => [x.key, x]));
  document.querySelectorAll('#form .card[data-k]').forEach(c => {
    const x = rows.get(c.dataset.k); if (!x) return; const b = c.querySelector('.badge'); b.className = 'badge ' + (cls[x.status] || ''); b.textContent = lab[x.status] || x.status;
    const f = c.querySelector('.flags'); if (f) f.textContent = flagsOf(x);
    const sg = c.querySelector('.sugg'); if (sg) { const s = x.suggestion; sg.hidden = !s; sg.textContent = ''; if (s) { sg.append(el('div', {class: 'note'}, 'From a linked tool:'), el('pre', {}, s)); if (c.dataset.k[0] === 'p' && c.dataset.k !== 'pass') { sg.firstChild.textContent = 'From a linked tool:'; } else { const btn = el('button', {type: 'button'}, 'Copy into Required'); btn.onclick = () => { const u = sub(state.items, c.dataset.k); u.req = (u.req ? u.req + '\n' : '') + s; buildForm(); render(); }; sg.append(btn); } } }
  });
}
async function loadLinked(key, file) {
  try { const j = JSON.parse(await file.text()); if (!j || typeof j !== 'object' || Array.isArray(j)) throw 0; state.linked = {...(state.linked || {}), [key]: j}; render(); buildForm(); render(); }
  catch { $('results').textContent = 'Could not read that file. Use the Export JSON file from that tool.'; }
}
$('load-example').onclick = () => { state = JSON.parse(JSON.stringify(EXAMPLE_INPUT)); buildForm(); render(); };
$('clear').onclick = () => { state = {basis: 'ufc2016', phase: 'initial', items: {}, ls: {}, pkg: {}, equivalencies: [], linked: {}}; buildForm(); render(); };
$('print').onclick = () => window.print();
const dl = (name, type, body) => { const a = el('a', {href: URL.createObjectURL(new Blob([body], {type})), download: name}); a.click(); };
$('export-json').onclick = () => dl('dod-design-analysis.json', 'application/json', JSON.stringify(state, null, 2));
$('export-csv').onclick = () => { const r = evaluate(JSON.parse(JSON.stringify(state))); if (!r.errors.length) dl('dod-design-analysis.csv', 'text/csv', toCsv(r)); };
$('import-saved').onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); state = {items: {}, ls: {}, pkg: {}, equivalencies: [], linked: {}, ...j}; buildForm(); render(); } catch { $('results').textContent = 'Could not read that file.'; } };
$('import-fa').onchange = e => e.target.files[0] && loadLinked('fireAlarm', e.target.files[0]);
$('import-mns').onchange = e => e.target.files[0] && loadLinked('mns', e.target.files[0]);
$('import-site').onchange = e => e.target.files[0] && loadLinked('site', e.target.files[0]);
document.querySelectorAll('a.popup').forEach(a => a.addEventListener('click', e => { const w = window.open(a.href, 'ufc-lookup', 'popup=yes,width=1000,height=800,noopener,noreferrer'); if (w) e.preventDefault(); }));
buildForm(); render();
