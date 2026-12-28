// Rule engine: no AI, no network. Reads rules.mjs, evaluates facts, reports what is triggered, not triggered, or unresolved.
import {RULES, FIELDS as IBC_FIELDS, GROUPS, T, EDITION, EDITIONS, SOURCES, SOURCE, NOT_EVALUATED} from './rules.mjs';
import {FFPC_RULES, FFPC_FIELDS, FFPC_EDITION, FFPC_NOTE} from './ffpc.mjs';
import {CO_RULES, CO_FIELDS, CO_NOT_EVALUATED, occOf} from './co.mjs';
const FIELDS = {...IBC_FIELDS, ...FFPC_FIELDS, ...CO_FIELDS};
export {RULES, FIELDS, GROUPS, EDITION, EDITIONS, SOURCES, SOURCE, NOT_EVALUATED, FFPC_RULES, FFPC_EDITION, FFPC_NOTE, CO_RULES, CO_NOT_EVALUATED};

// A rule or condition applies to an edition unless it was added after it.
const inEd = (x, ed) => (!x.since || x.since <= ed) && (!x.until || ed <= x.until);
export const rulesFor = (ed, florida = false) => [...RULES, ...(florida ? [...FFPC_RULES, ...CO_RULES] : [])].filter(r => inEd(r, ed));
const fieldInEd = (k, ed) => !!FIELDS[k] && inEd(FIELDS[k], ed);

// Building-level facts that some rules read but that live on a different field key.
const EXTRA_NEEDS = {'907.2.4': ['storiesAboveGradePlane_b'], '903.2.9.4': ['storiesAboveGradePlane_b'], '907.2.8.1': ['storiesAboveGradePlane_b'],
  '907.2.9.1': ['storiesAboveGradePlane_b'], '907.2.10.1': ['storiesAboveGradePlane_b'], '903.2.11.3': []};
// A rule's needs are a list, or a function of the fire area and building facts (the CO rules ask only what the chosen occupancy uses).
export const neededFields = (r, ed = EDITION, fa = {}, b = {}) => [...new Set([...(typeof r.needs === 'function' ? r.needs(fa, b) : (r.needs || [])), ...(EXTRA_NEEDS[r.id] || [])])].filter(k => fieldInEd(k, ed));

const blank = v => v === '' || v === undefined || v === null || (typeof v === 'number' && Number.isNaN(v));
const clean = o => { const r = {}; for (const k of Object.keys(o || {})) { const v = o[k]; r[k] = blank(v) ? null : v; } return r; };
const sum = (arr, key) => arr.some(a => a[key] == null) ? null : arr.reduce((s, a) => s + a[key], 0);

export function derive(fas, b0) {
  const b = clean(b0); b.storiesAboveGradePlane = b.storiesAboveGradePlane_b ?? null;
  const g = (...gs) => fas.filter(f => gs.includes(f.group));
  b.combinedF1Sf = sum(g('F-1'), 'areaSf');
  b.combinedMSf = sum(g('M'), 'areaSf');
  b.combinedS1Sf = sum(g('S-1'), 'areaSf');
  b.combinedBOccupantLoad = sum(g('B'), 'occupantLoad');
  b.combinedMOccupantLoad = sum(g('M'), 'occupantLoad');
  // 903.2.1.7: need at least two A-1..A-4 fire areas that share exit components
  const a14 = g('A-1', 'A-2', 'A-3', 'A-4');
  if (a14.some(f => f.sharesExitComponents == null)) b.sharedExitOccupantLoad = a14.length >= 2 ? null : false;
  else { const sh = a14.filter(f => f.sharesExitComponents === true); b.sharedExitOccupantLoad = sh.length < 2 ? false : (sum(sh, 'occupantLoad') == null ? null : sum(sh, 'occupantLoad') >= 300); }
  b.allF2 = fas.length && fas.every(f => f.group === 'F-2') ? true : (fas.some(f => f.group && f.group !== 'F-2') ? false : null);
  for (const k of Object.keys(FIELDS)) if (FIELDS[k].scope === 'b' && !(k in b)) b[k] = null;
  return b;
}

const val = (fa, b, k) => (FIELDS[k] && FIELDS[k].scope === 'b') ? (k === 'storiesAboveGradePlane_b' ? b.storiesAboveGradePlane : b[k]) : fa[k];

function evalRule(r, fa, b, ed) {
  const conds = (r.any || r.all).filter(x => inEd(x, ed));
  const res = conds.map(c => ({label: c.label, value: c.t(fa, b)}));
  const vals = res.map(x => x.value);
  let trig = r.all ? T.and(...vals) : T.or(...vals);
  if (r.when) { const w = r.when(fa, b); trig = T.and(w, trig); if (w === false) trig = false; }
  const exc = (r.exceptions || []).filter(e => inEd(e, ed)).map(e => ({n: e.n, text: e.text, effect: e.effect, state: e.t ? e.t(fa, b) : null}));
  const missing = neededFields(r, ed, fa, b).filter(k => val(fa, b, k) == null).map(k => k);
  let status;
  if (trig === false) status = 'NOT_TRIGGERED';
  else if (trig === null) status = 'UNRESOLVED';
  else {
    status = 'TRIGGERED';
    if (exc.some(e => e.effect === 'exempt' && e.state === true)) status = 'EXEMPT';
  }
  const pending = status === 'TRIGGERED' ? exc.filter(e => e.effect === 'exempt' && e.state === null).map(e => e.n) : [];
  return {status, conditions: res, exceptions: exc, pendingExceptions: pending, missing: status === 'NOT_TRIGGERED' ? [] : missing};
}

