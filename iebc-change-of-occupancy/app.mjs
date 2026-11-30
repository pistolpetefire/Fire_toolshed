import {evaluate, FIELDS, GROUPS, GROUP_LABEL, EXAMPLE_INPUT, EDITION} from './core.mjs';
const $ = id => document.getElementById(id);
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'class' ? e.className = v : e.setAttribute(x, v); for (const c of k) e.append(c); return e; };
let state = {};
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
  const secs = [...new Set(FIELDS.map(f => f.s))];
  secs.forEach((s, n) => { const p = el('section', {class: 'panel'}, el('h2', {}, `${n + 1}. ${s}`)); const g = el('div', {class: 'grid'}); FIELDS.filter(f => f.s === s).forEach(f => g.append(field(f))); p.append(g); host.append(p); });
}
const badge = s => el('span', {class: 'badge ' + cls[s]}, lab[s]);
function card(p) {
  const c = el('div', {class: 'card'}, el('h4', {}, `${p.section} ${p.title} `, badge(p.status)));
  c.append(el('div', {}, p.detail));
  if (p.conditional) c.append(el('div', {class: 'note'}, 'Only if a change of occupancy is confirmed.'));
  for (const x of p.exceptions || []) c.append(el('div', {class: 'ex'}, `${x.state}: ${x.text}`));
  return c;
}
function render() {
  const r = evaluate({...state, edition: EDITION}), out = $('results'); out.textContent = '';
  if (r.errors.length) { r.errors.forEach(e => out.append(el('p', {class: 'err'}, e))); return; }
  out.append(el('div', {class: 'warn'}, `${r.classification.text} Change of occupancy: ${r.changeOfOccupancy.applies === true ? 'confirmed' : r.changeOfOccupancy.applies === false ? 'not met' : 'undecided'}.`));
  r.notes.forEach(n => out.append(el('p', {class: 'note'}, n)));
  out.append(el('h3', {}, 'Where to go (chapters)'));
  r.chapters.forEach(c => out.append(el('div', {class: 'ch-row'}, badge(c.status), `Chapter ${c.chapter}: ${c.title} (${c.section})`)));
  out.append(el('h3', {}, 'Level 1 alteration provisions (Chapter 7, applies to every alteration level)'));
  r.level1Provisions.forEach(p => out.append(card(p)));
  out.append(el('h3', {}, 'Level 2 alteration provisions (Chapter 8, partly loaded)'));
  r.level2Provisions.forEach(p => out.append(card(p)));
  out.append(el('h3', {}, 'Additions (Chapter 11)'));
  r.additionProvisions.forEach(p => out.append(card(p)));
  out.append(el('h3', {}, 'Repairs (Chapter 4)'));
  r.repairProvisions.forEach(p => out.append(card(p)));
  out.append(el('h3', {}, 'Historic buildings, fire safety and other (Sections 1201 to 1206)'));
  r.historicFireProvisions.forEach(p => out.append(card(p)));
  out.append(el('h3', {}, 'Historic buildings, change of occupancy (Section 1204)'));
  r.historicProvisions.forEach(p => out.append(card(p)));
  out.append(el('h3', {}, 'Level 3 alteration provisions (Chapter 9, partly loaded)'));
  r.levelProvisions.forEach(p => out.append(card(p)));
  out.append(el('h3', {}, 'Change of occupancy, Section 1011 and related'));
  r.provisions.forEach(p => out.append(card(p)));
  const d = el('details', {}, el('summary', {}, 'Not evaluated')); const u = el('ul'); r.notEvaluated.forEach(n => u.append(el('li', {}, n))); d.append(u); out.append(d);
}
$('load-example').onclick = () => { state = {...EXAMPLE_INPUT}; buildForm(); render(); };
$('clear').onclick = () => { state = {}; buildForm(); render(); };
$('print').onclick = () => window.print();
$('export-json').onclick = () => { const a = el('a', {href: URL.createObjectURL(new Blob([JSON.stringify({...state, edition: EDITION}, null, 2)], {type: 'application/json'})), download: 'iebc-screen.json'}); a.click(); };
$('import-saved').onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); state = j; buildForm(); render(); } catch { $('results').textContent = 'Could not read that file.'; } };
buildForm(); render();
