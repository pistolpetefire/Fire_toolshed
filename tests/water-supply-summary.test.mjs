// Complete Water Supply Summary v1.0.0: saved chain, greater-of (not the sum), discharge never the hydrant residual.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT } from './helpers.mjs'

const require = createRequire(import.meta.url)
const S = require('../water-supply-summary/assets/summary.js')
const E = require('../hydrant-loop-sizer/assets/hls-engine.js')
const Tanks = require('../fire-tank-sizer/assets/tank-options.js')

function memory(seed) {
  const store = new Map(Object.entries(seed || {}))
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  }
}

const SPEC = {
  basis: 'dod', edition: 'c6', projectName: 'Spec loop', address: 'Ramp', preparedBy: 'Lee',
  ps: 68.3, pr: 61.2, qf: 1250, qreq: 2500, nHyd: 2, qh: 1250, loopLen: 2000, sources: 1,
  placement: 'far', material: 'custom', breakMode: '50', supplySize: 12, loopSize: 12,
  custom: { c: 140, rating: 150, ids: { 6: 6, 8: 8, 10: 10, 12: 12, 16: 16 } },
}

test('summary v1.0.0: discharge is the sprinkler capture; governing flow is the greater, not the sum', () => {
  const storage = memory({
    'fireToolshed.project.v1': JSON.stringify({ projectName: 'Hangar', facility: 'Site A' }),
    'fireToolshed.sprinklerHandoff.v1': JSON.stringify({ flowGpm: 750, pressurePsi: 95, durationMin: 60, framework: 'nfpa13' }),
    'fireToolshed.fireFlowHandoff.v1': JSON.stringify({ flowGpm: 1500, residualPsi: 20, durationMin: 120, totalGallons: 180000, codeBasis: 'nfpa1', edition: '2021' }),
    'firePumpSizer.v1': JSON.stringify({ projectName: 'Hangar', systemFlow: '1500', systemPressure: '20', ratedGPM: '1500', ratedPSI: '110', ufcMode: true }),
  })
  const model = S.load(storage)
  assert.equal(model.discharge.psi, 95)
  assert.match(model.discharge.source, /Sprinkler System Estimator capture/)
  assert.match(model.discharge.notes.join(' '), /hydrant residual/)
  assert.equal(model.governing.flowGpm, 1500)
  assert.equal(model.governing.sumGpm, 2250)
  assert.equal(model.governing.gallons, 180000)
  assert.equal(model.governing.dischargePsi, 95)
  assert.equal(S.nfpa1Cite('2021'), 'NFPA 1-2021 §18.4.5.3 and §18.4.5.4')
  assert.equal(S.nfpa1Cite('2024'), 'NFPA 1-2024 §18.4.4')
  const steps = S.trace(model).map((r) => r.step)
  assert.ok(steps.includes('Greater of the two demands'))
  assert.match(S.trace(model).find((r) => r.step === 'Fire Flow').basis, /NFPA 1-2021 §18\.4\.5\.3/)
  const html = S.buildHtml(model, '<div id="logo">LOGO</div>')
  assert.match(html, /id="logo"/)
  assert.match(html, /Final results at a glance/)
  assert.match(html, /How we got here/)
  assert.match(html, /helpModal/)
  assert.match(html, /Pump curve vs discharge demand/)
  assert.match(html, /Demand comparison — greater of, not the sum/)
  assert.match(html, /95 psi/)
  assert.doesNotMatch(html, /20 psi discharge/)
  assert.match(html, /the sum, [\d,]+ gpm, is not used/)
})

test('summary v1.0.0: an empty browser flags every step that has not been run', () => {
  const model = S.load(memory({}))
  const bad = S.audit(model).filter((r) => r.state !== 'ok')
  for (const label of ['Project', 'Saved test', 'Capture', 'Rating', 'Discharge demand', 'Saved project', 'Volume']) {
    assert.ok(bad.some((r) => r.label === label), label)
  }
  assert.equal(model.discharge.psi, null)
  assert.equal(model.governing.flowGpm, null)
  assert.equal(model.governing.sumGpm, null)
  const html = S.buildHtml(model, '')
  assert.match(html, /Missing or not yet run/)
  assert.match(html, /Fire Pump Sizer has no saved rating/)
  assert.match(html, /What this summary cannot show/)
  assert.match(html, /Service Line Sizer/)
})

