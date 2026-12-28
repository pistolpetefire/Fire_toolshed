import {evaluate, FIELDS, GROUPS, GROUP_LABEL, EXAMPLE_INPUT, EDITION, CODES} from './core.mjs';
const $ = id => document.getElementById(id);
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'class' ? e.className = v : e.setAttribute(x, v); for (const c of k) e.append(c); return e; };
let state = {};
const fl = () => state.code === 'fl8' || state.code === 'fl9';
// Field sections that hold only provisions not loaded for Florida.
const FL_HIDDEN = s => /^Historic buildings|^Level 3 structural/.test(s);
const showField = f => (!f.fl || fl()) && (!f.fl9 || state.code === 'fl9') && !(fl() && FL_HIDDEN(f.s));
const heading = s => fl() ? s.replace(/\s*\((?:Sections? )?\d{3,4}[^)]*\)/, '') : s;
const cls = {TRIGGERED: 's-trig', NOT_TRIGGERED: 's-ok', UNRESOLVED: 's-unres', EXEMPT: 's-exempt'};
const lab = {TRIGGERED: 'Applies', NOT_TRIGGERED: 'Does not apply', UNRESOLVED: 'Needs facts', EXEMPT: 'Exempt'};
function field(f) {
  const id = 'f-' + f.k; const wrap = el('label', {}, f.label);
  let inp;
  if (f.t === 'tri') { inp = el('select', {id}, ...[['', 'Unknown'], ['yes', 'Yes'], ['no', 'No']].map(([v, t]) => { const o = el('option', {value: v}, t); return o; })); inp.value = state[f.k] === true ? 'yes' : state[f.k] === false ? 'no' : ''; }
  else if (f.t === 'choice') { inp = el('select', {id}, el('option', {value: ''}, 'Unknown'), ...f.options.map(o => el('option', {value: o}, o))); inp.value = state[f.k] || ''; }
  else if (f.t === 'group') { inp = el('select', {id}, el('option', {value: ''}, 'Unknown'), el('option', {value: 'R-4'}, 'R-4 (condition not known)'), ...GROUPS.map(g => el('option', {value: g}, 'Group ' + (GROUP_LABEL[g] || g)))); inp.value = state[f.k] || ''; }
  else { inp = el('input', {id, type: 'number', min: '0', step: 'any'}); inp.value = state[f.k] ?? ''; }
  inp.addEventListener('input', () => { const v = inp.value; state[f.k] = f.t === 'tri' ? (v === 'yes' ? true : v === 'no' ? false : null) : f.t === 'num' ? (v === '' ? null : +v) : (v || null); render(); });
  wrap.append(inp); if (f.note) wrap.append(el('span', {class: 'note'}, f.note));
  return wrap;
}
function buildForm() {
  const host = $('form'); host.textContent = '';
  const shown = FIELDS.filter(showField);
  const secs = [...new Set(shown.map(f => f.s))];
  secs.forEach((s, n) => { const p = el('section', {class: 'panel'}, el('h2', {}, `${n + 1}. ${heading(s)}`)); const g = el('div', {class: 'grid'}); shown.filter(f => f.s === s).forEach(f => g.append(field(f))); p.append(g); host.append(p); });
}
const badge = s => el('span', {class: 'badge ' + cls[s]}, lab[s]);
function card(p) {
  const c = el('div', {class: 'card' + (p.screenOnly ? ' screen-only' : '')}, el('h4', {}, `${p.section} ${p.title} `, badge(p.status)));
  c.append(el('div', {}, p.detail));
  if (p.conditional) c.append(el('div', {class: 'note'}, 'Only if a change of occupancy is confirmed.'));
  for (const x of p.exceptions || []) c.append(el('div', {class: 'ex'}, `${x.state}: ${x.text}`));
  return c;
}
function render() {
  const r = evaluate({...state, edition: EDITION, code: state.code || 'iebc'}), out = $('results'); out.textContent = '';
  $('code-note').textContent = fl() ? 'Section numbers and requirements follow the ' + CODES[state.code] + '. Florida adds accessibility sections, so numbers differ from the model IEBC.' : '';
  if (r.errors.length) { r.errors.forEach(e => out.append(el('p', {class: 'err'}, e))); return; }
  out.append(el('div', {class: 'warn'}, `${r.classification.text} Change of occupancy: ${r.changeOfOccupancy.applies === true ? 'confirmed' : r.changeOfOccupancy.applies === false ? 'not met' : 'undecided'}.`));
  r.notes.forEach(n => out.append(el('p', {class: 'note'}, n)));
  out.append(el('h3', {}, 'Where to go (chapters)'));
  r.chapters.forEach(c => out.append(el('div', {class: 'ch-row' + (c.screenOnly ? ' screen-only' : '')}, badge(c.status), `Chapter ${c.chapter}: ${c.title} (${c.section})`)));
  out.append(el('h3', {}, 'Level 1 alteration provisions (Chapter 7, applies to every alteration level)'));
  r.level1Provisions.forEach(p => out.append(card(p)));
  out.append(el('h3', {}, 'Level 2 alteration provisions (Chapter 8, partly loaded)'));
  r.level2Provisions.forEach(p => out.append(card(p)));
  out.append(el('h3', {}, 'Additions (Chapter 11)'));
  r.additionProvisions.forEach(p => out.append(card(p)));
  out.append(el('h3', {}, 'Repairs (Chapter 4)'));
  r.repairProvisions.forEach(p => out.append(card(p)));
  if (r.historicFireProvisions.length) { out.append(el('h3', {}, 'Historic buildings, fire safety and other (Sections 1201 to 1206)')); r.historicFireProvisions.forEach(p => out.append(card(p))); }
  if (r.historicProvisions.length) { out.append(el('h3', {}, 'Historic buildings, change of occupancy (Section 1204)')); r.historicProvisions.forEach(p => out.append(card(p))); }
  out.append(el('h3', {}, 'Level 3 alteration provisions (Chapter 9, partly loaded)'));
  r.levelProvisions.forEach(p => out.append(card(p)));
  out.append(el('h3', {}, fl() ? 'Change of occupancy, Section 1012 and related' : 'Change of occupancy, Section 1011 and related'));
  r.provisions.forEach(p => out.append(card(p)));
  const d = el('details', {}, el('summary', {}, 'Not evaluated')); const u = el('ul'); r.notEvaluated.forEach(n => u.append(el('li', {}, n))); d.append(u); out.append(d);
}
$('code').append(...Object.entries(CODES).map(([k, v]) => el('option', {value: k}, v)));
$('code').onchange = () => { state.code = $('code').value; buildForm(); render(); };
const syncCode = () => { if (!CODES[state.code]) state.code = 'iebc'; $('code').value = state.code; };
$('load-example').onclick = () => { const code = state.code; state = {...EXAMPLE_INPUT, code}; syncCode(); buildForm(); render(); };
$('clear').onclick = () => { state = {code: state.code}; syncCode(); buildForm(); render(); };
$('print').onclick = () => window.print();
$('export-json').onclick = () => { const a = el('a', {href: URL.createObjectURL(new Blob([JSON.stringify({...state, edition: EDITION, code: state.code || 'iebc'}, null, 2)], {type: 'application/json'})), download: 'iebc-screen.json'}); a.click(); };
$('import-saved').onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); state = j; syncCode(); buildForm(); render(); } catch { $('results').textContent = 'Could not read that file.'; } };
syncCode(); buildForm(); render();
