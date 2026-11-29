import {assess, applyOverride, tablesFor, TABLE_SETS, GROUPS, TYPES, EXAMPLE_INPUT, SCHEMA, show} from './core.mjs';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const blank = () => ({project: {name: '', notes: '', edition: '2021'}, building: {constructionType: 'IIB', sprinkler: 'S', heightFt: null, storiesAbove: 1, frontage: {perimeterFt: null, frontageFt: null, widthFt: null}}, occupancies: ['B'], mixedMode: 'nonseparated', stories: [{story: 1, areas: {}}]});
let state = blank(), custom = null, msg = '', result = null;
const activeTables = () => custom || tablesFor(state.project.edition) || TABLE_SETS['2021'];
const num = v => v === '' || v == null ? null : Number(v);
const val = v => v == null ? '' : v;
function syncStories() {
  const n = Math.max(1, Math.min(60, Math.floor(state.building.storiesAbove) || 1));
  while (state.stories.length < n) state.stories.push({story: state.stories.length + 1, areas: {}});
  state.stories.length = n; state.stories.forEach((s, i) => { s.story = i + 1; });
}
function drawTableStatus() {
  const tables = activeTables(), vt = tables.verifiedTables || {};
  const vr = tables.verifiedRows || {};
  const parts = [['Table 504.3 (height)', 'heights', vt.heights], ['Table 504.4 (stories)', 'stories', vt.stories], ['Table 506.2 (area)', 'areas', vt.areas]].map(([n, k, v]) => `${n}: ${v ? 'transcribed from the code' : vr[k] ? 'partly from the code (' + vr[k].length + ' rows), rest NOT verified' : 'NOT verified'}`).join('; ');
  $('#table-status').innerHTML = tables.verified
    ? `<b>Tables loaded (${esc(tables.edition)}):</b> ${esc(tables.source)} Marked verified by whoever supplied them.`
    : `<b>${esc(tables.edition)} IBC tables.</b> ${parts}. ${esc(tables.source)} Cells not loaded are reported as not loaded, never guessed. Check the cells listed under &ldquo;Table cells used&rdquo; against your adopted code.`;
}
function drawBuilding() {
  const b = state.building, f = b.frontage || {};
  $('#building').innerHTML = `<label>Project name<input data-p="name" value="${esc(state.project.name)}"></label>
  <label>IBC edition<select data-p="edition">${Object.keys(TABLE_SETS).sort().map(e => `<option ${e === state.project.edition ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
  <label>Construction type<select data-b="constructionType">${TYPES.map(t => `<option ${t === b.constructionType ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
  <label>Sprinkler protection<select data-b="sprinkler"><option value="NS" ${b.sprinkler === 'NS' ? 'selected' : ''}>None (NS)</option><option value="S" ${b.sprinkler === 'S' ? 'selected' : ''}>NFPA 13 (S)</option><option value="S13R" ${b.sprinkler === 'S13R' ? 'selected' : ''}>NFPA 13R (Group R only)</option><option value="S13D" ${b.sprinkler === 'S13D' ? 'selected' : ''}>NFPA 13D (Group R only)</option></select></label>
  <label>Stories above grade plane<input type="number" min="1" step="1" data-b="storiesAbove" value="${val(b.storiesAbove)}"></label>
  <label>Building height, ft<input type="number" min="0" step="any" data-b="heightFt" value="${val(b.heightFt)}" placeholder="unknown"></label>
  <label>Frontage: total perimeter, ft<input type="number" min="0" step="any" data-f="perimeterFt" value="${val(f.perimeterFt)}" placeholder="optional"></label>
  <label>Frontage: length on public way / open space, ft<input type="number" min="0" step="any" data-f="frontageFt" value="${val(f.frontageFt)}" placeholder="optional"></label>
  <label>Frontage: width of that open space, ft<input type="number" min="0" step="any" data-f="widthFt" value="${val(f.widthFt)}" placeholder="20 ft minimum"></label>`;
}
function drawOccs() {
  $('#occs').innerHTML = Object.keys(GROUPS).map(g => `<label><input type="checkbox" data-o="${esc(g)}" ${state.occupancies.includes(g) ? 'checked' : ''}> ${esc(g)}</label>`).join('');
  $('#mixed').innerHTML = state.occupancies.length > 1 ? `<label>Mixed occupancy method<select data-m="mixedMode"><option value="nonseparated" ${state.mixedMode === 'nonseparated' ? 'selected' : ''}>Nonseparated (508.3): most restrictive applies</option><option value="separated" ${state.mixedMode === 'separated' ? 'selected' : ''}>Separated (508.4): sum of ratios</option></select></label>` : '';
}
function drawStories() {
  syncStories();
  $('#stories').innerHTML = `<table><thead><tr><th>Story</th>${state.occupancies.map(o => `<th>${esc(o)}</th>`).join('')}</tr></thead><tbody>${state.stories.map((s, i) => `<tr data-s="${i}"><td>${s.story}</td>${state.occupancies.map(o => `<td><input type="number" min="0" step="any" data-a="${esc(o)}" value="${val(s.areas?.[o])}" placeholder="unknown"></td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function badge(st) { const c = {PASS: 's-ok', FAILS: 's-fail', UNRESOLVED: 's-unres', CHECK: 's-check', ERROR: 's-err'}[st] || 's-err'; return `<span class="badge ${c}">${esc(st)}</span>`; }
function compute() {
  syncStories();
  const input = JSON.parse(JSON.stringify(state));
  for (const s of input.stories) for (const o of input.occupancies) { const v = s.areas?.[o]; s.areas = s.areas || {}; s.areas[o] = v === '' || v === undefined ? null : v; }
  const f = input.building.frontage; if (f && f.perimeterFt == null && f.frontageFt == null) input.building.frontage = null;
  try { result = assess(input, custom || undefined); } catch (e) { result = {status: 'ERROR', errors: [e.message], checks: []}; }
}
function drawResults() {
  const r = result, box = $('#results');
  if (!r) { box.innerHTML = ''; return; }
  if (r.status === 'ERROR') { box.innerHTML = `<div class="card"><h3>${badge('ERROR')}</h3>${r.errors.map(e => `<p class="err">${esc(e)}</p>`).join('')}</div>`; return; }
  box.innerHTML = `<div class="card"><h3>Summary ${badge(r.status)}</h3><p>${esc(r.summary)}</p>${r.frontageIncrease ? `<p class="note">Frontage increase If = ${r.frontageIncrease}</p>` : ''}</div>
  <div class="card"><h3>Checks</h3><table><thead><tr><th>Check</th><th>Section</th><th>Result</th><th>Detail</th></tr></thead><tbody>${r.checks.map(c => `<tr><td>${esc(c.label)}</td><td>${esc(c.section)}</td><td>${badge(c.status)}</td><td>${esc(c.text)}</td></tr>`).join('')}</tbody></table></div>
  ${r.fixes.length ? `<div class="card"><h3>What could fix it</h3><ul>${r.fixes.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>` : ''}
  ${r.status !== 'PASS' ? `<div class="card"><h3>Construction type and sprinkler combinations that pass all loaded checks</h3>${r.alternatives.length ? `<p>${r.alternatives.map(a => `Type ${esc(a.constructionType)} ${a.sprinkler === 'NS' ? 'unsprinklered' : 'with ' + esc(a.sprinkler === 'S' ? 'NFPA 13' : a.sprinkler)}`).join('; ')}.</p>` : '<p>None of the loaded combinations pass.</p>'}${r.alternativesUnresolved ? `<p class="note">${r.alternativesUnresolved} other combination(s) could not be decided because table cells are not loaded.</p>` : ''}</div>` : ''}
  ${r.unresolved.length ? `<div class="card"><h3>Not decided</h3><ul>${r.unresolved.map(u => `<li>${esc(u)}</li>`).join('')}</ul></div>` : ''}
  <div class="card"><h3>Assumptions and limits</h3><ul>${r.assumptions.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>
  <div class="card"><details><summary>Table cells used (check these against your code book)</summary><table><thead><tr><th>Occupancy</th><th>Table</th><th>Row</th><th>Column</th><th>Type</th><th>Value</th><th>Source</th></tr></thead><tbody>${r.cells.map(c => `<tr><td>${esc(c.occupancy)}</td><td>${esc(c.table)}</td><td>${esc(c.row)}</td><td>${esc(c.col)}</td><td>${esc(c.type)}</td><td>${esc(show(c.value))}</td><td>${c.verified ? 'code table' : 'unverified'}</td></tr>`).join('')}</tbody></table><p class="note">${(activeTables().notes || []).map(esc).join('<br>')}</p></details></div>`;
}
function draw(all) { if (all) { drawTableStatus(); drawBuilding(); drawOccs(); } drawStories(); compute(); drawResults(); }
function download(name, type, data) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], {type})); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.p) { state.project[t.dataset.p] = t.value; if (t.dataset.p === 'edition') { custom = null; drawTableStatus(); } }
  else if (t.dataset.b) { const k = t.dataset.b; state.building[k] = ['heightFt', 'storiesAbove'].includes(k) ? num(t.value) : t.value; if (k === 'storiesAbove') { drawStories(); } }
  else if (t.dataset.f) { state.building.frontage = state.building.frontage || {}; state.building.frontage[t.dataset.f] = num(t.value); }
  else if (t.dataset.a) { const i = Number(t.closest('tr').dataset.s); state.stories[i].areas = state.stories[i].areas || {}; state.stories[i].areas[t.dataset.a] = num(t.value); }
  else if (t.dataset.m) { state.mixedMode = t.value; }
  else return;
  compute(); drawResults();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.o) { const set = new Set(state.occupancies); t.checked ? set.add(t.dataset.o) : set.delete(t.dataset.o); state.occupancies = Object.keys(GROUPS).filter(g => set.has(g)); drawOccs(); draw(false); }
  if (t.id === 'import-saved' || t.id === 'import-tables') {
    const f = t.files[0]; if (!f) return;
    f.text().then(txt => {
      try {
        const j = JSON.parse(txt);
        if (t.id === 'import-tables') { custom = applyOverride(tablesFor(state.project.edition) || TABLE_SETS['2021'], j); state.project.edition = custom.edition || state.project.edition; msg = ''; }
        else { if (j.schema && j.schema !== SCHEMA) throw new Error('Not a Height & Area file.'); const inp = j.input || j; if (!inp.building) throw new Error('No building data in file.'); state = {...blank(), ...inp, building: {...blank().building, ...inp.building}}; }
        draw(true);
      } catch (err) { $('#results').innerHTML = `<p class="err">${esc(err.message)}</p>`; }
      t.value = '';
    });
  }
});
document.addEventListener('click', e => {
  const id = e.target.id;
  if (id === 'load-example') { state = JSON.parse(JSON.stringify(EXAMPLE_INPUT)); draw(true); }
  if (id === 'clear') { state = blank(); custom = null; draw(true); }
  if (id === 'print') window.print();
  if (id === 'export-json' && result) download('Height_Area.json', 'application/json', JSON.stringify({...result, input: state}, null, 2));
  if (id === 'export-xlsx' && result && result.checks) {
    const X = window.XLSX; if (!X) { $('#results').insertAdjacentHTML('afterbegin', '<p class="err">Spreadsheet library did not load. Reload and retry.</p>'); return; }
    const b = X.utils.book_new(), add = (n, rows) => X.utils.book_append_sheet(b, X.utils.aoa_to_sheet(rows), n);
    add('Summary', [['Project', state.project.name], ['Status', result.status], ['Summary', result.summary], ['Construction type', state.building.constructionType], ['Sprinkler', state.building.sprinkler], ['Stories', state.building.storiesAbove], ['Height ft', state.building.heightFt ?? 'unknown'], ['Occupancies', state.occupancies.join(', ')], ['Frontage increase', result.frontageIncrease], ['IBC edition', state.project.edition], ['Tables verified (all three)', activeTables().verified ? 'yes' : 'NO'], ['Table source', activeTables().source]]);
    add('Checks', [['Check', 'Section', 'Result', 'Detail'], ...result.checks.map(c => [c.label, c.section, c.status, c.text])]);
    add('Table cells', [['Occupancy', 'Table', 'Row', 'Column', 'Type', 'Value', 'Source'], ...(result.cells || []).map(c => [c.occupancy, c.table, c.row, c.col, c.type, show(c.value), c.verified ? 'code table' : 'unverified'])]);
    add('Options', [['Type', 'Sprinkler'], ...(result.alternatives || []).map(a => [a.constructionType, a.sprinkler]), [], ['Fixes'], ...(result.fixes || []).map(f => [f])]);
    add('Assumptions', [['Assumption'], ...(result.assumptions || []).map(a => [a])]);
    download('Height_Area.xlsx', 'application/octet-stream', X.write(b, {bookType: 'xlsx', type: 'array'}));
  }
});
draw(true);
