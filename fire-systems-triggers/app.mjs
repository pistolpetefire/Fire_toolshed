import {evaluate, questions, FIELDS, GROUPS, EDITIONS, SOURCES, EXAMPLE_INPUT, NOT_EVALUATED, FFPC_EDITION, FFPC_NOTE} from './core.mjs';
const $ = id => document.getElementById(id);
const blankState = () => ({edition: '2021', florida: false, fireAreas: [{name: 'Fire area 1'}], building: {}});
let state = blankState();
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
  const q = questions(state.fireAreas, state.edition, !!state.florida, state.building);
  $('edition').value = state.edition; $('florida').value = state.florida ? 'y' : 'n';
  $('edition-source').textContent = 'Source: ' + SOURCES[state.edition] + (state.florida ? '; ' + FFPC_EDITION[state.edition] + ' with the Florida amendments' : '');
  $('ffpc-note').textContent = state.florida ? FFPC_NOTE : '';
  const areas = $('areas'); areas.replaceChildren();
  state.fireAreas.forEach((fa, i) => {
    const grp = el('select', {}, el('option', {value: ''}, 'Select group'), GROUPS.map(g => el('option', {value: g}, g))); grp.value = fa.group || '';
    grp.addEventListener('change', () => { fa.group = grp.value || null; renderAll(); });
    const nm = el('input', {type: 'text', value: fa.name || ''}); nm.addEventListener('change', () => { fa.name = nm.value; renderResults(); });
    const rm = el('button', {class: 'danger', onclick: () => { state.fireAreas.splice(i, 1); renderAll(); }}, 'Remove');
    const keys = (q.fireArea.find(x => x.index === i) || {keys: []}).keys;
    areas.append(el('div', {class: 'area'}, el('div', {class: 'area-head'}, el('label', {}, 'Name', nm), el('label', {}, 'Occupancy group', grp), rm),
      el('div', {class: 'grid'}, keys.map(k => fieldInput(k, fa, FIELDS[k].drives ? renderAll : renderResults)))));
  });
  const b = $('building'); b.replaceChildren(); q.building.forEach(k => b.append(fieldInput(k, state.building, FIELDS[k].drives ? renderAll : renderResults)));
  if (!q.building.length) b.append(el('p', {class: 'note'}, 'Select occupancy groups to see building questions.'));
}