export function evaluate(input) {
  const errors = [];
  const ed = String(input.edition || EDITION);
  if (!EDITIONS.includes(ed)) return {edition: ed, source: null, errors: [`Edition "${ed}" is not loaded. Available: ${EDITIONS.join(', ')}`], results: [], summary: {sprinkler: {status: 'UNRESOLVED', triggered: [], unresolved: [], exempt: []}, alarm: {status: 'UNRESOLVED', triggered: [], unresolved: [], exempt: []}}, notEvaluated: NOT_EVALUATED, caveat: ''};
  const fas = (input.fireAreas || []).map((f, i) => { const o = clean(f); o.name = o.name || `Fire area ${i + 1}`; return o; });
  fas.forEach(f => { if (!f.group) errors.push(`${f.name}: occupancy group missing`); else if (!GROUPS.includes(f.group)) errors.push(`${f.name}: unknown group "${f.group}"`); });
  const florida = !!input.florida;
  const b = derive(fas, input.building || {});
  const results = [];
  for (const r of rulesFor(ed, florida)) {
    const rid = (r.idByEd && r.idByEd[ed]) || r.id;
    const building = r.groups === null;
    if (r.id === '903.2.1.7' && !fas.some(f => ['A-1', 'A-2', 'A-3', 'A-4'].includes(f.group))) continue;
    if (building) {
      const e = evalRule(r, {}, b, ed);
      results.push({id: rid, kind: r.kind, code: r.id.startsWith('NFPA') ? 'FFPC' : 'IBC', title: r.title, scope: r.scope, applies: 'Building', ...e});
      continue;
    }
    const targets = fas.filter(f => r.groups === 'any' ? !!f.group : r.groups.includes(f.group))
      .filter(f => !r.occs || occOf(f) == null || r.occs.includes(occOf(f)));
    for (const f of targets) {
      const e = evalRule(r, f, b, ed);
      results.push({id: rid, kind: r.kind, code: r.id.startsWith('NFPA') ? 'FFPC' : 'IBC', title: r.title, scope: r.scope, applies: f.name, group: f.group, ...e});
    }
  }
  const summary = {};
  for (const kind of florida ? ['sprinkler', 'alarm', 'standpipe', 'co'] : ['sprinkler', 'alarm']) {
    const rs = results.filter(x => x.kind === kind);
    const trig = rs.filter(x => x.status === 'TRIGGERED'), unr = rs.filter(x => x.status === 'UNRESOLVED');
    summary[kind] = {status: trig.length ? 'REQUIRED' : unr.length ? 'UNRESOLVED' : 'NOT_REQUIRED_BY_THESE_SECTIONS',
      triggered: trig.map(x => `${x.id} (${x.applies})`), unresolved: unr.map(x => `${x.id} (${x.applies})`), exempt: rs.filter(x => x.status === 'EXEMPT').map(x => `${x.id} (${x.applies})`)};
  }
  return {edition: ed, florida, ffpcEdition: florida ? FFPC_EDITION[ed] : null, ffpcNote: florida ? FFPC_NOTE : null, source: SOURCES[ed] + (florida ? '; ' + FFPC_EDITION[ed] + ', Florida amendments included' : ''), errors, results, summary, notEvaluated: florida ? [...NOT_EVALUATED, CO_NOT_EVALUATED] : NOT_EVALUATED,
    caveat: 'A "not required" result applies only to Sections 903.2 and 907.2' + (florida ? ', the FFPC sections and the CO sections' : '') + ' as listed; other code sections, the IFC and local amendments can still require systems. Unknown inputs are never treated as zero or "no".'};
}

// Questions the UI should ask for a given set of fire areas.
export function questions(fireAreas, ed = EDITION, florida = false, building = {}) {
  const b = clean(building);
  const fas = fireAreas.filter(f => f.group);
  const faKeys = new Map(), bKeys = new Set();
  for (const r of rulesFor(ed, florida)) {
    if (r.groups === null) { if (r.id === '903.2.1.7' && !fas.some(f => ['A-1','A-2','A-3','A-4'].includes(f.group))) continue; neededFields(r, ed, {}, b).forEach(k => FIELDS[k].scope === 'b' ? bKeys.add(k) : null); continue; }
    fas.forEach((f, i) => { if (r.groups === 'any' || r.groups.includes(f.group)) neededFields(r, ed, clean(f), b).forEach(k => { if (FIELDS[k].scope === 'b') bKeys.add(k); else { if (!faKeys.has(i)) faKeys.set(i, new Set()); faKeys.get(i).add(k); } }); });
  }
  // keys needed by building rules that read fire-area fields are handled by derive()
  return {fireArea: [...faKeys].map(([i, s]) => ({index: i, keys: [...s].filter(k => k !== 'group')})), building: [...bKeys]};
}

export const EXAMPLE_INPUT = {
  edition: '2021',
  building: {storiesAboveGradePlane_b: 2, storiesInclBasements: 2, sprinkler9033: false, sprinkler9033any: false, waterflowNotification: false, highestOccupiedFloorFt: 24, highestOL30FloorFt: 14, highRiseException: 'none'},
  fireAreas: [{name: 'Restaurant', group: 'A-2', areaSf: 4200, occupantLoad: 140, onExitDischargeLevel: true, occupantLoadAboveBelowExit: 0},
    {name: 'Offices (2nd floor)', group: 'B', areaSf: 8000, occupantLoad: 80, onExitDischargeLevel: false, occupantLoadAboveBelowExit: 80}]
};