test('summary v1.0.0: tank shell uses flow × duration plus allowances, and the saved prefab is the selection', () => {
  // 1000 gpm × 90 min = 90,000 gal. +5% safety = 94,500. Unusable 5% → 94,500 / 0.95 = 99,473.68 → 99,474.
  const math = S.tankMath({ flowGpm: 1000, durationMin: 90, framework: 'nfpa', unusablePct: 5 })
  assert.equal(math.baseGal, 90000)
  assert.equal(math.safetyPct, 5)
  assert.equal(math.requiredShellGal, 99474)
  const catalog = Tanks.buildPrefabCatalog()
  const pick = catalog.find((t) => t.computedGal >= 99474)
  assert.ok(pick, 'catalog has a tank at least as large as the shell')
  const storage = memory({
    'fireTankSizer.v1': JSON.stringify({
      projectName: 'Tank job', facility: 'Yard', preparedBy: 'Ada', date: '2026-11-24',
      flowGpm: 1000, durationMin: 90, framework: 'nfpa', unusablePct: 5,
      selectedId: pick.id, padBeyondFt: 2, padThicknessIn: 12, nfpaEdition: '2024',
    }),
  })
  const model = S.load(storage, { tanks: Tanks })
  assert.equal(model.tankMath.requiredShellGal, 99474)
  assert.equal(model.tankPick.diaFt, pick.diaFt)
  assert.equal(model.tankPick.htFt, pick.htFt)
  assert.equal(model.tankPick.gal, pick.computedGal)
  assert.equal(model.tankPick.pad.padDiaFt, Math.round((pick.diaFt + 4) * 10) / 10)
  assert.match(S.trace(model).find((r) => r.step === 'Fire Tank Sizer').basis, /NFPA 22-2023/)
  assert.match(S.trace(model).find((r) => r.step === 'Fire Tank Sizer').basis, /NFPA 1-2024 §18\.4\.4/)
  assert.match(S.buildHtml(model, ''), new RegExp('⌀ ' + pick.diaFt + ' ft'))
})

test('summary v1.0.0: a saved hydrant loop reports main size, velocity, and a schematic', () => {
  const storage = memory({ 'hydrantLoopSizer.v1': JSON.stringify(SPEC) })
  const model = S.load(storage, { engine: E })
  assert.equal(model.loopReport.ran, true)
  assert.equal(model.loopReport.resultSize, 8)
  assert.match(model.loopReport.velocities.join(' '), /8 in\./)
  assert.match(model.loopReport.velocities.join(' '), /fps/)
  assert.match(model.loopReport.diagram, /<svg/)
  assert.match(model.loopReport.basis, /DoD/)
  const html = S.buildHtml(model, '')
  assert.match(html, /Smallest passing main 8 in\./)
  assert.match(html, /<svg/)
  assert.match(html, /Site map or schematic/)
})

