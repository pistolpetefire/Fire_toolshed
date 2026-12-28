// FFPC layer: expected results typed from the Florida amendment files and NFPA 1 / NFPA 101 2021 and 2024 text (NFPA LiNK, 12/26/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, questions} from './core.mjs';
const run = (edition, fireAreas, building = {}) => evaluate({edition, florida: true, fireAreas, building});
const st = (out, id) => { const r = out.results.find(x => x.id === id); return r ? r.status : 'ABSENT'; };
const NEW = {ffpcExisting: false, ffpcOneTwoFamily: false, ffpcLocalOrdinance: false, ffpcDetachedOpenParking: false};
const garage = (o = {}) => ({group: 'S-2', parkingType: 'open', areaSf: 30000, ffpcPrivateResGarage: false, ffpcCarport: false, ...o});

test('Florida off: no FFPC results and no standpipe summary', () => {
  const o = evaluate({edition: '2024', fireAreas: [garage()], building: {storiesAboveGradePlane_b: 3}});
  assert.equal(o.results.filter(r => r.code === 'FFPC').length, 0);
  assert.equal(o.summary.standpipe, undefined);
});
test('9th Edition: a 30,000 sq ft open garage needs sprinklers and Class I standpipes (IBC 903.2.10 does not trigger)', () => {
  const o = run('2024', [garage()], {...NEW, storiesAboveGradePlane_b: 1});
  assert.equal(st(o, '903.2.10'), 'NOT_TRIGGERED');
  assert.equal(st(o, 'NFPA 101 42.8.3.5.1'), 'TRIGGERED');
  assert.equal(st(o, 'NFPA 101 42.8.3.5.2'), 'TRIGGERED');
  assert.equal(o.summary.standpipe.status, 'REQUIRED');
  assert.match(o.ffpcEdition, /9th Edition/);
});
test('9th Edition parking exemptions: private residential garage up to 1,000 sq ft, carport', () => {
  assert.equal(st(run('2024', [garage({areaSf: 900, ffpcPrivateResGarage: true})], NEW), 'NFPA 101 42.8.3.5.1'), 'EXEMPT');
  assert.equal(st(run('2024', [garage({ffpcCarport: true})], NEW), 'NFPA 101 42.8.3.5.2'), 'EXEMPT');
  assert.equal(st(run('2024', [garage({ffpcCarport: null})], NEW), 'NFPA 101 42.8.3.5.1'), 'TRIGGERED'); // pending exception, still required
});
test('NFPA 88A-2023 1.1.1 and 1.1.2 leave the same two structures out of its scope, so no AHJ review note remains', () => {
  const r = run('2024', [garage({ffpcCarport: true})], NEW).results.find(x => x.id === 'NFPA 101 42.8.3.5.1');
  assert.equal(r.status, 'EXEMPT');
  assert.equal(r.exceptions.filter(e => e.effect === 'review').length, 0);
  assert.match(r.exceptions.find(e => e.n === '42.8.3.5.3(1)').text, /88A-2023 1\.1\.1/);
  assert.match(r.exceptions.find(e => e.n === '42.8.3.5.3(2)').text, /88A-2023 1\.1\.2/);
});
test('8th Edition: no NFPA 101 parking rule; detached open garage 3 stories exempt from NFPA 1 13.3.2.4', () => {
  const o = run('2021', [garage()], {...NEW, storiesAboveGradePlane_b: 3, ffpcDetachedOpenParking: true});
  assert.equal(st(o, 'NFPA 101 42.8.3.5.1'), 'ABSENT');
  assert.equal(st(o, 'NFPA 1 13.3.2.4'), 'EXEMPT');
  assert.match(o.ffpcEdition, /8th Edition/);
});
test('9th Edition: the detached open garage exemption is gone, 3 stories triggers 13.3.2.4', () => {
  const o = run('2024', [garage()], {...NEW, storiesAboveGradePlane_b: 3, ffpcDetachedOpenParking: true});
  assert.equal(st(o, 'NFPA 1 13.3.2.4'), 'TRIGGERED');
  assert.equal(st(run('2024', [{group: 'B', occupantLoad: 50}], {...NEW, storiesAboveGradePlane_b: 2}), 'NFPA 1 13.3.2.4'), 'NOT_TRIGGERED');
});
test('FL 13.3.2.4.1 (9th): one- and two-family exempt unless a local ordinance', () => {
  const b = {...NEW, storiesAboveGradePlane_b: 3, ffpcOneTwoFamily: true};
  assert.equal(st(run('2024', [{group: 'R-3'}], b), 'NFPA 1 13.3.2.4'), 'EXEMPT');
  assert.equal(st(run('2024', [{group: 'R-3'}], {...b, ffpcLocalOrdinance: true}), 'NFPA 1 13.3.2.4'), 'TRIGGERED');
});
test('Assembly: new over 100 incl. bars and restaurants; existing over 300 without bars and restaurants', () => {
  const a = (use, ol) => ({group: 'A-2', ffpcAssemblyUse: use, occupantLoad: ol, areaSf: 2000, onExitDischargeLevel: true});
  for (const ed of ['2021', '2024']) {
    assert.equal(st(run(ed, [a('bar or restaurant', 100)], NEW), 'NFPA 101 12.3.5.1'), 'NOT_TRIGGERED');
    assert.equal(st(run(ed, [a('bar or restaurant', 101)], NEW), 'NFPA 101 12.3.5.1'), 'TRIGGERED');
    assert.equal(st(run(ed, [a('other assembly use', 400)], NEW), 'NFPA 101 12.3.5.1'), 'NOT_TRIGGERED');
    const E = {...NEW, ffpcExisting: true};
    assert.equal(st(run(ed, [a('dance hall, discotheque or nightclub', 300)], E), 'NFPA 101 13.3.5.1'), 'NOT_TRIGGERED');
    assert.equal(st(run(ed, [a('dance hall, discotheque or nightclub', 301)], E), 'NFPA 101 13.3.5.1'), 'TRIGGERED');
    assert.equal(st(run(ed, [a('bar or restaurant', 500)], E), 'NFPA 101 13.3.5.1'), 'NOT_TRIGGERED');
  }
});
test('9th Edition: existing educational over 100 needs voice alarm when the panel is replaced', () => {
  const E = {...NEW, ffpcExisting: true};
  assert.equal(st(run('2024', [{group: 'E', occupantLoad: 101}], {...E, ffpcFacuReplaced: true}), 'NFPA 101 15.3.4.3.1.2'), 'TRIGGERED');
  assert.equal(st(run('2024', [{group: 'E', occupantLoad: 100}], {...E, ffpcFacuReplaced: true}), 'NFPA 101 15.3.4.3.1.2'), 'NOT_TRIGGERED');
  assert.equal(st(run('2024', [{group: 'E', occupantLoad: 300}], {...E, ffpcFacuReplaced: false}), 'NFPA 101 15.3.4.3.1.2'), 'NOT_TRIGGERED');
  assert.equal(st(run('2021', [{group: 'E', occupantLoad: 300}], {...E, ffpcFacuReplaced: true}), 'NFPA 101 15.3.4.3.1.2'), 'ABSENT');
});
test('questions: FFPC fields only when Florida is on, and edition-specific fields only in their edition', () => {
  const fas = [{group: 'S-2'}];
  assert.ok(!questions(fas, '2024').building.includes('ffpcExisting'));
  const q24 = questions(fas, '2024', true), q21 = questions(fas, '2021', true);
  assert.ok(q24.building.includes('ffpcExisting'));
  assert.ok(q24.fireArea[0].keys.includes('ffpcCarport'));
  assert.ok(!q21.fireArea[0].keys.includes('ffpcCarport'));
  assert.ok(q21.building.includes('ffpcDetachedOpenParking') && !q24.building.includes('ffpcDetachedOpenParking'));
});
