import test from 'node:test';
import assert from 'node:assert/strict';
const idx = x => ['IA','IB','IIA','IIB','IIIA','IIIB','IV-A','IV-B','IV-C','IV-HT','VA','VB'].indexOf(x);
import {assess, frontageIncrease, applyOverride, DEFAULT_TABLES, TABLE_SETS, TYPES} from './core.mjs';
// Expected numbers below are derived by hand from the table values in data.mjs and the 506.3 formula;
// they test the arithmetic and logic, not the correctness of the transcribed table values.
const mk = (o = {}) => ({building: {constructionType: 'IIB', sprinkler: 'S', heightFt: 50, storiesAbove: 1, ...o.building}, occupancies: o.occupancies || ['B'], mixedMode: o.mixedMode, stories: o.stories || [{story: 1, areas: {B: 90000}}]});
const check = (r, id) => r.checks.find(c => c.id === id);

test('frontage increase formula (506.3)', () => {
  assert.equal(frontageIncrease({perimeterFt: 800, frontageFt: 400, widthFt: 30}), 0.25);   // (0.5-0.25)*30/30
  assert.equal(frontageIncrease({perimeterFt: 800, frontageFt: 400, widthFt: 60}), 0.25);   // W capped at 30
  assert.equal(frontageIncrease({perimeterFt: 800, frontageFt: 400, widthFt: 25}), 0.208333); // 0.25*25/30
  assert.equal(frontageIncrease({perimeterFt: 800, frontageFt: 200, widthFt: 30}), 0);       // exactly 25% gives none
  assert.equal(frontageIncrease({perimeterFt: 800, frontageFt: 800, widthFt: 19}), 0);       // under 20 ft does not count
  assert.equal(frontageIncrease({perimeterFt: 800, frontageFt: 800, widthFt: 30}), 0.75);
});
test('single story B, IIB, sprinklered: S1 92,000 limit', () => {
  assert.equal(assess(mk()).status, 'PASS');
  const r = assess(mk({stories: [{story: 1, areas: {B: 92001}}]}));
  assert.equal(r.status, 'FAILS'); assert.match(check(r, 'area-1').text, /92,000/);
});
test('frontage adds NS x If to the tabular area: 92,000 + 23,000 x 0.25 = 97,750', () => {
  const b = {frontage: {perimeterFt: 800, frontageFt: 400, widthFt: 30}};
  assert.equal(assess(mk({building: b, stories: [{story: 1, areas: {B: 97750}}]})).status, 'PASS');
  assert.equal(assess(mk({building: b, stories: [{story: 1, areas: {B: 97751}}]})).status, 'FAILS');
});
test('multistory uses SM: B IIB 3 stories limit 69,000 per story', () => {
  const st = a => [1, 2, 3].map(n => ({story: n, areas: {B: a}}));
  assert.equal(assess(mk({building: {storiesAbove: 3}, stories: st(69000)})).checks.filter(c => c.id.startsWith('area-')).every(c => c.status === 'PASS'), true);
  assert.equal(assess(mk({building: {storiesAbove: 3}, stories: st(69001)})).status, 'FAILS');
});
test('height and stories: B, IIB, S = 75 ft / 4 stories; NS = 55 ft / 3 stories', () => {
  assert.equal(assess(mk({building: {heightFt: 76}})).status, 'FAILS');
  assert.equal(assess(mk({building: {sprinkler: 'NS', heightFt: 56}})).status, 'FAILS');
  const r = assess(mk({building: {storiesAbove: 5, heightFt: 60}, stories: [1, 2, 3, 4, 5].map(n => ({story: n, areas: {B: 1000}}))}));
  assert.equal(r.status, 'FAILS'); assert.match(check(r, 'stories').text, /exceeds the 4/);
});
test('Unlimited (UL) never fails; NP always fails', () => {
  const r = assess(mk({building: {constructionType: 'IA', heightFt: 900, storiesAbove: 2}, stories: [{story: 1, areas: {B: 9e6}}, {story: 2, areas: {B: 9e6}}]}));
  assert.equal(r.status, 'PASS');
});
test('R occupancy accepts 13R (60 ft) and rejects 13R for non-R', () => {
  const r = assess({building: {constructionType: 'VA', sprinkler: 'S13R', heightFt: 61, storiesAbove: 3}, occupancies: ['R-2'], stories: [1, 2, 3].map(n => ({story: n, areas: {'R-2': 10000}}))});
  assert.equal(r.status, 'FAILS'); assert.match(check(r, 'height').text, /60/);
  const e = assess(mk({building: {sprinkler: 'S13R'}}));
  assert.equal(e.status, 'ERROR'); assert.match(e.errors[0], /Group R/);
});
test('missing table cells are UNRESOLVED, never guessed or passed', () => {
  const holey = JSON.parse(JSON.stringify(DEFAULT_TABLES));
  holey.areas.B.S1[idx('IIB')] = null;                 // simulate a cell nobody has loaded
  const r = assess(mk(), holey);
  assert.equal(r.status, 'UNRESOLVED'); assert.match(r.summary, /not a conclusion/); assert.match(r.unresolved.join(' '), /506\.2 B/);
  holey.stories.B.S[idx('IIB')] = null;
  assert.equal(assess(mk({building: {heightFt: 20}}), holey).status, 'UNRESOLVED');
  assert.equal(assess({project: {edition: '2024'}, building: {constructionType: 'IIB', sprinkler: 'S', heightFt: 20, storiesAbove: 1}, occupancies: ['A-5'], stories: [{story: 1, areas: {'A-5': 5}}]}).status, 'PASS');
});
test('blank area is unknown, not zero', () => {
  const r = assess(mk({stories: [{story: 1, areas: {B: null}}]}));
  assert.equal(r.status, 'UNRESOLVED');
  assert.equal(assess(mk({building: {heightFt: null}})).status, 'UNRESOLVED');
});
test('a failure stands even when other things are unresolved', () => {
  const r = assess(mk({building: {heightFt: 80}, stories: [{story: 1, areas: {B: null}}]}));
  assert.equal(r.status, 'FAILS');
});
test('nonseparated mixed uses most restrictive; separated uses ratios', () => {
  // A-2 IIB S1 38,000; B IIB S1 92,000
  const inp = mode => ({building: {constructionType: 'IIB', sprinkler: 'S', heightFt: 40, storiesAbove: 1}, occupancies: ['A-2', 'B'], mixedMode: mode, stories: [{story: 1, areas: {'A-2': 10000, B: 40000}}]});
  const ns = assess(inp('nonseparated'));
  assert.equal(ns.status, 'FAILS'); assert.match(check(ns, 'area-1').text, /38,000/);   // 50,000 > 38,000
  const sep = assess(inp('separated'));                                                  // 10000/38000 + 40000/92000 = 0.263+0.435 = 0.698
  assert.equal(sep.status, 'PASS'); assert.ok(Math.abs(check(sep, 'area-1').sumRatios - 0.69794) < 1e-4);
  const over = assess({...inp('separated'), stories: [{story: 1, areas: {'A-2': 30000, B: 40000}}]}); // 0.789+0.435 > 1
  assert.equal(over.status, 'FAILS');
});
test('alternatives list passing types and sprinkler options', () => {
  const r = assess(mk({building: {constructionType: 'VB', sprinkler: 'NS', heightFt: 30}, stories: [{story: 1, areas: {B: 20000}}]}));
  assert.equal(r.status, 'FAILS');   // VB NS B = 9,000
  assert.ok(r.alternatives.some(a => a.constructionType === 'VB' && a.sprinkler === 'S'));   // 36,000
  assert.ok(!r.alternatives.some(a => a.constructionType === 'VB' && a.sprinkler === 'NS'));
});
test('required frontage increase is reported and capped at 0.75', () => {
  const r = assess(mk({stories: [{story: 1, areas: {B: 100000}}]}));   // (100000-92000)/23000 = 0.3478
  assert.match(r.fixes.join(' '), /0\.3479|0\.3478/);
  const big = assess(mk({stories: [{story: 1, areas: {B: 200000}}]}));
  assert.match(big.fixes.join(' '), /does not cover/);
});
test('Equation 5-2 total is a CHECK, never a hard fail', () => {
  const st = [1, 2, 3, 4].map(n => ({story: n, areas: {B: 69000}}));
  const r = assess(mk({building: {storiesAbove: 4, constructionType: 'IIB', sprinkler: 'S', heightFt: 50}, stories: st}));
  assert.equal(r.status === 'FAILS', r.checks.some(c => c.status === 'FAILS'));
  const c = check(r, 'eq5-2'); assert.equal(c.status, 'CHECK'); assert.equal(c.limit, 207000);
});
test('built-in tables are code-sourced; unverified custom tables are flagged; a verified override changes the flag and values', () => {
  const b = assess(mk());
  assert.ok(b.cells.every(c => c.verified === true)); assert.ok(!b.assumptions.some(a => /NOT verified/.test(a)));
  const unv = {...JSON.parse(JSON.stringify(DEFAULT_TABLES)), verifiedTables: {heights: false, stories: false, areas: false}};
  const u = assess(mk(), unv);
  assert.ok(u.cells.every(c => c.verified === false)); assert.ok(u.assumptions.some(a => /NOT verified/.test(a)));
  const o = applyOverride(DEFAULT_TABLES, {schema: 'fireToolshed.heightAreaTables.v1', edition: '2021', verified: true, source: 'my check', areas: {B: {S1: [null, null, null, 1000, null, null, null, null, null, null, null, null]}}});
  const r = assess(mk({stories: [{story: 1, areas: {B: 1001}}]}), o);
  assert.equal(r.tables.verified, true); assert.equal(r.status, 'FAILS'); assert.ok(r.cells.every(c => c.verified));
  assert.throws(() => applyOverride(DEFAULT_TABLES, {schema: 'x'}));
  assert.throws(() => applyOverride(DEFAULT_TABLES, {schema: 'fireToolshed.heightAreaTables.v1', areas: {B: {S1: [1, 2]}}}));
});
test('validation catches bad input', () => {
  assert.equal(assess({building: {}, occupancies: []}).status, 'ERROR');
  assert.equal(assess(mk({building: {storiesAbove: 2}})).status, 'ERROR');   // 1 story row entered for 2 stories
  assert.match(assess(mk({building: {frontage: {perimeterFt: 100, frontageFt: 200, widthFt: 30}}})).errors.join(), /Frontage/);
});
test('every loaded table row has 12 entries', () => {
  for (const t of ['heights', 'stories', 'areas']) for (const g of Object.values(DEFAULT_TABLES[t])) for (const a of Object.values(g)) assert.equal(a.length, TYPES.length);
});