test('summary v1.0.0: the page, help, and version tag ship together', () => {
  const html = readFileSync(join(ROOT, 'water-supply-summary/index.html'), 'utf8')
  const js = readFileSync(join(ROOT, 'water-supply-summary/assets/summary.js'), 'utf8')
  const readme = readFileSync(join(ROOT, 'water-supply-summary/README.md'), 'utf8')
  const hub = readFileSync(join(ROOT, 'water-supply/index.html'), 'utf8')
  assert.match(js, /VERSION = "1\.0\.0"/)
  assert.match(html, /assets\/summary\.js\?v=1\.0\.0/)
  assert.match(html, /hls-engine\.js\?v=1\.0\.0/)
  assert.match(readme, /\*\*1\.0\.0\*\*/)
  assert.match(readme, /greater/)
  assert.match(readme, /AI&P \+ Benham/)
  assert.match(hub, /water-supply-summary\//)
  assert.match(hub, /Complete Water Supply Summary/)
  assert.match(js, /helpTitle/)
  assert.match(js, /btnPrint/)
})

test('summary supply check: PASS/FAIL from flow test, elevation, margin, and pump curve', () => {
  const storage = memory({
    'fireToolshed.flowTestHandoff.v1': JSON.stringify({ staticPressure: 68, residualPressure: 52, flowAtResidual: 1200 }),
    'fireToolshed.supplyBasis.v1': JSON.stringify({ testElevFt: 100, riserElevFt: 100, marginPct: 10, leadInLossPsi: '' }),
    'fireToolshed.sprinklerHandoff.v1': JSON.stringify({ flowGpm: 970, pressurePsi: 71.3, durationMin: 90 }),
    'firePumpSizer.v1': JSON.stringify({ ratedGPM: '1000', ratedPSI: '60', churnPSIIn: '75' }),
  })
  const m = S.load(storage)
  assert.equal(m.supply.sprinkler.status, 'FAIL')
  assert.equal(m.supply.pump.status, 'PASS') // ~59 psi pump + ~51 psi supply vs 71.3
  assert.ok(m.supply.pump.dischargePsi > 71.3)
  assert.equal(S.pumpNetAt({ ratedGPM: 1000, ratedPSI: 60, churnPSIIn: 75 }, 1500), 39)
  assert.equal(S.pumpNetAt({ ratedGPM: 1000, ratedPSI: 60 }, 1600), null)
  const rows = S.audit(m)
  assert.ok(rows.some((r) => r.step === 'Supply check' && r.label.startsWith('Sprinkler') && r.state === 'missing'))
  assert.match(S.buildHtml(m, ''), /Supply check/)
})

test('summary supply check: no saved flow test is unresolved, not a pass', () => {
  const m = S.load(memory({ 'fireToolshed.sprinklerHandoff.v1': JSON.stringify({ flowGpm: 500, pressurePsi: 60, durationMin: 60 }) }))
  assert.equal(m.supply.sprinkler, null)
  assert.match(m.supply.reason, /flow test/)
})

test('summary supply check: pump is NOT_NEEDED when the hydrant supply alone covers the demand', () => {
  const m = S.load(memory({
    'fireToolshed.flowTestHandoff.v1': JSON.stringify({ staticPressure: 167, residualPressure: 155, flowAtResidual: 2500 }),
    'fireToolshed.supplyBasis.v1': JSON.stringify({ testElevFt: 25, riserElevFt: 25, marginPct: 10 }),
    'fireToolshed.sprinklerHandoff.v1': JSON.stringify({ flowGpm: 2485.15, pressurePsi: 128.96, durationMin: 120 }),
    'firePumpSizer.v1': JSON.stringify({ ratedGPM: '1500', ratedPSI: '110' }),
  }))
  assert.equal(m.supply.sprinkler.status, 'PASS')
  assert.equal(m.supply.pump.status, 'NOT_NEEDED')
  assert.ok(S.audit(m).filter((r) => r.step === 'Supply check').every((r) => r.label === 'Elevation entered' || r.state === 'ok'))
})

test('summary: lead-in loss from the saved Service Line Sizer result is deducted, and the lead-in size is shown', () => {
  const base = {
    'fireToolshed.flowTestHandoff.v1': JSON.stringify({ staticPressure: 167, residualPressure: 155, flowAtResidual: 2500 }),
    'fireToolshed.supplyBasis.v1': JSON.stringify({ testElevFt: 25, riserElevFt: 25, marginPct: 10 }),
    'fireToolshed.sprinklerHandoff.v1': JSON.stringify({ flowGpm: 2485.15, pressurePsi: 128.96, durationMin: 120 }),
  }
  const none = S.load(memory(base))
  assert.equal(none.supply.sprinkler.leadInLossPsi, null)
  const withSl = S.load(memory({ ...base, 'fireToolshed.serviceLineHandoff.v1': JSON.stringify({ leadInIn: 12, riserIn: 12, bfpIn: 12, leadFps: 5.7, riserFps: 5.7, leadFrictionPsi: 1.2, riserFrictionPsi: 0.3, bfpLossPsi: 8, valveLossPsi: 3, lossExElevationPsi: 12.5, leadLengthFt: 100, status: 'estimate' }) }))
  assert.equal(withSl.supply.sprinkler.leadInLossPsi, 12.5)
  assert.ok(Math.abs(withSl.supply.sprinkler.marginPsi - (none.supply.sprinkler.marginPsi - 12.5)) < 0.11)
  assert.match(S.buildHtml(withSl, ''), /Lead-in 12 in\./)
  assert.match(S.buildHtml(withSl, ''), /Service Line Sizer \(lead-in and riser friction/)
})

const KEYSTONE_SPR = {
  source: 'third-party-calc', frameworkLabel: 'Third-party hydraulic calc (Viking vCalc)', flowGpm: 2485.15, pressurePsi: 128.96, durationMin: 120,
  flowTest: { staticPsi: 167, residualPsi: 155, flowGpm: 2500 }, supplyAssessment: { marginPct: 10 },
}

test('summary: a vCalc import carries its own flow test, margin, and source label into the supply check', () => {
  const m = S.load(memory({ 'fireToolshed.sprinklerHandoff.v1': JSON.stringify(KEYSTONE_SPR) }))
  assert.equal(m.supply.sprinkler.status, 'PASS')
  assert.equal(m.supply.sprinkler.marginPct, 10)
  assert.match(m.supply.testSource, /imported calc report/)
  assert.match(m.discharge.source, /Viking vCalc.*Sprinkler Calc Import/)
  assert.doesNotMatch(m.discharge.source, /Sprinkler System Estimator/)
  assert.match(m.sprinklerBasis, /Viking vCalc/)
  assert.doesNotMatch(m.sprinklerBasis, /^NFPA 13$/)
})

test('summary: a saved Flow Test Report still wins over the test printed in the calc', () => {
  const m = S.load(memory({
    'fireToolshed.sprinklerHandoff.v1': JSON.stringify(KEYSTONE_SPR),
    'fireToolshed.flowTestHandoff.v1': JSON.stringify({ staticPressure: 80, residualPressure: 60, flowAtResidual: 2500 }),
  }))
  assert.equal(m.supply.testSource, 'Flow Test Report')
  assert.equal(m.supply.sprinkler.testStatic ?? 80, 80)
})

test('summary: two tanks are stated as a count with the total gallons, and the pad is per tank', () => {
  const m = S.load(memory({
    'fireToolshed.tankHandoff.v1': JSON.stringify({ flowGpm: 2485, durationMin: 120, baseGal: 298218, requiredShellGal: 329609, safetyPct: 5,
      tank: { id: 'pf-107', gal: 167513, diaFt: 36, htFt: 22, style: 'bolted-reservoir' }, pad: { beyondFt: 2, thicknessIn: 12, padDiaFt: 40, padCuYd: 46.5 }, numTanks: 2 }),
  }))
  assert.equal(m.tankPick.count, 2)
  const html = S.buildHtml(m, '')
  assert.match(html, /2 × bolted-reservoir/)
  assert.match(html, /335,026 gal total/)
  assert.match(html, /per tank/)
})

test('summary: a saved loop with no result reads as not run, never as a size', () => {
  const m = S.load(memory({ 'hydrantLoopSizer.v1': JSON.stringify({ basis: 'dod', edition: 'c6', loopSize: 12, supplySize: 12 }) }), { engine: E })
  assert.match(S.buildHtml(m, ''), /Not run \(saved inputs only\)/)
  assert.doesNotMatch(S.buildHtml(m, ''), /12 in\. saved/)
})
