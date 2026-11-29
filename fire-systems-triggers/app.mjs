import {evaluate, questions, FIELDS, GROUPS, RULES, EXAMPLE_INPUT, NOT_EVALUATED} from './core.mjs';
const $ = id => document.getElementById(id);
let state = {fireAreas: [{name: 'Fire area 1'}], building: {}};
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v); } for (const kid of kids.flat()) if (kid != null) e.append(kid.nodeType ? kid : document.createTextNode(kid)); return e; };

function fieldInput(key, obj, onchange) {
  const f = FIELDS[key], v = obj[key];
  let input;
  if (f.type === 'bool') { input = el('select', {}, el('option', {value: ''}, 'Unknown'), el('option', {value: 'y'}, 'Yes'), el('option', {value: 'n'}, 'No')); input.value = v === true ? 'y' : v === false ? 'n' : ''; input.addEventListener('change', () => { obj[key] = input.value === 'y' ? true : input.value === 'n' ? false : null; onchange(); }); }
  else if (f.type === 'select') { input = el('select', {}, el('option', {value: ''}, 'Unknown'), (f.options || GROUPS).map(o => el('option', {value: o}, o))); input.value = v ?? ''; input.addEventListener('change', () => { obj[key] = input.value || null; onchange(); }); }
  else { input = el('input', {type: 'number', min: '0', step: 'any', inputmode: 'decimal'}); input.value = v ?? ''; input.addEventListener('change', () => { obj[key] = input.value === '' ? null : Number(input.value); onchange(); }); }
  return el('label', {}, f.label, input, f.help ? el('span', {class: 'note'}, f.help) : null);
}

function renderInputs() {
  const q = questions(state.fireAreas);
  const areas = $('areas'); areas.replaceChildren();
  state.fireAreas.forEach((fa, i) => {
    const grp = el('select', {}, el('option', {value: ''}, 'Select group'), GROUPS.map(g => el('option', {value: g}, g))); grp.value = fa.group || '';
    grp.addEventListener('change', () => { fa.group = grp.value || null; renderAll(); });
    const nm = el('input', {type: 'text', value: fa.name || ''}); nm.addEventListener('change', () => { fa.name = nm.value; renderResults(); });
    const rm = el('button', {class: 'danger', onclick: () => { state.fireAreas.splice(i, 1); renderAll(); }}, 'Remove');
    const keys = (q.fireArea.find(x => x.index === i) || {keys: []}).keys;
    areas.append(el('div', {class: 'area'}, el('div', {class: 'area-head'}, el('label', {}, 'Name', nm), el('label', {}, 'Occupancy group', grp), rm), el('div', {class: 'grid'}, keys.map(k => fieldInput(k, fa, renderResults)))));
  });
  const b = $('building'); b.replaceChildren();
  q.building.forEach(k => b.append(fieldInput(k, state.building, renderResults)));
}

function renderResults() {
  const out = evaluate(state);
  const res = $('results'); res.replaceChildren();
  if (!out.ok) { res.append(el('p', {class: 'err'}, out.error)); return; }
  out.areas.forEach(a => {
    const cards = a.rules.map(r => el('div', {class: 'card'}, el('div', {class: 'badge s-' + r.status.toLowerCase()}, r.status), el('strong', {}, r.cite), el('p', {}, r.summary), r.exceptions?.length ? el('ul', {}, r.exceptions.map(e => el('li', {}, e))) : null, r.unknown?.length ? el('p', {class: 'note'}, 'Unknown: ' + r.unknown.join(', ')) : null));
    res.append(el('section', {class: 'panel'}, el('h2', {}, a.name || 'Fire area'), cards));
  });
  if (out.notEvaluated) res.append(el('p', {class: 'note'}, NOT_EVALUATED));
}

function renderAll() { renderInputs(); renderResults(); }

function loadExample() { state = structuredClone(EXAMPLE_INPUT); renderAll(); }
function addArea() { state.fireAreas.push({name: 'Fire area ' + (state.fireAreas.length + 1)}); renderAll(); }
function exportJson() { const blob = new Blob([JSON.stringify(state, null, 2)], {type: 'application/json'}); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'fire-systems-triggers.json'; a.click(); }
function importJson(e) { const file = e.target.files[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { try { const i = JSON.parse(reader.result); state = {fireAreas: i.fireAreas, building: i.building || {}}; renderAll(); } catch (err) { $('results').replaceChildren(el('p', {class: 'err'}, 'Cannot read file: ' + err.message)); } });
reader.readAsText(file); }

$('add').addEventListener('click', addArea);
$('example').addEventListener('click', loadExample);
$('export').addEventListener('click', exportJson);
$('import').addEventListener('change', importJson);
renderAll();
