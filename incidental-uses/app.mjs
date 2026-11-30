import {evaluate, evaluateRooms, matchUse, ROWS, FIELDS, EDITIONS, EXAMPLE_INPUT} from './core.mjs';
const $ = id => document.getElementById(id);
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'class' ? e.className = v : e.setAttribute(x, v); for (const c of k) e.append(c); return e; };
let state = {};
const cls = {APPLIES: 's-trig', DOES_NOT_APPLY: 's-ok', UNRESOLVED: 's-unres', EXEMPT: 's-exempt'};
const lab = {APPLIES: 'Applies', DOES_NOT_APPLY: 'Does not apply', UNRESOLVED: 'Needs facts', EXEMPT: 'Exempt'};
function field(f) {
  const id = 'f-' + f.k; const wrap = el('label', {}, f.label); let inp;
  if (f.t === 'tri') { inp = el('select', {id}, ...[['', 'Unknown'], ['yes', 'Yes'], ['no', 'No']].map(([v, t]) => el('option', {value: v}, t))); inp.value = state[f.k] === true ? 'yes' : state[f.k] === false ? 'no' : ''; }
  else if (f.t === 'edition') { inp = el('select', {id}, el('option', {value: ''}, 'Choose'), ...EDITIONS.map(g => el('option', {value: g}, g + ' IBC'))); inp.value = state[f.k] || ''; }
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
  else out.append(el('div', {class: 'warn'}, `${r.summary.applies} apply, ${r.summary.unresolved} need facts, ${r.summary.doesNotApply} do not apply. ${r.caveat}`));
  r.provisions.forEach(p => out.append(card(p)));
  if (typeof renderRoomResults === 'function') renderRoomResults();
  const d = el('details', {}, el('summary', {}, 'Not evaluated')); const u = el('ul'); r.notEvaluated.forEach(n => u.append(el('li', {}, n))); d.append(u); out.append(d);
}
$('load-example').onclick = () => { state = {...EXAMPLE_INPUT}; buildForm(); render(); };
$('clear').onclick = () => { state = {}; buildForm(); render(); };
$('print').onclick = () => window.print();
$('export-json').onclick = () => { const a = el('a', {href: URL.createObjectURL(new Blob([JSON.stringify({...state}, null, 2)], {type: 'application/json'})), download: 'incidental-uses.json'}); a.click(); };
$('import-saved').onchange = async e => { try { state = JSON.parse(await e.target.files[0].text()); buildForm(); render(); } catch { $('results').textContent = 'Could not read that file.'; } };
// ---- Room list: all rooms in one pass ----
let rooms = [];
const csvSplit = line => { const o = []; let c = '', q = false; for (const ch of line) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o.map(x => x.trim()); };
const HEAD = {name: ['name', 'room name', 'room', 'number', 'room number'], use: ['use', 'room use', 'type', 'function', 'department'], roomAreaSqft: ['area', 'area sf', 'area sqft', 'room area'], hoursProvided: ['rating', 'hours', 'fire rating', 'rated hours'], roomSprinklered: ['sprinklered', 'sprinkler'], furnaceBtuh: ['btuh', 'btu', 'furnace btuh'], boilerPsi: ['psi'], boilerHp: ['hp', 'horsepower'], wasteCuFt: ['container volume', 'volume cu ft', 'waste volume']};
function importCsv(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim()); if (lines.length < 2) return 0;
  const head = csvSplit(lines[0]).map(h => h.toLowerCase().replace(/[^a-z ]/g, '').trim()), col = {};
  for (const [k, names] of Object.entries(HEAD)) { const i = head.findIndex(h => names.includes(h)); if (i >= 0) col[k] = i; }
  rooms = lines.slice(1).map(l => { const c = csvSplit(l), r = {}; for (const [k, i] of Object.entries(col)) { const v = c[i]; if (v === '' || v == null) continue; r[k] = k === 'name' || k === 'use' ? v : k === 'roomSprinklered' ? /^(y|yes|true|1)/i.test(v) : +v; } return r; });
  return rooms.length;
}
const tag = {REQUIRED: 'Required', OPTIONAL: 'Either', NOT_REQUIRED: 'Not required', UNKNOWN: 'Needs facts'};
function renderRooms() {
  const host = $('rooms'); host.textContent = '';
  const tbl = el('table', {class: 'rooms'}, el('tr', {}, ...['Room', 'Use', 'Area (sq ft)', 'Rating provided (h)', 'Sprinklered', ''].map(h => el('th', {}, h))));
  rooms.forEach((r, n) => {
    const known = ROWS.some(x => x.k === r.use) ? r.use : matchUse(r.use);
    const use = el('select', {}, el('option', {value: ''}, 'Choose'), ...ROWS.map(x => el('option', {value: x.k}, x.row)));
    if (r.use && !known) use.append(el('option', {value: r.use}, r.use + ' (not matched)'));
    use.value = known || r.use || '';
    use.onchange = () => { r.use = use.value; renderRoomResults(); };
    const inp = (k, ph) => { const i = el('input', {type: 'number', min: '0', step: 'any', 'aria-label': ph}); i.value = r[k] ?? ''; i.oninput = () => { r[k] = i.value === '' ? undefined : +i.value; renderRoomResults(); }; return i; };
    const nm = el('input', {type: 'text', 'aria-label': 'Room'}); nm.value = r.name || ''; nm.oninput = () => { r.name = nm.value; renderRoomResults(); };
    const sp = el('select', {}, ...[['', 'Unknown'], ['yes', 'Yes'], ['no', 'No']].map(([v, t]) => el('option', {value: v}, t))); sp.value = r.roomSprinklered === true ? 'yes' : r.roomSprinklered === false ? 'no' : ''; sp.onchange = () => { r.roomSprinklered = sp.value === 'yes' ? true : sp.value === 'no' ? false : undefined; renderRoomResults(); };
    const del = el('button', {type: 'button'}, 'Remove'); del.onclick = () => { rooms.splice(n, 1); renderRooms(); };
    const EXTRA = {furnace: [['furnaceBtuh', 'Btu/h input']], boiler: [['boilerPsi', 'psi'], ['boilerHp', 'hp']], wasteAmbI2: [['wasteCuFt', 'container cu ft']], wasteOther: []};
    const useCell = el('td', {}, use); for (const [k, ph] of EXTRA[known] || []) { const i = inp(k, ph); i.placeholder = ph; useCell.append(i); }
    tbl.append(el('tr', {}, el('td', {}, nm), useCell, el('td', {}, inp('roomAreaSqft', 'Area')), el('td', {}, inp('hoursProvided', 'Rating')), el('td', {}, sp), el('td', {}, del)));
  });
  host.append(tbl); renderRoomResults();
}
function renderRoomResults() {
  const host = $('room-results'); host.textContent = '';
  if (!rooms.length) return;
  const o = evaluateRooms({...state}, rooms);
  if (o.errors.length) { o.errors.forEach(e => host.append(el('p', {class: 'err'}, e))); return; }
  const t = o.totals; host.append(el('div', {class: 'warn'}, `${t.rated} need rated construction, ${t.ratedOrSprinkler} need rated construction or sprinklers, ${t.none} are not incidental uses here, ${t.unresolved} need facts. Building facts (edition, occupancy, ambulatory care, story area) come from the form above.`));
  const tbl = el('table', {class: 'rooms'}, el('tr', {}, ...['Room', 'Table 509.1 row', 'Rated construction', 'Sprinklers', 'Required', 'Notes'].map(h => el('th', {}, h))));
  for (const r of o.rooms) tbl.append(el('tr', {}, el('td', {}, r.room), el('td', {}, ROWS.find(x => x.k === r.use)?.row || r.use || ''), el('td', {}, tag[r.rated]), el('td', {}, tag[r.sprinkler]), el('td', {}, r.text), el('td', {}, [...(r.findings || []), r.areaLimit === 'UNRESOLVED' ? 'Area limit: enter room and story area.' : ''].filter(Boolean).join(' '))));
  host.append(tbl);
}
const OCC_MAP = g => { const m = String(g || '').toUpperCase().match(/^(A|B|E|F|I-1|I-2|I-3|I-4|M|R|S|U)/); return m ? m[1] : null; };
function fromEgress() {
  let raw = null; try { raw = JSON.parse(localStorage.getItem('occupantEgress.v1')); } catch { /* storage unavailable */ }
  if (!raw || !Array.isArray(raw.spaces) || !raw.spaces.length) { $('room-results').textContent = 'No Occupant Load room list found in this browser. Open the Occupant Load & Egress tool, enter or import the rooms there, then come back and press this button.'; return; }
  const occ = OCC_MAP(raw.occupancyGroup), sprk = raw.sprinklered === 'yes' ? true : raw.sprinklered === 'no' ? false : undefined;
  if (occ) { state.occupancy = occ; buildForm(); }
  rooms = raw.spaces.map(s => ({name: s.name || '', use: s.name || '', roomAreaSqft: Number(s.areaSf) > 0 ? Number(s.areaSf) : undefined, roomSprinklered: sprk}));
  render(); renderRooms();
  $('room-results').prepend(el('div', {class: 'warn'}, `Loaded ${rooms.length} rooms from the Occupant Load tool${occ ? `, occupancy Group ${occ}` : ' (occupancy group not recognized: choose it above)'}${sprk === true ? ', building sprinklered' : sprk === false ? ', building not sprinklered' : ''}. Room use comes from each room name. Enter the edition and the story area above.`));
}
$('from-egress').onclick = fromEgress;
$('add-room').onclick = () => { rooms.push({}); renderRooms(); };
$('import-rooms').onchange = async e => { try { if (!importCsv(await e.target.files[0].text())) $('room-results').textContent = 'No rooms found. The first row must be column names such as Name, Use, Area.'; renderRooms(); } catch { $('room-results').textContent = 'Could not read that file.'; } };
$('export-rooms').onclick = () => { const o = evaluateRooms({...state}, rooms), q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"'; const csv = ['Room,Use,Rated construction,Sprinklers,Required,Notes', ...o.rooms.map(r => [r.room, ROWS.find(x => x.k === r.use)?.row || r.use, tag[r.rated], tag[r.sprinkler], r.text, (r.findings || []).join(' ')].map(q).join(','))].join('\n'); const a = el('a', {href: URL.createObjectURL(new Blob([csv], {type: 'text/csv'})), download: 'incidental-uses-rooms.csv'}); a.click(); };
buildForm(); render(); renderRooms();
