// DoD fire protection design analysis tracker, UFC 3-600-01. No AI, no network. Blank = unknown, never "no" or "done".
// Tracks that each required line states required vs. provided and a source. It does not check the engineering.
import {EDITION, SOURCE, LAST_CONFIRMED, BASES, FIELDS, ITEMS, LIFE_SAFETY, PACKAGE, EQUIV_REQUIRES, EQUIV_LABELS, APPROVER, NOT_EVALUATED} from './data.mjs';
import {evaluate as faEval} from '../dod-fire-alarm/core.mjs';
import {evaluate as mnsEval} from '../dod-mass-notification/core.mjs';
import {evaluate as siteEval} from '../dod-site-compliance/core.mjs';
export {EDITION, SOURCE, LAST_CONFIRMED, BASES, FIELDS, ITEMS, LIFE_SAFETY, PACKAGE, EQUIV_REQUIRES, EQUIV_LABELS, NOT_EVALUATED};
const tri = v => v === true || v === 'yes' ? true : v === false || v === 'no' ? false : null;
const any3 = a => a.includes(true) ? true : a.every(x => x === false) ? false : null;
const txt = v => (typeof v === 'string' ? v : '').trim();
const A = (x, b) => typeof x === 'object' && x !== null ? x[b] : x;

export function majorProject(i) {
  const t = any3([tri(i.addition), tri(i.half), tri(i.newFacility), tri(i.workOver5000), tri(i.hvacOver5000)]);
  return {status: t === true ? 'APPLIES' : t === false ? 'DOES_NOT_APPLY' : 'UNRESOLVED'};
}
// Re-run the linked tools from their saved inputs.
function linkedResults(i) {
  const L = i.linked || {}, out = {fa: null, mns: null, site: null, errors: []};
  if (L.fireAlarm && typeof L.fireAlarm === 'object') { try { const r = faEval(L.fireAlarm); if (r.errors && r.errors.length) out.errors.push('DoD Fire Alarm input: ' + r.errors[0]); else out.fa = r; } catch (e) { out.errors.push('DoD Fire Alarm input could not be evaluated.'); } }
  if (L.mns && typeof L.mns === 'object') { try { const r = mnsEval(L.mns); if (r.errors && r.errors.length) out.errors.push('DoD Mass Notification input: ' + r.errors[0]); else out.mns = r; } catch (e) { out.errors.push('DoD Mass Notification input could not be evaluated.'); } }
  if (L.site && typeof L.site === 'object') { try { const r = siteEval(L.site); if (r.errors && r.errors.length) out.errors.push('Site Compliance input: ' + r.errors[0]); else out.site = r; } catch (e) { out.errors.push('Site Compliance input could not be evaluated.'); } }
  return out;
}
function equivalencyRegister(i, basis) {
  const list = Array.isArray(i.equivalencies) ? i.equivalencies : [], issues = [];
  let approved = 0;
  list.forEach((e, n) => {
    const name = txt(e.title) || `Equivalency ${n + 1}`;
    const missing = EQUIV_REQUIRES.filter(k => e[k] !== true);
    const ap = tri(e.approved);
    if (missing.length) issues.push(`${name}: request is missing ${missing.map(k => EQUIV_LABELS[k].toLowerCase()).join(', ')}.`);
    if (ap !== true) issues.push(`${name}: approval by ${APPROVER[basis]} is not recorded.`);
    else if (!txt(e.approvedBy)) issues.push(`${name}: record who approved it.`);
    if (ap === true && !missing.length && txt(e.approvedBy)) approved++;
  });
  return {count: list.length, approved, issues};
}
export function evaluate(input = {}) {
  const i = input, basis = i.basis === 'ufc2026' ? 'ufc2026' : 'ufc2016';
  const out = {edition: EDITION, source: SOURCE, lastConfirmed: LAST_CONFIRMED, basis, basisLabel: BASES[basis].label, binding: BASES[basis].binding, basisNote: BASES[basis].note,
    errors: [], items: [], lifeSafety: [], package: [], crossChecks: [], notEvaluated: NOT_EVALUATED};
  const phase = i.phase === 'final' ? 'final' : 'initial';
  out.phase = phase;
  const reg = equivalencyRegister(i, basis); out.equivalencies = reg;
  const linked = linkedResults(i); linked.errors.forEach(e => out.errors.push(e));
  if (out.errors.length) return out;
  const major = majorProject(i), waived = tri(i.dfpeWaives);
  out.majorProject = major.status;
  out.required = major.status === 'APPLIES' ? (waived === true ? 'WAIVED' : 'REQUIRED') : major.status === 'DOES_NOT_APPLY' ? 'NOT_MAJOR' : 'UNRESOLVED';
  out.requiredDetail = out.required === 'REQUIRED' ? 'A Major Project: the design analysis and life safety plans must be provided (1-7), with a QFPE.'
    : out.required === 'WAIVED' ? 'A Major Project, but the DFPE directed that a project with little or no fire protection considerations may not need a design analysis or life safety plans (1-7 note). Keep the DFPE direction on file.'
    : out.required === 'NOT_MAJOR' ? 'None of the five Major Project tests is met. UFC 3-600-01 1-7 requires the design analysis for Major Projects; confirm with the DFPE what applies. For a facility under 5,000 sq ft the 2026 UFC says to consult the DFPE.'
    : 'Answer the Major Project questions. Unknown is never treated as no.';
  const suggestions = suggest(i, linked, reg, basis); out.suggestions = suggestions;
  // Design analysis items
  let n2016 = 0;
  for (const it of ITEMS) {
    const inBasis = basis === 'ufc2016' ? !!it.a : !!it.u;
    if (!inBasis) continue;
    const u = (i.items && i.items[it.k]) || {};
    const ref = basis === 'ufc2016' ? `UFC 3-600-01 (2016, C6) 1-7, item ${it.a}` : `UFS 3-600-01 2-1.1, bullet ${it.u}`;
    const row = {key: it.k, title: it.t, label: basis === 'ufc2016' ? it.a + '.' : it.u + '.', text: it.text, ref, links: it.links, req: txt(u.req), prov: txt(u.prov), note: txt(u.note), equiv: u.equiv === true, flags: [], suggestion: suggestions[it.k] || null};
    n2016++;
    const gate = it.gate ? tri(i[it.gate]) : true;
    if (it.gate && gate === false) { row.status = 'NA'; row.flags.push('Not applicable: the project facts say this line does not apply.'); }
    else if (it.gate && gate === null) { row.status = 'UNRESOLVED'; row.flags.push('Answer the project fact that switches this line on or off.'); }
    else if (u.na === true) {
      if (txt(u.naReason)) { row.status = 'NA'; row.flags.push('Not applicable: ' + txt(u.naReason)); }
      else { row.status = 'INCOMPLETE'; row.flags.push('Marked not applicable: give the reason.'); }
    } else {
      const missing = []; if (!row.req) missing.push('required'); if (!row.prov) missing.push('provided');
      row.status = missing.length ? 'INCOMPLETE' : 'COMPLETE';
      if (missing.length) row.flags.push('State what is ' + missing.join(' and ') + '.');
      if (row.equiv && reg.approved === 0) { row.status = 'INCOMPLETE'; row.flags.push('Provided through an equivalency, but no approved equivalency is in the register.'); }
    }
    out.items.push(row);
  }
  // Life safety plans
  for (const l of LIFE_SAFETY) {
    const u = (i.ls && i.ls[l.k]) || {};
    const gated = l.k === 'ls6' ? tri(i.hazmat) : true;
    const row = {key: l.k, title: l.t, text: l.text, note: txt(u.note), flags: []};
    if (l.k === 'ls6' && gated === false) { row.status = 'NA'; row.flags.push('Not applicable: no hazardous materials reported.'); }
    else if (l.k === 'ls6' && gated === null) { row.status = 'UNRESOLVED'; row.flags.push('Answer the hazardous materials question.'); }
    else { const d = tri(u.done); row.status = d === true ? 'COMPLETE' : 'INCOMPLETE'; if (d !== true) row.flags.push('Not confirmed on the life safety plans.'); }
    out.lifeSafety.push(row);
  }
  // Submittal package
  for (const p of PACKAGE) {
    if (p.only && p.only !== basis) continue;
    const u = (i.pkg && i.pkg[p.k]) || {};
    const row = {key: p.k, title: p.t, ref: p.refs[basis] || p.refs.ufc2016, text: A(p.text, basis), note: txt(u.note), flags: [], phase: p.phase, suggestion: suggestions[p.k] || null};
    const gate = p.gate ? tri(i[p.gate]) : true;
    if (p.gate && gate === false) { row.status = 'NA'; row.flags.push('Not applicable: the project is not outside the United States.'); }
    else if (p.gate && gate === null) { row.status = 'UNRESOLVED'; row.flags.push('Answer whether the project is outside the United States.'); }
    else if (p.phase === 'final' && phase !== 'final') { row.status = 'LATER'; row.flags.push('Due with the final design submission.'); }
    else { row.status = u.state === 'done' ? 'COMPLETE' : u.state === 'progress' ? 'INPROGRESS' : 'INCOMPLETE'; if (u.state !== 'done') row.flags.push(u.state === 'progress' ? 'In progress.' : 'Not started.'); }
    out.package.push(row);
  }
  if (basis === 'ufc2026' && tri(i.outsideUS) !== false) out.package.push({key: 'pHostInfo', title: 'Host Nation code compliance certification', ref: 'UFC 3-600-01 (2016, C6) 1-7, Host Nation', text: 'The 2016 UFC required a Host Nation certification for projects outside the United States. The 2026 sources read (change summary and UFS) do not say whether it carries forward. Check the live UFC and the contract.', status: 'UNRESOLVED', flags: ['Confirm in the live UFC.'], phase: 'both', note: ''});
  // Cross checks
  const X = out.crossChecks, xc = (level, text) => X.push({level, text});
  if (!BASES[basis].binding) xc('info', 'The 2026 item list is in the UFS, which is For Information Only. It binds only where the contract includes it. The UFC itself requires the analysis to address the project fire protection requirements.');
  if (out.required === 'REQUIRED' || out.required === 'UNRESOLVED') {
    const q = tri(i.qfpeEngaged);
    if (major.status === 'APPLIES' && q === false) xc('error', 'Major Projects require a QFPE for design, construction and testing (1-7).');
    else if (major.status === 'APPLIES' && q === null) xc('warn', 'Confirm a QFPE is engaged. Major Projects require one (1-7).');
    if (phase === 'final' && !txt(i.qfpeName)) xc('warn', 'Final design analysis and life safety plans are signed and sealed by the QFPE. Name the QFPE.');
  }
  if (tri(i.perfBased) === true) {
    if (tri(i.perfAuthorized) !== true) xc('error', 'Performance-based fire safety design is only permitted when the CFPE authorizes it, and a QFPE must perform it. Authorization is not recorded.');
    else xc('info', 'Performance-based design is authorized. A QFPE must perform it. ' + (basis === 'ufc2016' ? 'It may not eliminate NFPA 101 exiting or sprinklers required by DoD criteria, and is considered only for existing facilities where prescriptive criteria are not feasible or for new facilities with no prescriptive criteria (1-10).' : 'It must follow the SFPE Engineering Guide (change summary 2-5).'));
  }
  if (tri(i.exemptions) === true) xc('info', 'Exemptions go to the Service Signature Authority and follow MIL-STD-3007. A request needs justification, hazard analysis, cost comparison and alternatives considered. Lack of funds is not justification (1-9). Call approved exemptions out on the code compliance summary sheet.');
  if (reg.count) reg.issues.forEach(t => xc('warn', t));
  if (linked.fa && linked.mns) {
    const faMns = tri((i.linked.fireAlarm || {}).mnsRequired), mv = linked.mns.mnsRequiredValue;
    if (faMns !== null && mv !== null && faMns !== mv) xc('error', `The DoD Fire Alarm input says mass notification is ${faMns ? 'required' : 'not required'}, but the DoD Mass Notification tool says ${mv ? 'required' : 'not required'}. Fix one of them.`);
    else if (faMns === null && mv !== null) xc('info', `The DoD Fire Alarm input leaves mass notification unknown. The DoD Mass Notification tool says ${mv ? 'required' : 'not required'}: enter that there.`);
  }
  if (linked.site) { if (linked.site.summary.fail) xc('error', `Site Compliance review: ${linked.site.summary.fail} rule${linked.site.summary.fail === 1 ? '' : 's'} not met on the site plan sheet.`); else if (!linked.site.readiness.ready) xc('warn', `Site Compliance review has ${linked.site.readiness.blockers.length} open item${linked.site.readiness.blockers.length === 1 ? '' : 's'}.`); }
  if (linked.fa && linked.fa.summary.unresolved) xc('warn', `${linked.fa.summary.unresolved} DoD Fire Alarm provisions still need facts, so the fire alarm lines are not final.`);
  // Readiness for the chosen submission
  const blockers = [];
  const live = [...out.items, ...out.lifeSafety, ...out.package.filter(p => p.status !== 'LATER')];
  if (out.required === 'UNRESOLVED') blockers.push('Major Project status is unresolved.');
  for (const r of live) { if (r.status === 'INCOMPLETE' || r.status === 'UNRESOLVED' || r.status === 'INPROGRESS') blockers.push(`${r.label ? r.label + ' ' : ''}${r.title}: ${r.flags[0] || r.status}`); }
  X.filter(x => x.level === 'error').forEach(x => blockers.push(x.text));
  if (reg.issues.length) reg.issues.forEach(t => blockers.push(t));
  out.readiness = {phase, required: out.required, ready: out.required !== 'REQUIRED' ? null : blockers.length === 0, blockers};
  const c = {complete: 0, incomplete: 0, na: 0, unresolved: 0};
  for (const r of [...out.items, ...out.lifeSafety]) { if (r.status === 'COMPLETE') c.complete++; else if (r.status === 'NA') c.na++; else if (r.status === 'UNRESOLVED') c.unresolved++; else c.incomplete++; }
  out.summary = c;
  out.caveat = 'Tracks that each design analysis line states required vs. provided with a source. It does not check the engineering and is not a compliance determination. Unknown inputs are never treated as no or done. ' + LAST_CONFIRMED;
  return out;
}
function suggest(i, linked, reg, basis) {
  const s = {};
  if (linked.fa) {
    const ap = linked.fa.provisions.filter(p => p.status === 'APPLIES').map(p => `${p.section} ${p.title}`);
    const body = `DoD Fire Alarm tool (${linked.fa.edition}): ${ap.length} provisions apply.` + (ap.length ? '\n' + ap.join('\n') : '');
    s.alarm = body; s.detection = body;
  }
  if (linked.mns) {
    const m = `UFC 4-010-01 Standard 21 (DoD Mass Notification tool): mass notification ${linked.mns.answer === 'REQUIRED' ? 'REQUIRED' : linked.mns.answer === 'NOT_REQUIRED' ? 'not required' : 'unresolved'}.`;
    s.alarm = s.alarm ? m + '\n' + s.alarm : m; s.security = m;
  }
  if (linked.site) { const t = linked.site.summary, rd = linked.site.readiness; s.pSite = `Site Compliance review of ${linked.site.sheet.scaleText ? 'a sheet at ' + linked.site.sheet.scaleText : 'the sheet'}: ${t.pass} rules pass, ${t.fail} not met, ${t.open} open; ${t.itemsComplete} of the site plan items confirmed, ${t.itemsOpen} open. ${rd.ready ? 'No open items.' : rd.blockers.length + ' open item' + (rd.blockers.length === 1 ? '' : 's') + '.'}`; }
  if (reg.count) s.equiv = `${reg.count} equivalenc${reg.count === 1 ? 'y' : 'ies'} in the register, ${reg.approved} approved with a complete request (approval by ${APPROVER[basis]}).`;
  return s;
}
const csv = v => { const t = String(v ?? '').replace(/\r?\n/g, ' | '); return /[",]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
export function toCsv(r) {
  const rows = [['Section', 'Ref', 'Item', 'Status', 'Required', 'Provided', 'Note']];
  r.items.forEach(x => rows.push(['Design analysis', x.ref, `${x.label} ${x.title}`, x.status, x.req, x.prov, [x.note, ...x.flags].filter(Boolean).join(' ')]));
  r.lifeSafety.forEach(x => rows.push(['Life safety plans', '', x.title, x.status, '', '', [x.note, ...x.flags].filter(Boolean).join(' ')]));
  r.package.forEach(x => rows.push(['Submittal package', x.ref, x.title, x.status, '', '', [x.note, ...x.flags].filter(Boolean).join(' ')]));
  return rows.map(a => a.map(csv).join(',')).join('\n');
}
export const EXAMPLE_INPUT = {basis: 'ufc2016', projectName: 'Example barracks addition', location: 'Example installation', service: 'Army', phase: 'initial', delivery: 'dbb', qfpeName: 'Example QFPE, PE', dfpeName: 'Example DFPE', qfpeEngaged: true, outsideUS: false, integrated: false, hazmat: false, perfBased: false, exemptions: false,
  addition: true, half: false, newFacility: false, workOver5000: true, hvacOver5000: false, dfpeWaives: false,
  items: {codes: {req: 'IBC and NFPA 101 editions named in the contract', prov: 'Listed on the code summary sheet'}, bldg: {req: 'Type IIB, 3 stories', prov: 'Type IIB, 3 stories, sprinklered'}, finish: {na: true, naReason: 'Example only'}},
  ls: {ls1: {done: true}}, pkg: {pDA: {state: 'progress'}}, equivalencies: [], linked: {}};
