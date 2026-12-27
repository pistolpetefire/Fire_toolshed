// NFPA 101 occupancy limits (Table A.7.6, same in 2021 and 2024) and the 7.7.2(1) discharge share.
// Expected values typed from NFPA 101 Table A.7.6 as read on NFPA LiNK, 12/27/2026, not from app output.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const L = createRequire(import.meta.url)('./assets/nfpa-limits.js');
const g = (id) => L.GROUPS.find((x) => x.id === id);
// [id, existing?, common yes/no, dead end yes/no, travel yes/no]  (yes = sprinklered)
const TABLE = [
  ['assembly', false, [20, 20], [20, 20], [250, 200]],
  ['educational', false, [100, 75], [50, 20], [200, 150]],
  ['day_care', false, [100, 75], [50, 20], [200, 150]],
  ['health_care', false, [100, null], [30, null], [200, null]],
  ['health_care', true, [Infinity, Infinity], [30, 30], [200, 150]],
  ['ambulatory', false, [100, 75], [50, 20], [200, 150]],
  ['ambulatory', true, [100, 75], [50, 50], [200, 150]],
  ['detention', false, [100, 50], [20, 20], [200, 150]],
  ['detention', true, [100, 50], [Infinity, Infinity], [200, 150]],
  ['residential', false, [50, 35], [50, 35], [325, 175]],
  ['residential', true, [50, 35], [50, 50], [325, 175]],
  ['mercantile', false, [100, 75], [50, 20], [250, 150]],
  ['mercantile', true, [100, 75], [50, 50], [250, 150]],
  ['business', false, [100, 75], [50, 20], [300, 200]],
  ['industrial', false, [100, 50], [50, 50], [250, 200]],
  ['industrial_special', false, [100, 50], [50, 50], [400, 300]],
  ['storage', false, [100, 50], [100, 50], [400, 200]],
  ['parking_open', false, [50, 50], [50, 50], [400, 300]],
  ['parking_enclosed', false, [50, 50], [50, 50], [200, 150]],
];
test('NFPA 101 limits match Table A.7.6, new and existing', () => {
  for (const [id, ex, cp, de, td] of TABLE) {
    const r = L.limits(g(id), ex);
    const tag = `${id}${ex ? ' existing' : ' new'}`;
    assert.deepEqual([r.common.yes, r.common.no], cp, tag + ' common path');
    assert.deepEqual([r.deadEnd.yes, r.deadEnd.no], de, tag + ' dead end');
    assert.deepEqual([r.travel.yes, r.travel.no], td, tag + ' travel');
  }
});
test('every group cites its chapter, no "simplified" wording', () => {
  for (const x of L.GROUPS) {
    assert.match(L.chapterCite(x, false), /NFPA 101/);
    assert.doesNotMatch(JSON.stringify(x) + L.chapterCite(x, true), /simplif/i);
  }
  assert.match(L.chapterCite(g('business'), true), /Chapter 39/);
  assert.match(L.chapterCite(g('residential'), false), /Chapter 28 and 30/);
});
test('7.7.2(1): 50% both editions; 2024 allows 75% with vestibules and a sprinklered discharge level', () => {
  assert.equal(L.dischargeShare({ edition: '2021', vestibules: true, dischargeSprinklered: true }).share, 0.5);
  assert.equal(L.dischargeShare({ edition: '2024', vestibules: true, dischargeSprinklered: false }).share, 0.5);
  assert.equal(L.dischargeShare({ edition: '2024', vestibules: false, dischargeSprinklered: true }).share, 0.5);
  const r = L.dischargeShare({ edition: '2024', vestibules: true, dischargeSprinklered: true });
  assert.equal(r.share, 0.75); assert.match(r.cite, /7\.7\.2\(1\)\(c\)/);
  assert.equal(L.dischargeShare({ edition: '2021', detention: true }).share, 1);
  // 4 required stairs: 2 may discharge inside at 50%, 3 at 75%
  assert.equal(L.dischargeCheck({ edition: '2021', requiredStairs: 4, insideStairs: 3 }).ok, false);
  assert.equal(L.dischargeCheck({ edition: '2024', vestibules: true, dischargeSprinklered: true, requiredStairs: 4, insideStairs: 3 }).ok, true);
  assert.equal(L.dischargeCheck({ edition: '2024', requiredStairs: 3, insideStairs: 2 }).allowed, 1);
  assert.equal(L.dischargeCheck({ edition: '2024' }).ok, null);
});

test('IBC path names both Florida Building Code editions (FBC 8th on IBC 2021, FBC 9th on IBC 2024)', () => {
  const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8')
  const app = fs.readFileSync(new URL('./assets/app.js', import.meta.url), 'utf8')
  assert.match(html, /serve both the FBC 9th Edition \(IBC 2024 base\) and the 8th Edition \(IBC 2021 base\)/)
  assert.match(app, /1020\.5 dead ends \(same values in FBC 8th and 9th Editions\)/)
})
