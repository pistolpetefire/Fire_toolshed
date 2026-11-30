import {evaluate, zonesFromRooms, toTriggerInput, TABLE_707_3_10, EDITIONS, EXAMPLE_INPUT, NOT_EVALUATED} from './core.mjs';
import {parseRoomSchedule} from '../incidental-uses/core.mjs';
import {GROUPS} from '../fire-systems-triggers/rules.mjs';
const $ = id => document.getElementById(id);
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'class' ? e.className = v : e.setAttribute(x, v); for (const c of k) e.append(c); return e; };
let state = {edition: '', zones: [], boundaries: [], boundariesComplete: undefined};
const tag = {SEPARATE: ['s-ok', 'Separate fire area'], UNRESOLVED: ['s-unres', 'Needs facts'], SEPARATES: ['s-ok', 'Makes separate fire areas'], MERGES: ['s-trig', 'Same fire area'], UNKNOWN: ['s-unres', 'Needs facts']};
const badge = s => el('span', {class: 'badge ' + tag[s][0]}, tag[s][1]);
function numIn(obj, k, ph) { const i = el('input', {type: 'number', min: '0', step: 'any', 'aria-label': ph}); i.value = obj[k] ?? ''; i.oninput = () => { obj[k] = i.value === '' ? undefined : +i.value; render(); }; return i; }
function sel(obj, k, opts, blank = 'Choose') { const s = el('select', {}, el('option', {value: ''}, blank), ...opts.map(o => el('option', {value: o}, o))); s.value = obj[k] || ''; s.onchange = () => { obj[k] = s.value || undefined; render(); }; return s; }
function form() {
  const h = $('form'); h.textContent = '';
  const ed = el('select', {id: 'f-edition'}, el('option', {value: ''}, 'Choose'), ...EDITIONS.map(g => el('option', {value: g}, g + ' IBC'))); ed.value = state.edition || ''; ed.onchange = () => { state.edition = ed.value; render(); };
  h.append(el('section', {class: 'panel'}, el('h2', {}, '1. Code edition'), el('label', {}, 'IBC edition adopted by the jurisdiction', ed)));
  const zt = el('table', {class: 'rooms'}, el('tr', {}, ...['Zone (a space you want to treat as one fire area, or part of one)', 'Occupancy group', 'Area (sq ft)', ''].map(x => el('th', {}, x))));
  state.zones.forEach((z, n) => { const nm = el('input', {type: 'text', 'aria-label': 'Zone name'}); nm.value = z.name || ''; nm.onchange = () => { const old = z.name; z.name = nm.value; for (const b of state.boundaries) { if (b.a === old) b.a = z.name; if (b.b === old) b.b = z.name; } form(); render(); };
    const del = el('button', {type: 'button'}, 'Remove'); del.onclick = () => { state.boundaries = state.boundaries.filter(b => b.a !== z.name && b.b !== z.name); state.zones.splice(n, 1); form(); render(); };
    zt.append(el('tr', {}, el('td', {}, nm), el('td', {}, sel(z, 'group', GROUPS)), el('td', {}, numIn(z, 'areaSf', 'Area')), el('td', {}, del))); });
  const addZ = el('button', {type: 'button'}, 'Add zone'); addZ.onclick = () => { state.zones.push({name: `Zone ${state.zones.length + 1}`}); form(); render(); };
  h.append(el('section', {class: 'panel'}, el('h2', {}, '2. Zones'), zt, addZ));
  const names = state.zones.map(z => z.name), bt = el('table', {class: 'rooms'}, el('tr', {}, ...['Zone A', 'Zone B', 'Fire-resistance rating of the wall or floor between them (hours; 0 = none)', ''].map(x => el('th', {}, x))));
  state.boundaries.forEach((b, n) => { const del = el('button', {type: 'button'}, 'Remove'); del.onclick = () => { state.boundaries.splice(n, 1); form(); render(); };
    bt.append(el('tr', {}, el('td', {}, sel(b, 'a', names)), el('td', {}, sel(b, 'b', names)), el('td', {}, numIn(b, 'hours', 'Rating')), el('td', {}, del))); });
  const addB = el('button', {type: 'button'}, 'Add boundary'); addB.onclick = () => { state.boundaries.push({}); form(); render(); };
  const comp = el('select', {id: 'f-complete'}, ...[['', 'Unknown'], ['yes', 'Yes'], ['no', 'No']].map(([v, t]) => el('option', {value: v}, t))); comp.value = state.boundariesComplete === true ? 'yes' : state.boundariesComplete === false ? 'no' : ''; comp.onchange = () => { state.boundariesComplete = comp.value === 'yes' ? true : comp.value === 'no' ? false : undefined; render(); };
  h.append(el('section', {class: 'panel'}, el('h2', {}, '3. Boundaries between zones'), el('p', {}, 'List every pair of zones that touch (side by side or one above the other), including pairs with no rated wall (rating 0). A pair you leave out is assumed not to touch.'), bt, addB, el('label', {}, 'Is every touching pair of zones listed?', comp)));
}
function render() {
  const input = {edition: state.edition, zones: state.zones, boundaries: state.boundaries.filter(b => b.a && b.b), boundariesComplete: state.boundariesComplete};
  const r = evaluate(input), out = $('results'); out.textContent = '';
  if (r.errors.length) { r.errors.forEach(e => out.append(el('p', {class: 'err'}, e))); return; }
  if (r.message) out.append(el('div', {class: 'warn'}, r.message));
  if (!r.zones.length) { out.append(el('p', {}, 'Add zones to begin, or import a room schedule.')); }
  else if (!r.message) {
    out.append(el('div', {class: 'answer ' + (r.summary.unresolved ? 'UNRESOLVED' : 'NOT_REQUIRED')}, `${r.summary.fireAreaCount} fire area${r.summary.fireAreaCount === 1 ? '' : 's'}${r.summary.unresolved ? ` (${r.summary.unresolved} need facts)` : ''}`));
    for (const f of r.fireAreas) { const c = el('div', {class: 'card'}, el('h4', {}, `${f.name} `, badge(f.status)), el('div', {}, `${f.areaSf == null ? 'Area unknown' : f.areaSf.toLocaleString() + ' sq ft'}; occupancies: ${f.groups.join(', ') || 'unknown'}${f.mixed ? ' (mixed: choose the controlling group in the Trigger Finder)' : ''}.`)); for (const x of f.reasons) c.append(el('div', {class: 'warn'}, x)); out.append(c); }
    if (r.boundaries.length) { const d = el('div', {class: 'card'}, el('h4', {}, 'Boundaries (Table 707.3.10)')); for (const b of r.boundaries) d.append(el('div', {class: 'ex'}, el('strong', {}, `${b.a} | ${b.b}: `), badge(b.status), ' ' + b.why)); out.append(d); }
    const go = el('button', {type: 'button', id: 'to-triggers'}, 'Continue to the Trigger Finder (sprinkler and alarm triggers per fire area)');
    go.onclick = () => { const fa = toTriggerInput(r); try { localStorage.setItem('fireToolshed.faHandoff.v1', JSON.stringify({edition: state.edition, fireAreas: fa, unresolved: r.fireAreas.filter(f => f.status === 'UNRESOLVED').map(f => f.name)})); } catch { /* storage unavailable */ } location.href = '../fire-systems-triggers/'; };
    out.append(go);
  }
  const d = el('details', {}, el('summary', {}, 'Not evaluated')); const u = el('ul'); NOT_EVALUATED.forEach(n => u.append(el('li', {}, n))); d.append(u); out.append(d);
}
$('load-example').onclick = () => { state = structuredClone(EXAMPLE_INPUT); form(); render(); };
$('clear').onclick = () => { state = {edition: '', zones: [], boundaries: []}; form(); render(); };
$('print').onclick = () => window.print();
$('export-json').onclick = () => { const a = el('a', {href: URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], {type: 'application/json'})), download: 'fire-areas.json'}); a.click(); };
$('import-saved').onchange = async e => { try { state = JSON.parse(await e.target.files[0].text()); form(); render(); } catch { $('results').textContent = 'Could not read that file.'; } };
$('import-rooms').onchange = async e => { try {
  const rooms = parseRoomSchedule(await e.target.files[0].text()); const z = zonesFromRooms(rooms);
  if (!z.zones.length) { $('results').textContent = 'No zones found. The room schedule needs Occupancy and Fire Area (or Zone) columns.'; return; }
  state.zones = z.zones; state.boundaries = z.boundaries; state.boundariesComplete = undefined; form(); render();
  $('results').prepend(el('div', {class: 'warn'}, `Read ${rooms.length} rooms into ${z.zones.length} zones.${z.unplaced.length ? ` ${z.unplaced.length} rooms had no zone or an unrecognized occupancy and were left out (${z.unplaced.slice(0, 5).join(', ')}).` : ''} Rooms in the same zone are treated as one fire area. Add the boundaries between zones, or import them.`));
} catch { $('results').textContent = 'Could not read that file.'; } };
$('import-bounds').onchange = async e => { try {
  const lines = (await e.target.files[0].text()).split(/\r?\n/).filter(l => l.trim()), cut = l => l.split(/[,\t;]/).map(x => x.trim().replace(/^"|"$/g, ''));
  const head = cut(lines[0]).map(h => h.toLowerCase()), ia = head.findIndex(h => /zone a|^a$|from/.test(h)), ib = head.findIndex(h => /zone b|^b$|^to$/.test(h)), ih = head.findIndex(h => /rating|hours/.test(h));
  if (ia < 0 || ib < 0) { $('results').textContent = 'The boundary file needs columns Zone A, Zone B and Rating.'; return; }
  const names = new Set(state.zones.map(z => z.name)), miss = [];
  for (const l of lines.slice(1)) { const c = cut(l); if (!names.has(c[ia]) || !names.has(c[ib])) { miss.push(`${c[ia]} / ${c[ib]}`); continue; } state.boundaries.push({a: c[ia], b: c[ib], hours: c[ih] === '' || c[ih] == null || !Number.isFinite(+c[ih]) ? undefined : +c[ih]}); }
  form(); render(); if (miss.length) $('results').prepend(el('div', {class: 'err'}, `Skipped ${miss.length} boundaries naming zones that are not listed: ${miss.slice(0, 5).join('; ')}.`));
} catch { $('results').textContent = 'Could not read that file.'; } };
const tbl = el('table', {class: 'rooms'}, el('tr', {}, el('th', {}, 'Occupancy groups'), el('th', {}, 'Minimum rating between fire areas (hours)')), ...TABLE_707_3_10.map(r => el('tr', {}, el('td', {}, r.groups.join(', ')), el('td', {}, String(r.hours)))));
$('table-707').append(tbl);
form(); render();
