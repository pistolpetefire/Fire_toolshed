import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, majorProject, toCsv, EXAMPLE_INPUT, ITEMS, LIFE_SAFETY, PACKAGE} from './core.mjs';
import {EXAMPLE_INPUT as FA_EX} from '../dod-fire-alarm/core.mjs';
import {EXAMPLE_INPUT as MNS_EX} from '../dod-mass-notification/core.mjs';
const ex = (o = {}) => ({...EXAMPLE_INPUT, ...o});
const item = (r, k) => r.items.find(x => x.key === k);
test('2016 list has 23 items a to w; 2026 UFS list has 22', () => {
  assert.equal(ITEMS.filter(i => i.a).length, 23); assert.equal(ITEMS.filter(i => i.u).length, 22);
  assert.deepEqual(ITEMS.filter(i => i.a && !i.u).map(i => i.a), ['v', 'w']); assert.deepEqual(ITEMS.filter(i => !i.a && i.u).map(i => i.k), ['hazmat']);
  assert.equal(evaluate(ex()).items.length, 23); assert.equal(evaluate(ex({basis: 'ufc2026'})).items.length, 22);
  assert.equal(LIFE_SAFETY.length, 7);
});
test('2016 is binding, 2026 list is advisory and says so', () => {
  assert.equal(evaluate(ex()).binding, true); const r = evaluate(ex({basis: 'ufc2026'})); assert.equal(r.binding, false);
  assert.ok(r.crossChecks.some(x => /For Information Only/.test(x.text)));
});
test('blank is unknown, never no', () => { const r = evaluate({}); assert.equal(r.required, 'UNRESOLVED'); assert.equal(r.readiness.ready, null); assert.equal(majorProject({}).status, 'UNRESOLVED'); });
test('Major Project: any yes is major; all no is not', () => {
  assert.equal(majorProject({newFacility: true}).status, 'APPLIES');
  assert.equal(majorProject({addition: false, half: false, newFacility: false, workOver5000: false, hvacOver5000: false}).status, 'DOES_NOT_APPLY');
  assert.equal(majorProject({addition: false, half: false, newFacility: false, workOver5000: false}).status, 'UNRESOLVED');
  assert.equal(evaluate(ex({addition: false, workOver5000: false})).required, 'NOT_MAJOR');
  assert.equal(evaluate(ex({dfpeWaives: true})).required, 'WAIVED');
});
test('lines switch on and off from project facts', () => {
  assert.equal(item(evaluate(ex({outsideUS: false})), 'hostNation').status, 'NA');
  assert.equal(item(evaluate(ex({outsideUS: true})), 'hostNation').status, 'INCOMPLETE');
  assert.equal(item(evaluate(ex({outsideUS: null})), 'hostNation').status, 'UNRESOLVED');
  assert.equal(item(evaluate(ex({basis: 'ufc2026', hazmat: false})), 'hazmat').status, 'NA');
  assert.equal(item(evaluate(ex({basis: 'ufc2026', hazmat: null})), 'hazmat').status, 'UNRESOLVED');
  assert.equal(item(evaluate(ex()), 'hazmat'), undefined);
  assert.equal(item(evaluate(ex({integrated: true})), 'integrated').status, 'INCOMPLETE');
});
test('a line is complete only with required and provided; N/A needs a reason', () => {
  const r = evaluate(ex()); assert.equal(item(r, 'codes').status, 'COMPLETE'); assert.equal(item(r, 'bldg').status, 'COMPLETE'); assert.equal(item(r, 'occ').status, 'INCOMPLETE');
  assert.equal(item(r, 'finish').status, 'NA');
  assert.equal(item(evaluate(ex({items: {finish: {na: true}}})), 'finish').status, 'INCOMPLETE');
  assert.equal(item(evaluate(ex({items: {codes: {req: 'x'}}})), 'codes').status, 'INCOMPLETE');
});
test('equivalency: line claiming one needs an approved, complete register entry', () => {
  const full = {title: 'Egress width', justification: true, hazardAnalysis: true, compensating: true, costFirst: true, costLife: true, criteriaUsed: true, approved: true, approvedBy: 'CFPE, 1 Dec'};
  const base = {items: {egress: {req: 'a', prov: 'b', equiv: true}}};
  assert.equal(item(evaluate(ex(base)), 'egress').status, 'INCOMPLETE');
  assert.equal(item(evaluate(ex({...base, equivalencies: [{...full, approved: null}]})), 'egress').status, 'INCOMPLETE');
  assert.equal(item(evaluate(ex({...base, equivalencies: [{...full, costLife: false}]})), 'egress').status, 'INCOMPLETE');
  const ok = evaluate(ex({...base, equivalencies: [full]})); assert.equal(item(ok, 'egress').status, 'COMPLETE'); assert.equal(ok.equivalencies.approved, 1); assert.equal(ok.equivalencies.issues.length, 0);
  assert.match(evaluate(ex({...base, basis: 'ufc2026', equivalencies: [{...full, approved: null}]})).equivalencies.issues[0], /AHJ in collaboration with the CFPE/);
});
test('QFPE and performance-based design checks', () => {
  assert.ok(evaluate(ex({qfpeEngaged: false})).crossChecks.some(x => x.level === 'error' && /QFPE/.test(x.text)));
  assert.ok(evaluate(ex({qfpeEngaged: null})).crossChecks.some(x => x.level === 'warn'));
  assert.ok(evaluate(ex({phase: 'final', qfpeName: ''})).crossChecks.some(x => /Name the QFPE/.test(x.text)));
  assert.ok(evaluate(ex({perfBased: true, perfAuthorized: null})).crossChecks.some(x => x.level === 'error' && /CFPE authorizes/.test(x.text)));
  assert.ok(!evaluate(ex({perfBased: true, perfAuthorized: true})).crossChecks.some(x => x.level === 'error'));
});
test('final-only package lines show as later on an initial submission', () => {
  const i = evaluate(ex()), f = evaluate(ex({phase: 'final'}));
  assert.equal(i.package.find(p => p.key === 'pSeal').status, 'LATER'); assert.equal(f.package.find(p => p.key === 'pSeal').status, 'INCOMPLETE');
  assert.equal(i.package.find(p => p.key === 'pHost').status, 'NA');
  assert.ok(f.readiness.blockers.some(b => /signed and sealed/.test(b)) && !i.readiness.blockers.some(b => /signed and sealed/.test(b)));
});
test('2016 and 2026 package text differ where the change summary says so', () => {
  const a = evaluate(ex()).package.find(p => p.key === 'pHyd').text, b = evaluate(ex({basis: 'ufc2026'})).package.find(p => p.key === 'pHyd').text;
  assert.match(a, /graph/); assert.match(b, /NFPA 291/);
  assert.equal(evaluate(ex({basis: 'ufc2026', outsideUS: true})).package.find(p => p.key === 'pHostInfo').status, 'UNRESOLVED');
  assert.equal(evaluate(ex({basis: 'ufc2026'})).package.find(p => p.key === 'pHostInfo'), undefined);
});
test('site plan checklist stays out of this app: one status line only', () => {
  const r = evaluate(ex()); assert.equal(r.package.filter(p => /site plan/i.test(p.title)).length, 1); assert.ok(r.notEvaluated.some(n => /Site Compliance/.test(n)));
});
test('linked DoD Fire Alarm and Mass Notification results are offered, never written as provided', () => {
  const r = evaluate(ex({linked: {fireAlarm: FA_EX, mns: MNS_EX}}));
  assert.ok(item(r, 'alarm').suggestion && /DoD Fire Alarm tool/.test(item(r, 'alarm').suggestion) && /Standard 21/.test(item(r, 'alarm').suggestion));
  assert.ok(/Standard 21/.test(item(r, 'security').suggestion)); assert.equal(item(r, 'alarm').prov, '');
});
test('mass notification mismatch between the two tools is an error', () => {
  const r = evaluate(ex({linked: {fireAlarm: {...FA_EX, mnsRequired: false}, mns: MNS_EX}}));
  assert.ok(r.crossChecks.some(x => x.level === 'error' && /Mass Notification tool says required/.test(x.text)));
  assert.ok(!evaluate(ex({linked: {fireAlarm: {...FA_EX, mnsRequired: true}, mns: MNS_EX}})).crossChecks.some(x => x.level === 'error'));
});
test('a fully completed project is ready for its submission', () => {
  const items = {}, ls = {}, pkg = {};
  for (const it of ITEMS) items[it.k] = {req: 'r', prov: 'p'};
  for (const l of LIFE_SAFETY) ls[l.k] = {done: true};
  for (const p of PACKAGE) pkg[p.k] = {state: 'done'};
  const r = evaluate(ex({items, ls, pkg})); assert.deepEqual(r.readiness.blockers, []); assert.equal(r.readiness.ready, true);
  assert.equal(evaluate(ex({items, ls, pkg, basis: 'ufc2026', hazmat: false})).readiness.ready, true);
});
test('bad linked input is an error, not a crash', () => assert.ok(evaluate(ex({linked: {mns: {persons: -1}}})).errors.length));
test('CSV has one row per line plus header, quoted safely', () => {
  const r = evaluate(ex({items: {codes: {req: 'a, "b"', prov: 'c'}}})); const rows = toCsv(r).split('\n');
  assert.equal(rows.length, 1 + r.items.length + r.lifeSafety.length + r.package.length); assert.ok(rows.some(x => x.includes('"a, ""b"""')));
});
test('not evaluated list is always present', () => assert.ok(evaluate({}).notEvaluated.length >= 5));
import {EXAMPLE_INPUT as SITE_EX} from '../dod-site-compliance/core.mjs';
test('a linked Site Compliance review is shown on the site plan line and its failures are errors', () => {
  const r = evaluate(ex({linked: {site: SITE_EX}})); const row = r.package.find(p => p.key === 'pSite');
  assert.match(row.suggestion, /Site Compliance review/); assert.ok(r.crossChecks.some(x => /Site Compliance review has \d+ open item/.test(x.text)));
  const bad = evaluate(ex({linked: {site: {...SITE_EX, measurements: [{id: 'a', rule: 'laneWidth', pts: 20}]}}}));
  assert.ok(bad.crossChecks.some(x => x.level === 'error' && /1 rule not met/.test(x.text))); assert.ok(bad.readiness.blockers.some(b => /not met/.test(b)));
  assert.equal(evaluate(ex()).package.find(p => p.key === 'pSite').suggestion, null);
  assert.ok(evaluate(ex({linked: {site: {grossSqft: -1}}})).errors.length);
});
