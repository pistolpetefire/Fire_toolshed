// SDS Sorter page. Reads the PDFs with the existing SDS reader (fixed rules, no AI, no network) and sorts them.
import {freshWorkspace, validateWorkspace, newPackage, ownerRows} from '../hazardous-materials/bulk-core.mjs?v=20261203m';
import {intakeFiles} from '../hazardous-materials/bulk-documents.mjs?v=20261203i';
import {processAll} from '../hazardous-materials/bulk-auto.mjs?v=20261203m';
import {buildOwnerWorkbook} from '../hazardous-materials/owner-validation.mjs?v=20261203i';
import {xlsxBytes} from '../hazardous-materials/xlsx.mjs?v=20261130i';
import {sortWorkspace, sortedSheets, unreadSources, verdict} from './sorter.mjs';
import {loadWorkspace, persistWorkspace, storePdf, storePages, loadPages, clearAll} from './storage.mjs';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
let w = freshWorkspace(), cancelled = false, busy = false, casBasis = '';

const save = () => persistWorkspace(w);
const status = t => { $('#status').textContent = t; };
const fileSafe = s => (String(s || 'Project').replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'Project');
const download = (bytes, name, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], {type})); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
const table = (head, rows) => rows.length ? `<table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p class="empty">None.</p>';

function sorted() { return sortWorkspace(w, unreadSources(w)); }

function render() {
  const s = sorted(), c = s.counts;
  $('#results').hidden = !c.total;
  $('#tiles').innerHTML = [['hz', c.hazard, 'Hazard list'], ['rv', c.review, 'Needs review'], ['ok', c.removed, 'Removed: no hazard'], ['', c.total, 'Total files sorted']].map(([k, n, l]) => `<div class="tile ${k}"><b>${n}</b>${l}</div>`).join('');
  $('#hazard').innerHTML = table(['Product', 'Hazards', 'H numbers', 'CAS list result', 'SDS file'], s.hazard.map(x => [x.name, x.why, x.h, x.casResult, x.file]));
  $('#review').innerHTML = table(['Product / file', 'Why it is held', 'H numbers', 'CAS list result', 'SDS file'], [...s.review.map(x => [x.name, x.why, x.h, x.casResult, x.file]), ...s.notRead.map(x => [x.source, x.why, '', '', x.source])]);
  $('#removed').innerHTML = table(['Product', 'CAS checked', 'CAS list result', 'H numbers', 'SDS file'], s.removed.map(x => [x.name, x.cas, x.casResult, x.h, x.file]));
  $('#sort').disabled = busy || !$('#files').files.length;
}

function readSettings() {
  w.project.name = $('#project').value.trim();
  w.project.edition = $('#edition').value;
  w.project.reviewer = $('#reviewer').value.trim();
}

async function run() {
  if (busy) return;
  busy = true; cancelled = false; $('#stop').hidden = false; $('#sort').disabled = true;
  try {
    readSettings();
    const files = [...$('#files').files];
    const pkg = newPackage(w, 'Upload ' + new Date().toISOString().slice(0, 10));
    await intakeFiles(w, files, pkg, {storePdf, storePages, save, onProgress: status, cancel: () => cancelled});
    if (cancelled) { status('Paused. Select the same files again to continue; files already read are skipped.'); return; }
    status('Reading the safety data sheets…');
    const cas = await fetch(new URL('../hazardous-materials/cas-hazards.json?v=20261203m', import.meta.url));
    if (!cas.ok) throw Error('The CAS hazard list did not load, so nothing was sorted. Reload and try again.');
    const cache = new Map();
    const r = await processAll(w, async src => { if (!cache.has(src.sha256)) cache.set(src.sha256, await loadPages(src.sha256)); return cache.get(src.sha256); }, await cas.json());
    w = r.workspace; validateWorkspace(w); await save();
    const c = sorted().counts;
    status(`Done. ${c.hazard} on the hazard list, ${c.review} held for review, ${c.removed} removed as no hazard.`);
  } catch (e) { status('Stopped: ' + e.message); }
  finally { busy = false; $('#stop').hidden = true; render(); }
}

$('#files').onchange = () => { $('#sort').disabled = busy || !$('#files').files.length; };
$('#sort').onclick = run;
$('#stop').onclick = () => { cancelled = true; };
for (const id of ['#project', '#edition', '#reviewer']) $(id).onchange = async () => { readSettings(); await save(); };
$('#export-sorted').onclick = () => { readSettings(); download(xlsxBytes(null, sortedSheets(w, sorted(), {reviewer: w.project.reviewer, basis: casBasis})), fileSafe(w.project.name) + ' SDS Sort.xlsx', XLSX); };
$('#export-owner').onclick = async () => {
  readSettings();
  const keep = ownerRows(w, p => verdict(p).kind !== 'removed');
  if (!keep.length) { status('Nothing to put on an owner workbook: no products are left on the list.'); return; }
  download(buildOwnerWorkbook(keep, await import('../hazardous-materials/vendor/fflate.mjs?v=20261130i'), {projectName: w.project.name}), fileSafe(w.project.name) + ' Owner Inventory.xlsx', XLSX);
};
$('#reset').onclick = async () => {
  if (!confirm('Clear every safety data sheet and result stored in this browser? Downloaded files are not affected.')) return;
  await clearAll(); w = freshWorkspace(); $('#files').value = ''; status('Cleared.'); render();
};

(async () => {
  try { const saved = await loadWorkspace(); if (saved) w = validateWorkspace(saved); } catch { w = freshWorkspace(); }
  $('#project').value = w.project.name; $('#edition').value = w.project.edition || '2024'; $('#reviewer').value = w.project.reviewer;
  try { const t = await (await fetch(new URL('../hazardous-materials/cas-hazards.json?v=20261203m', import.meta.url))).json(); casBasis = t.source + ' (' + Object.keys(t.codes).length + ' CAS numbers)'; $('#basis').textContent = 'CAS list: ' + casBasis + '.'; } catch { $('#basis').textContent = 'The CAS hazard list did not load; reload before sorting.'; }
  render();
})();