const LABEL = {TRIGGERED: ['Required', 's-trig'], NOT_TRIGGERED: ['Not triggered', 's-ok'], UNRESOLVED: ['Cannot decide yet', 's-unres'], EXEMPT: ['Exception applies', 's-exempt']};
const badge = s => el('span', {class: 'badge ' + LABEL[s][1]}, LABEL[s][0]);
function card(r) {
  const k = [];
  k.push(el('h4', {}, `${r.id} ${r.title} `, badge(r.status)), el('div', {class: 'note'}, `Applies to: ${r.applies}`));
  if (r.status === 'TRIGGERED' || r.status === 'EXEMPT') k.push(el('p', {}, r.scope));
  k.push(el('ul', {}, r.conditions.map(c => el('li', {}, `${c.value === true ? 'Yes' : c.value === false ? 'No' : 'Unknown'}: ${c.label}`))));
  const ex = r.exceptions.filter(e => r.status !== 'NOT_TRIGGERED');
  if (ex.length) k.push(el('div', {}, el('strong', {}, 'Exceptions: '), el('ul', {}, ex.map(e => el('li', {}, `${e.n} (${e.effect === 'exempt' ? 'removes requirement' : e.effect === 'relax' ? 'relaxes requirement' : 'needs your review'}; ${e.state === true ? 'conditions met' : e.state === false ? 'conditions not met' : e.effect === 'review' ? 'not evaluated' : 'unknown'}): ${e.text}`)))));
  if (r.missing.length) k.push(el('p', {class: 'note'}, 'Still needed: ' + r.missing.map(m => FIELDS[m].label).join('; ')));
  return el('div', {class: 'card'}, k);
}
function renderResults() {
  const out = evaluate(state), box = $('results'); box.replaceChildren();
  if (out.errors.length) box.append(el('p', {class: 'err'}, out.errors.join('; ')));
  const sum = el('div', {class: 'summary'});
  for (const [kind, title] of [['sprinkler', state.florida ? 'Automatic sprinklers (903.2 and FFPC)' : 'Automatic sprinklers (903.2)'], ['alarm', state.florida ? 'Fire alarm and detection (907.2 and FFPC)' : 'Fire alarm and detection (907.2)'], ['standpipe', 'Standpipes (FFPC)'], ['co', 'Carbon monoxide detection (NFPA 101 and F.S. 553.885)']]) {
    if (!out.summary[kind]) continue;
    const s = out.summary[kind], text = s.status === 'REQUIRED' ? 'Required' : s.status === 'UNRESOLVED' ? 'Cannot decide yet' : 'Not required by these sections';
    sum.append(el('div', {class: 'card'}, el('h3', {}, title), el('span', {class: 'badge ' + (s.status === 'REQUIRED' ? 's-trig' : s.status === 'UNRESOLVED' ? 's-unres' : 's-ok')}, text),
      s.triggered.length ? el('p', {}, 'Triggered: ' + s.triggered.join(', ')) : null, s.exempt.length ? el('p', {}, 'Exception applies: ' + s.exempt.join(', ')) : null, s.unresolved.length ? el('p', {}, 'Cannot decide yet: ' + s.unresolved.join(', ')) : null));
  }
  box.append(sum, el('p', {class: 'warn'}, out.caveat));
  for (const [kind, title] of [['sprinkler', 'Sprinkler rules'], ['alarm', 'Alarm and detection rules'], ['standpipe', 'Standpipe rules (FFPC)'], ['co', 'Carbon monoxide rules (NFPA 101 and F.S. 553.885)']]) {
    const rs = out.results.filter(r => r.kind === kind);
    if (!rs.length) continue;
    box.append(el('h3', {}, title));
    for (const st of ['TRIGGERED', 'EXEMPT', 'UNRESOLVED']) rs.filter(r => r.status === st).forEach(r => box.append(card(r)));
    const no = rs.filter(r => r.status === 'NOT_TRIGGERED');
    if (no.length) box.append(el('details', {}, el('summary', {}, `${no.length} checked and not triggered`), no.map(card)));
  }
  box.append(el('details', {}, el('summary', {}, 'Not evaluated'), el('ul', {}, out.notEvaluated.map(n => el('li', {}, n)))));
  state._last = out;
}
function renderAll() { renderInputs(); renderResults(); }
const download = (name, text, type) => { const a = el('a', {href: URL.createObjectURL(new Blob([text], {type})), download: name}); document.body.append(a); a.click(); a.remove(); };
$('add-area').addEventListener('click', () => { state.fireAreas.push({name: `Fire area ${state.fireAreas.length + 1}`}); renderAll(); });
$('load-example').addEventListener('click', () => { state = structuredClone(EXAMPLE_INPUT); state.edition = state.edition || '2021'; renderAll(); });
$('clear').addEventListener('click', () => { state = blankState(); renderAll(); });
$('export-json').addEventListener('click', () => download('sprinkler-alarm-triggers.json', JSON.stringify({input: {edition: state.edition, florida: !!state.florida, fireAreas: state.fireAreas, building: state.building}, result: evaluate(state)}, null, 2), 'application/json'));
$('print').addEventListener('click', () => window.print());
$('import-saved').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); const i = j.input || j; if (!Array.isArray(i.fireAreas)) throw new Error('no fireAreas'); state = {edition: EDITIONS.includes(String(i.edition)) ? String(i.edition) : '2021', florida: !!i.florida, fireAreas: i.fireAreas, building: i.building || {}}; renderAll(); } catch (err) { $('results').replaceChildren(el('p', {class: 'err'}, 'Cannot read file: ' + err.message)); } });
$('edition').append(...EDITIONS.map(e => el('option', {value: e}, e + ' IBC')));
$('edition').addEventListener('change', () => { state.edition = $('edition').value; renderAll(); });
$('florida').addEventListener('change', () => { state.florida = $('florida').value === 'y'; renderAll(); });
// Handoff from the Fire Areas tool: its fire areas replace the list. Mixed-occupancy areas arrive with no group, so the controlling group is chosen here.
try { const raw = localStorage.getItem('fireToolshed.faHandoff.v1'); if (raw) { localStorage.removeItem('fireToolshed.faHandoff.v1'); const h = JSON.parse(raw); if (Array.isArray(h.fireAreas) && h.fireAreas.length) { if (EDITIONS.includes(h.edition)) state.edition = h.edition; state.fireAreas = h.fireAreas.map(f => ({name: f.name, ...(f.group ? {group: f.group} : {}), ...(f.areaSf != null ? {areaSf: f.areaSf} : {})})); $('edition').value = state.edition; } } } catch { /* storage unavailable: re-enter the fire areas */ }
renderAll();
