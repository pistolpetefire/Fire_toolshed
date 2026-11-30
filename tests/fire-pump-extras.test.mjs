import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const X = createRequire(import.meta.url)('../fire-pump-sizer/assets/pump-extras.js')

test('jockey: blank inputs are UNRESOLVED; leakage over one sprinkler fails', () => {
  assert.equal(X.jockey({}).status, 'UNRESOLVED')
  const a = X.jockey({ leakageGpm: 3, kFactor: 5.6, minSprinklerPsi: 7, firePumpChurnPsi: 140, staticSuctionPsi: 50 })
  assert.equal(a.status, 'PASS'); assert.equal(a.oneSprinklerGpm, 14.8); assert.equal(a.settings.systemMaxPsi, 190)
  assert.equal(X.jockey({ leakageGpm: 20, kFactor: 5.6, minSprinklerPsi: 7 }).status, 'FAIL')
})

test('testing: nozzles to reach 150% and meter range', () => {
  const t = X.testing({ ratedGpm: 1500, nozzleIn: 1.75, nozzlePsi: 45 })
  assert.equal(t.q150, 2250); assert.ok(Math.abs(t.perNozzleGpm - 29.83 * 0.97 * 1.75 * 1.75 * Math.sqrt(45)) < 0.1)
  assert.equal(t.nozzles, Math.ceil(2250 / (29.83 * 0.97 * 3.0625 * Math.sqrt(45))))
  assert.equal(X.testing({ ratedGpm: 1500, meterMaxGpm: 2000 }).status, 'FAIL')
  assert.equal(X.testing({ ratedGpm: 1500, meterMaxGpm: 2500 }).status, 'PASS')
  assert.equal(X.testing({ ratedGpm: 1500 }).status, 'UNRESOLVED')
})

test('npsh: sea level 60F flooded suction; lift and elevation reduce it', () => {
  const base = { siteElevFt: 0, waterTempF: 60, staticHeadFt: 10, suctionLossPsi: 1, npshrFt: 20 }
  const a = X.npsh(base)
  assert.equal(a.atmosphericFt, 33.9); assert.equal(a.vaporFt, 0.59); assert.equal(a.npshaFt, 41); assert.equal(a.status, 'PASS')
  assert.equal(X.npsh({ ...base, npshrFt: 40 }).status, 'FAIL')
  const hi = X.npsh({ ...base, siteElevFt: 5000 }); assert.ok(hi.npshaFt < a.npshaFt - 5)
  assert.ok(X.npsh({ ...base, staticHeadFt: -5 }).notes.some((n) => /lift/.test(n)))
  assert.equal(X.npsh({ ...base, npshrFt: '' }).status, 'UNRESOLVED')
  assert.equal(X.npsh({ siteElevFt: 0 }).status, 'UNRESOLVED')
})
