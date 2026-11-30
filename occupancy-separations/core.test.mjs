import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, EXAMPLE_INPUT, TABLE_508_4, GROUPS, groupOf, groupsFromRooms} from './core.mjs';
import {TABLE_508_4 as HTABLE} from '../h-occupancy-requirements/core.mjs';
const P = (r, id) => r.provisions.find(p => p.id === id);
const pair = (r, a, b) => r.pairs.find(p => (p.a === a && p.b === b) || (p.a === b && p.b === a));
const base = (g, o = {}) => ({edition: '2024', sprinklered: true, groupsComplete: true, ...Object.fromEntries(g.map(x => ['g_' + x, true])), ...o});
test('no edition: nothing evaluated', () => assert.equal(evaluate({}).provisions.length, 0));
test('bad edition or number rejected', () => { assert.ok(evaluate({edition: '2018'}).errors.length); assert.ok(evaluate(base(['B'], {storyAreaSqft: -1})).errors.length); });
test('Table 508.4 is symmetric (checks the transcription against itself)', () => {
  for (const r of Object.keys(TABLE_508_4)) for (const c of Object.keys(TABLE_508_4)) assert.deepEqual(TABLE_508_4[r][c], TABLE_508_4[c][r], `${r}/${c}`);
});
test('Table 508.4 H rows agree with the Group H tool table (independent transcription)', () => {
  const map = {AE: 'occAE', I134: 'occI134', I2: 'occI2', R: 'occR', F2S2U: 'occF2S2U', BFMS1: 'occBFMS1'}, hmap = {H1: 'H-1', H2: 'H-2', H34: 'H-3/H-4', H5: 'H-5'};
  for (const [h, hk] of Object.entries(hmap)) for (const [c, ck] of Object.entries(map)) assert.deepEqual(TABLE_508_4[h][c], HTABLE[hk][ck], `${h}/${c}`);
});
test('spot checks against the book: A with B 1 hour sprinklered, 2 not; A with E none; B with M none', () => {
  assert.equal(pair(evaluate(base(['A', 'B'])), 'A', 'B').required, 1);
  assert.equal(pair(evaluate(base(['A', 'B'], {sprinklered: false})), 'A', 'B').required, 2);
  assert.equal(pair(evaluate(base(['A', 'E'])), 'A', 'E').required, 'N');
  assert.equal(pair(evaluate(base(['B', 'M'])), 'B', 'M').required, 'N');
});
test('not permitted cells: I-2 with B not sprinklered, R with I-1 not sprinklered, H-1 with anything', () => {
  assert.equal(pair(evaluate(base(['I-2', 'B'], {sprinklered: false})), 'I-2', 'B').required, 'NP');
  assert.equal(pair(evaluate(base(['R', 'I-1'], {sprinklered: false})), 'R', 'I-1').required, 'NP');
  assert.equal(pair(evaluate(base(['H-1', 'B'])), 'H-1', 'B').required, 'NP');
  assert.ok(P(evaluate(base(['I-2', 'B'], {sprinklered: false})), 'sep-508-4').finding.includes('not permitted'));
});
test('sprinkler answer unknown: pair result unknown, never guessed', () => { const r = evaluate(base(['A', 'B'], {sprinklered: null})); assert.equal(pair(r, 'A', 'B').required, null); assert.equal(P(r, 'sep-508-4').status, 'UNRESOLVED'); });
test('H-3 with H-4 is a different classification: table value stands (1 hour S, not permitted NS)', () => {
  assert.equal(pair(evaluate(base(['H-3', 'H-4'])), 'H-3', 'H-4').required, 1);
  assert.equal(pair(evaluate(base(['H-3', 'H-4'], {sprinklered: false})), 'H-3', 'H-4').required, 'NP');
  assert.ok(pair(evaluate(base(['H-3', 'H-4'])), 'H-3', 'H-4').notes.some(n => n.startsWith('Note d')));
});
test('group list not confirmed complete: unresolved, not a single-occupancy answer', () => {
  const r = evaluate({edition: '2024', sprinklered: true, 'g_B': true}); assert.equal(P(r, 'sep-508-1').status, 'UNRESOLVED'); assert.equal(P(r, 'sep-508-4').status, 'UNRESOLVED');
  const s = evaluate(base(['B'])); assert.equal(P(s, 'sep-508-1').status, 'DOES_NOT_APPLY'); assert.equal(P(s, 'sep-508-4').status, 'DOES_NOT_APPLY');
});
test('accessory option: 10 percent of the story', () => {
  const b = base(['B', 'A'], {mainGroup: 'B', storyAreaSqft: 10000});
  assert.equal(P(evaluate({...b, accessoryAreaSqft: 1000}), 'sep-508-2').exceptions[0].state, 'MET');
  const o = P(evaluate({...b, accessoryAreaSqft: 1001}), 'sep-508-2'); assert.equal(o.exceptions[0].state, 'NOT_MET'); assert.ok(o.finding.includes('Not an accessory'));
  assert.equal(P(evaluate({...b}), 'sep-508-2').exceptions[0].state, 'UNKNOWN');
  assert.ok(P(evaluate(base(['B', 'A'])), 'sep-508-2').finding.includes('main occupancy'));
});
test('nonseparated option still separates H-2 to H-5', () => { const f = P(evaluate(base(['B', 'H-3'])), 'sep-508-3').finding; assert.ok(f.includes('H-3')); assert.equal(P(evaluate(base(['B', 'A'])), 'sep-508-3').finding, undefined); });
test('occupancy text from a room schedule maps to groups', () => {
  assert.equal(groupOf('A-3'), 'A'); assert.equal(groupOf('Group R-2'), 'R'); assert.equal(groupOf('S-1'), 'S-1'); assert.equal(groupOf('I-2'), 'I-2'); assert.equal(groupOf('H3'), 'H-3'); assert.equal(groupOf('Office'), null);
  const g = groupsFromRooms([{name: 'a', occupancy: 'B', roomAreaSqft: 100}, {name: 'b', occupancy: 'B', roomAreaSqft: 50}, {name: 'c', occupancy: 'A-2', roomAreaSqft: 20}, {name: 'd', occupancy: 'junk'}]);
  assert.deepEqual(g.area, {B: 150, A: 20}); assert.deepEqual(g.unmatched, ['d']);
});
test('every group maps to a table row', () => { for (const [g, tg] of GROUPS) assert.ok(TABLE_508_4[tg], g); });