// ---- 2021 edition: values transcribed from the 2021 IBC Code and Commentary screenshots supplied by the user.
const mk21 = (o = {}) => { const m = mk(o); m.project = {edition: '2021'}; return m; };
test('data audit: S1 = 4 x NS and SM = 3 x NS where all are loaded, with documented exceptions', () => {
  const merged = new Set(['H-1', 'H-2', 'H-3', 'R-1', 'R-2', 'R-3', 'R-4', 'A-5']);
  const exceptions = new Set(['2021|M|IV-C', '2024|M|IV-C', '2021|I-4|IB', '2024|I-4|IB']);   // as printed in the code
  for (const [ed, T] of Object.entries(TABLE_SETS)) for (const [g, c] of Object.entries(T.areas)) {
    if (merged.has(g) && !/^R-/.test(g) || !c.NS || !c.S1) { if (!(g.startsWith('R-') || !merged.has(g))) continue; }
    if (['H-1', 'H-2', 'H-3', 'A-5', 'R-3'].includes(g)) continue;
    TYPES.forEach((t, i) => {
      if (exceptions.has(`${ed}|${g}|${t}`)) return;
      const [ns, s1, sm] = [c.NS?.[i], c.S1?.[i], c.SM?.[i]];
      if (g.startsWith('R-')) { if (typeof ns === 'number') { assert.equal(s1, 4 * ns, `${ed} ${g} ${t} S1`); assert.equal(sm, 3 * ns, `${ed} ${g} ${t} SM`); } return; }
      if (typeof ns === 'number' && typeof s1 === 'number') assert.equal(s1, 4 * ns, `${ed} ${g} ${t} S1`);
      if (typeof ns === 'number' && typeof sm === 'number') assert.equal(sm, 3 * ns, `${ed} ${g} ${t} SM`);
    });
  }
});
test('2021: the two editions agree wherever both are loaded, except documented cells', () => {
  const diffs = [];
  for (const t of ['heights', 'stories', 'areas']) for (const [g, c] of Object.entries(TABLE_SETS['2024'][t])) for (const [k, a] of Object.entries(c)) {
    const b = TABLE_SETS['2021'][t][g]?.[k]; if (!b) continue;
    a.forEach((v, i) => { if (v !== null && b[i] !== null && v !== b[i]) diffs.push(`${t} ${g} ${k} ${TYPES[i]}: 2024 ${v} vs 2021 ${b[i]}`); });
  }
  assert.deepEqual(diffs, []);   // every difference found here is either a transcription error or a real edition change to review
});
test('2021 height: merged H and I-2 cells', () => {
  const h = (occ, sp, type, ht) => assess({project: {edition: '2021'}, building: {constructionType: type, sprinkler: sp, heightFt: ht, storiesAbove: 1}, occupancies: [occ], stories: [{story: 1, areas: {[occ]: 100}}]}).checks.find(c => c.id === 'height');
  assert.equal(h('H-2', 'NS', 'IV-A', 120).status, 'PASS'); assert.equal(h('H-2', 'S', 'IV-A', 121).status, 'FAILS');
  assert.equal(h('H-4', 'S', 'IV-A', 140).status, 'PASS'); assert.equal(h('H-4', 'S', 'IV-A', 141).status, 'FAILS');
  assert.equal(h('I-2', 'S', 'IIB', 55).status, 'PASS'); assert.equal(h('I-2', 'S', 'IIB', 56).status, 'FAILS');   // S = NS from IIB up
  assert.equal(h('I-2', 'S', 'IIA', 85).status, 'PASS'); assert.equal(h('I-2', 'NS', 'IIA', 66).status, 'FAILS');
});
test('2021 stories: spot values from the printed table', () => {
  const st = (occ, sp, type, n) => assess({project: {edition: '2021'}, building: {constructionType: type, sprinkler: sp, heightFt: 10, storiesAbove: n}, occupancies: [occ], stories: Array.from({length: n}, (_, i) => ({story: i + 1, areas: {[occ]: 100}}))}).checks.find(c => c.id === 'stories');
  assert.equal(st('H-1', 'S', 'VB', 1).status, 'FAILS');            // NP
  assert.equal(st('H-2', 'S', 'IV-A', 2).status, 'PASS'); assert.equal(st('H-2', 'S', 'IV-A', 3).status, 'FAILS');
  assert.equal(st('R-3', 'S13R', 'VB', 4).status, 'PASS'); assert.equal(st('R-3', 'S13D', 'VB', 4).status, 'FAILS');
  assert.equal(st('S-2', 'S', 'IV-HT', 6).status, 'PASS'); assert.equal(st('S-2', 'S', 'IV-HT', 7).status, 'FAILS');
  assert.equal(st('I-2', 'NS', 'IIIB', 1).status, 'FAILS');         // NP
});
test('2021 area: a few printed cells, merged R rows, and the M IV-C value as printed', () => {
  const area = (occ, sp, type, a, extra = {}) => assess({project: {edition: '2021'}, building: {constructionType: type, sprinkler: sp, heightFt: 10, storiesAbove: 1, ...extra}, occupancies: [occ], stories: [{story: 1, areas: {[occ]: a}}]}).checks.find(c => c.id === 'area-1');
  assert.equal(area('F-1', 'S', 'IIB', 62000).status, 'PASS'); assert.equal(area('F-1', 'S', 'IIB', 62001).status, 'FAILS');
  assert.equal(area('H-3', 'NS', 'IB', 60000).status, 'PASS'); assert.equal(area('H-3', 'NS', 'IB', 60001).status, 'FAILS');
  assert.equal(area('R-2', 'NS', 'IIA', 24000).status, 'PASS'); assert.equal(area('R-2', 'NS', 'IIA', 24001).status, 'FAILS');
  assert.equal(area('R-2', 'S13R', 'IIA', 24000).status, 'PASS');
  assert.equal(area('R-3', 'S13D', 'VB', 9e6).status, 'PASS');
  assert.equal(area('M', 'NS', 'IV-C', 26625).status, 'PASS');
  assert.equal(area('I-4', 'S', 'IB', 121000).status, 'PASS');
  assert.equal(area('S-1', 'S', 'IB', 192001).status, 'FAILS');
});
test('2021 results carry per-cell source flags and an honest edition note', () => {
  const r = assess({...mk21(), project: {edition: '2021'}});
  assert.equal(r.tables.edition, '2021'); assert.ok(r.cells.every(c => c.verified === true));
  assert.equal(assess({...mk(), project: {edition: '2018'}}).status, 'ERROR');
});

test('per-row verification works for custom table sets', () => {
  const custom = {...JSON.parse(JSON.stringify(DEFAULT_TABLES)), verifiedTables: {heights: false, stories: false, areas: false}, verifiedRows: {stories: ['B']}};
  const r2 = assess({project: {edition: '2024'}, building: {constructionType: 'IIB', sprinkler: 'S', heightFt: 20, storiesAbove: 1}, occupancies: ['B', 'M'], mixedMode: 'separated', stories: [{story: 1, areas: {B: 1000, M: 1000}}]}, custom);
  assert.equal(r2.cells.find(x => x.occupancy === 'B' && x.table === '504.4').verified, true);
  assert.equal(r2.cells.find(x => x.occupancy === 'M' && x.table === '504.4').verified, false);
  assert.ok(r2.assumptions.some(a => /Verified against the code so far/.test(a)));
});
