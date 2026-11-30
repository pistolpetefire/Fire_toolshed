import {evaluate, groupsFromRooms, FIELDS, GROUPS, EDITIONS, EXAMPLE_INPUT} from './core.mjs';
import {parseRoomSchedule} from '../incidental-uses/core.mjs';
const $ = id => document.getElementById(id);
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'class' ? e.className = v : e.setAttribute(x, v); for (const c of k) e.append(c); return e; };
let state = {};
const cls = {APPLIES: 's-trig', DOES_NOT_APPLY: 's-ok', UNRESOLVED: 's-unres', EXEMPT: 's-exempt', OPTION: 's-ok'};
const lab = {APPLIES: 'Applies', DOES_NOT_APPLY: 'Does not apply', UNRESOLVED: 'Needs facts', EXEMPT: 'Exempt', OPTION: 'Option'};
function field(f) {
  const id = 'f-' + f.k; const wrap = el('label', {}, f.label); let inp;
  if (f.t === 'tri') { inp = el('select', {id}, ...[['', 'Unknown'], ['yes', 'Yes'], ['no', 'No']].map(([v, t]) => el('option', {value: v}, t))); inp.value = state[f.k] === true ? 'yes' : state[f.k] === false ? 'no' : ''; }
  else if (f.t === 'edition') { inp = el('select', {id}, el('option', {value: ''}, 'Choose'), ...EDITIONS.map(g => el('option', {value: g}, g + ' IBC'))); inp.value = state[f.k] || ''; }
  else if (f.t === 'check') { inp = el('input', {id, type: 'checkbox'}); inp.checked = state[f.k] === true; const w = el('label', {class: 'chk'}, inp, ' ' + f.label); inp.addEventListener('input', () => { state[f.k] = inp.checked ? true : undefined; render(); }); return w; }
  else if (f.t === 'sel') { inp = el('select', {id}, el('option', {value: ''}, 'Choose'), ...f.options.map(([v, t]) => el('option', {value: v}, t))); inp.value = state[f.k] || ''; }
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
  if (p.finding) c.append(el('div', {class: 'warn'}, p.finding));
  for (const x of p.exceptions || []) c.append(el('div', {class: 'ex'}, `${x.state}: ${x.text}`));
  return c;
}
function render() {
  const r = evaluate({...state}), out = $('results'); out.textContent = '';
  if (r.errors.length) { r.errors.forEach(e => out.append(el('p', {class: 'err'}, e))); return; }
  if (r.message) out.append(el('div', {class: 'warn'}, r.message));
  else out.append(el('div', {class: 'warn'}, `${r.summary.applies} required, ${r.summary.options} options, ${r.summary.unresolved} need facts, ${r.summary.doesNotApply} do not apply. ${r.caveat}`));
  r.provisions.forEach(p => out.append(card(p)));
  const d = el('details', {}, el('summary', {}, 'Not evaluated')); const u = el('ul'); r.notEvaluated.forEach(n => u.append(el('li', {}, n))); d.append(u); out.append(d);
}
$('load-example').onclick = () => { state = {...EXAMPLE_INPUT}; buildForm(); render(); };
$('clear').onclick = () => { state = {}; buildForm(); render(); };
$('print').onclick = () => window.print();
$('export-json').onclick = () => { const a = el('a', {href: URL.createObjectURL(new Blob([JSON.stringify({...state}, null, 2)], {type: 'application/json'})), download: 'occupancy-separations.json'}); a.click(); };
$('import-saved').onchange = async e => { try { state = JSON.parse(await e.target.files[0].text()); buildForm(); render(); } catch { $('results').textContent = 'Could not read that file.'; } };
$('import-rooms').onchange = async e => {
  try {
    const rooms = parseRoomSchedule(await e.target.files[0].text()), lv = [...new Set(rooms.map(r => r.level).filter(Boolean))];
    if (!rooms.length || !rooms.some(r => r.occupancy)) { $('results').textContent = 'No occupancy column found. The room schedule needs a column such as Occupancy with values like B, A-3, S-1.'; return; }
    const g = groupsFromRooms(rooms), keys = Object.keys(g.area);
    for (const [k] of GROUPS) delete state['g_' + k]; for (const k of keys) state['g_' + k] = true;
    state.groupsComplete = g.unmatched.length ? undefined : true;
    const main = keys.sort((x, y) => g.area[y] - g.area[x])[0], tot = keys.reduce((s, k) => s + g.area[k], 0);
    if (main) state.mainGroup = main;
    if (lv.length <= 1 && tot > 0) { state.storyAreaSqft = tot; state.accessoryAreaSqft = tot - g.area[main]; } else { delete state.storyAreaSqft; delete state.accessoryAreaSqft; }
    buildForm(); render();
    $('results').prepend(el('div', {class: 'warn'}, `Read ${rooms.length} rooms: groups ${keys.join(', ') || 'none'}${g.unmatched.length ? `. ${g.unmatched.length} rooms have an occupancy that was not recognized (${g.unmatched.slice(0, 5).join(', ')}), so the list is not confirmed complete` : ''}${lv.length > 1 ? `. The schedule has ${lv.length} levels, so the accessory area test needs the story areas typed for the story you want to test` : ''}. Sprinkler status and edition still need your answer.`));
  } catch { $('results').textContent = 'Could not read that file.'; }
};
buildForm(); render();