test('default is no separation: B with A and S-1 forces nothing; separated option is only an option', () => {
  const r = evaluate(base(['B', 'A', 'S-1']));
  assert.equal(P(r, 'sep-required').status, 'DOES_NOT_APPLY'); assert.ok(P(r, 'sep-required').detail.startsWith('No.'));
  assert.equal(P(r, 'sep-508-3').status, 'OPTION'); assert.equal(P(r, 'sep-508-4').status, 'OPTION'); assert.equal(r.provisions[0].id, 'sep-required'); assert.equal(r.provisions.at(-2).id, 'sep-508-4');
});
test('forced separations: Group H-2 to H-5 and H-1; dwelling units flagged to Section 420', () => {
  assert.equal(P(evaluate(base(['B', 'H-3'])), 'sep-required').status, 'APPLIES');
  assert.ok(P(evaluate(base(['B', 'H-3'])), 'sep-required').finding.includes('B / H-3'));
  assert.equal(P(evaluate(base(['B', 'H-1'])), 'sep-required').status, 'APPLIES');
  assert.equal(P(evaluate(base(['B', 'R'])), 'sep-required').status, 'APPLIES');
  assert.ok(P(evaluate(base(['B', 'R'])), 'sep-required').finding.includes('Section 420'));
});
test('a not-permitted pair is only a finding under the separated option, never a violation of the default path', () => {
  const r = evaluate(base(['I-2', 'B'], {sprinklered: false})); assert.equal(P(r, 'sep-required').status, 'DOES_NOT_APPLY');
  assert.ok(P(r, 'sep-508-4').finding.includes('If you choose the separated option'));
});
