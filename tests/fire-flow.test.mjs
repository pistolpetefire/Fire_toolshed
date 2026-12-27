// Fire Flow Calculator v1.2.0 — NFPA 1 sprinkler reduction, floors, cap, duration, greater-of.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, serve } from './helpers.mjs'
import { withChrome } from './cdp.mjs'

const require = createRequire(import.meta.url)
const FF = require('../shared/nfpa1-fire-flow.js')

test('NFPA 1: Type II(000), 205,000 ft², sprinklered → 2,000 gpm at 20 psi for 2 h (240,000 gal); AHJ may modify', () => {
  const out = FF.requiredFireFlow({
    basis: 'nfpa1', edition: '2021', group: 'II(000)', area: 205000, sprinkler: 'throughout',
  })
  assert.equal(out.ok, true)
  assert.equal(out.tableGpm, 8000)
  assert.equal(out.tableHours, 4)
  assert.equal(out.tableSource, 'lookup')
  assert.equal(out.reducedGpm, 2000)
  assert.equal(out.gpm, 2000)
  assert.equal(out.hours, 2)
  assert.equal(out.residualPsi, 20)
  assert.equal(out.gallons, 240000)
  assert.equal(out.ahjMayModify, true)
  // NFPA 1-2021 18.4.5.3.2 (75%, 1,000 gpm), 18.4.5.3.3 (600 QR), 18.4.5.3.4 (2,000 gpm / 2 h), 18.4.5.4 (greater-of), read on NFPA LiNK
  assert.match(out.cite, /NFPA 1-2021 §18\.4\.5\.3\.2/)
  assert.match(out.cite, /§18\.4\.5\.3\.4 \(2,000 gpm for 2 hours\)/)
  assert.match(out.cite, /§18\.4\.5\.4/)
  assert.match(out.notes.join(' '), /AHJ may modify/)
  const y2024 = FF.requiredFireFlow({
    basis: 'florida', edition: '2024', group: 'IIB', area: 205000, sprinkler: '13',
  })
  assert.equal(y2024.gpm, 2000)
  assert.equal(y2024.hours, 2)
  assert.equal(y2024.gallons, 240000)
  assert.match(y2024.cite, /NFPA 1-2024 §18\.4\.4\.3\.2/)
  assert.match(y2024.cite, /§18\.4\.4\.4 \(greater of/)
  assert.equal(y2024.supply.supplyGpm, 2000)
  assert.equal(y2024.supply.supplyGal, 240000)
  assert.equal(y2024.supply.added, false)
  console.log('  II(000) 205,000 ft²: table 8,000 gpm / 4 h → 2,000 gpm @ 20 psi for 2 h = 240,000 gal')
})

test('Type V(000) 50,000 ft² uses the toolshed band table; a user-entered table flow whose 25% exceeds 2,000 gpm caps at 2,000 gpm for 2 h', () => {
  const looked = FF.requiredFireFlow({
    basis: 'nfpa1', edition: '2021', group: 'V(000)', area: 50000, sprinkler: 'throughout',
  })
  // Toolshed band table (hydrant-loop copy): VB, 50,000 ft² is the 6,000 gpm / 4 h band.
  // 25% is 1,500 gpm, so the 2,000 gpm cap does not bind. Duration is min(4 h, 2 h).
  assert.equal(looked.tableSource, 'lookup')
  assert.equal(looked.tableGpm, 6000)
  assert.equal(looked.tableHours, 4)
  assert.equal(looked.gpm, 1500)
  assert.equal(looked.hours, 2)
  assert.equal(looked.capBinds, false)
  const capped = FF.requiredFireFlow({
    basis: 'nfpa1', edition: '2021', group: 'V(000)', area: 50000,
    sprinkler: 'throughout', tableGpm: 12000, tableHours: 4,
  })
  assert.equal(capped.tableSource, 'user-entry')
  assert.equal(capped.tableGpm, 12000)
  assert.equal(capped.reducedGpm, 3000)
  assert.equal(capped.capBinds, true)
  assert.equal(capped.gpm, 2000)
  assert.equal(capped.hours, 2)
  assert.equal(capped.gallons, 240000)
  assert.equal(capped.ahjMayModify, true)
  assert.match(capped.notes.join(' '), /capped at 2,000 gpm for 2 hours/)
  console.log('  V(000) 50,000 ft² lookup: 6,000 gpm / 4 h → 1,500 gpm for 2 h; user-entered 12,000 gpm → cap 2,000 gpm for 2 h')
})

test('NFPA 1 floors: 1,000 gpm sprinklered, 600 gpm with quick-response, and 600 does not replace a higher 25%', () => {
  const floor = FF.requiredFireFlow({
    basis: 'nfpa1', group: 'VB', area: 3000, sprinkler: 'throughout', quickResponse: false,
  })
  assert.equal(floor.tableGpm, 1500)
  assert.equal(floor.reducedGpm, 375)
  assert.equal(floor.floorGpm, 1000)
  assert.equal(floor.gpm, 1000)
  assert.equal(floor.hours, 2)
  const qr = FF.requiredFireFlow({
    basis: 'nfpa1', group: 'V(000)', area: 3000, sprinkler: '13', quickResponse: true,
  })
  assert.equal(qr.floorGpm, 600)
  assert.equal(qr.gpm, 600)
  assert.equal(qr.hours, 2)
  assert.equal(qr.quickResponse, true)
  const between = FF.requiredFireFlow({
    basis: 'nfpa1', group: 'VB', area: 12000, sprinkler: 'throughout', quickResponse: true,
  })
  assert.equal(between.tableGpm, 3000)
  assert.equal(between.tableHours, 3)
  assert.equal(between.reducedGpm, 750)
  assert.equal(between.gpm, 750)
  assert.equal(between.hours, 2)
  assert.equal(between.durationCapped, true)
  const raised = FF.requiredFireFlow({
    basis: 'nfpa1', group: 'VB', area: 12000, sprinkler: 'throughout', quickResponse: false,
  })
  assert.equal(raised.gpm, 1000)
  assert.equal(raised.hours, 2)
  console.log('  375 gpm reduced → 1,000 gpm, or 600 gpm with quick-response; 750 gpm with quick-response stays 750')
})

test('greater of fire flow and sprinkler demand, never the sum', () => {
  const both = FF.requiredFireFlow({
    basis: 'nfpa1', group: 'II(000)', area: 205000, sprinkler: 'throughout',
    sprinklerDemandGpm: 1500, sprinklerDemandMin: 60,
  })
  assert.equal(both.gpm, 2000)
  assert.equal(both.supply.supplyGpm, 2000)
  assert.equal(both.supply.sumGpm, 3500)
  assert.notEqual(both.supply.supplyGpm, both.supply.sumGpm)
  assert.equal(both.supply.supplyGal, 240000)
  assert.equal(both.supply.sumGal, 330000)
  assert.notEqual(both.supply.supplyGal, both.supply.sumGal)
  assert.equal(both.supply.added, false)
  const sprinklerGoverns = FF.greaterOfSupply(1000, 120, 2500, 90)
  assert.equal(sprinklerGoverns.fireGal, 120000)
  assert.equal(sprinklerGoverns.sprinklerGal, 225000)
  assert.equal(sprinklerGoverns.supplyGpm, 2500)
  assert.equal(sprinklerGoverns.sumGpm, 3500)
  assert.equal(sprinklerGoverns.supplyGal, 225000)
  assert.equal(sprinklerGoverns.sumGal, 345000)
  assert.equal(sprinklerGoverns.rateGoverns, 'sprinkler')
  assert.equal(sprinklerGoverns.volumeGoverns, 'sprinkler')
  const rateAndVolumeDiffer = FF.greaterOfSupply(2000, 120, 2500, 60)
  assert.equal(rateAndVolumeDiffer.supplyGpm, 2500)
  assert.equal(rateAndVolumeDiffer.supplyGal, 240000)
  assert.equal(rateAndVolumeDiffer.rateGoverns, 'sprinkler')
  assert.equal(rateAndVolumeDiffer.volumeGoverns, 'fire-flow')
  assert.equal(rateAndVolumeDiffer.durationMin, 120)
  console.log('  2,000 gpm vs 1,500 gpm → 2,000 gpm and 240,000 gal, not 3,500 gpm or 330,000 gal')
})

test('IFC keeps its own reduction and does not take the NFPA 1 2,000 gpm cap; UFC specials stay fixed', () => {
  const ifc = FF.requiredFireFlow({
    basis: 'ifc', sprinkler: '13', tableGpm: 12000, tableHours: 4,
  })
  assert.equal(ifc.rule, 'ifc-b105.2')
  assert.equal(ifc.reducedGpm, 3000)
  assert.equal(ifc.gpm, 3000)
  assert.equal(ifc.capBinds, false)
  assert.match(ifc.notes.join(' '), /not applied/)
  const ufc = FF.requiredFireFlow({ basis: 'ufc', special: 'family1', area: 205000, sprinkler: '13' })
  assert.equal(ufc.rule, 'ufc-special')
  assert.equal(ufc.gpm, 500)
  assert.equal(ufc.hours, 1.5)
  const ufcSprinklered = FF.requiredFireFlow({
    basis: 'ufc', group: 'II(000)', area: 205000, sprinkler: '13', special: '',
  })
  assert.equal(ufcSprinklered.gpm, 2000)
  assert.equal(ufcSprinklered.hours, 2)
  console.log('  IFC user-entered 12,000 gpm stays 3,000 gpm; UFC family housing stays 500 gpm / 1.5 h')
})

test('page: v1.3.0, shared logo list, Help, and the Type II(000) result on screen', { timeout: 180000 }, async () => {
  const html = readFileSync(join(ROOT, 'fire-flow/index.html'), 'utf8')
  const js = readFileSync(join(ROOT, 'fire-flow/app.js'), 'utf8')
  assert.match(js, /APP_VERSION = "1\.3\.0"/)
  assert.match(html, /app\.js\?v=1\.3\.0/)
  assert.match(html, /nfpa1-fire-flow\.js\?v=1\.3\.0/)
  assert.doesNotMatch(html, /<option value="aip"/)
  assert.match(readFileSync(join(ROOT, 'fire-flow/README.md'), 'utf8'), /AHJ may modify/)
  const s = await serve()
  try {
    await withChrome(async (b) => {
      const p = await b.page(`${s.base}/fire-flow/`, 4000)
      const opts = JSON.parse(await p.eval(`JSON.stringify([...document.querySelectorAll('#reportLogoSource option')].map(o => o.value))`))
      assert.deepEqual(opts, ['benham', 'meadhunt', 'aip', 'haskell', 'upload'])
      assert.match(await p.eval(`document.getElementById('appVersion').textContent`), /1\.3\.0/)
      await p.eval(`document.getElementById('btnHelp').click()`)
      const help = await p.eval(`document.getElementById('helpModal').innerText`)
      assert.match(help, /1,000 gpm/)
      assert.match(help, /600 gpm/)
      assert.match(help, /2,000 gpm/)
      assert.match(help, /greater of fire flow and sprinkler demand/)
      assert.match(help, /AI&P \+ Benham/)
      await p.eval(`(function () {
        document.getElementById('basis').value = 'florida';
        document.getElementById('edition').value = '2021';
        document.getElementById('constType').value = 'IIB';
        document.getElementById('area').value = '205000';
        document.getElementById('sprinkler').value = '13';
        document.getElementById('qr').checked = false;
        document.getElementById('calcBtn').click();
      })()`)
      const text = await p.eval(`document.getElementById('results').innerText`)
      assert.match(text, /2,000 gpm/)
      assert.match(text, /20 psi/)
      assert.match(text, /2 hours/)
      assert.match(text, /240,000 gallons/)
      assert.match(text, /AHJ may modify/)
      assert.match(text, /8,000 gpm/)
      await p.close()
    })
  } finally { await s.close() }
})

test('capture v1.2.1: Type IIB (000) at 205,000 ft² sprinklered is stored as 2,000 gpm at 20 psi for 2 hr', () => {
  for (const group of ['IIB', 'II(000)']) {
    const inputs = { basis: 'nfpa1', edition: '2021', group, area: 205000, sprinkler: 'throughout' }
    const out = FF.requiredFireFlow(inputs)
    const payload = FF.capturePayload(out, inputs, { version: '1.2.1', hydrantCount: 3 })
    assert.equal(payload.fireFlowGpm, 2000)
    assert.equal(payload.residualPsi, 20)
    assert.equal(payload.fireFlowDurationMin, 120)
    assert.equal(payload.fireFlowGallons, 240000)
    assert.equal(payload.flowGpm * payload.durationMin, payload.totalGallons)
    assert.equal(payload.inputs.area, 205000)
    assert.equal(payload.inputs.group, group)
  }
})

test('capture v1.2.1: a higher sprinkler demand stays beside the fire flow and is not written as 2,665 gpm × 120 min = 240,000 gal', () => {
  assert.equal(2665 * 90, 239850)
  assert.equal(2000 * 120, 240000)
  const inputs = {
    basis: 'nfpa1', edition: '2021', group: 'IIB', area: 205000, sprinkler: '13',
    sprinklerDemandGpm: 2665, sprinklerDemandMin: 90,
  }
  const out = FF.requiredFireFlow(inputs)
  const payload = FF.capturePayload(out, inputs)
  assert.equal(payload.fireFlowGpm, 2000)
  assert.equal(payload.fireFlowDurationMin, 120)
  assert.equal(payload.fireFlowGallons, 240000)
  assert.equal(payload.supplyGpm, 2665)
  assert.equal(payload.supplyGallons, 240000)
  assert.equal(payload.sprinklerDemandGpm, 2665)
  assert.equal(payload.sprinklerDemandMin, 90)
  assert.notEqual(payload.flowGpm * payload.durationMin, 2665 * 120)
  assert.equal(payload.flowGpm * payload.durationMin, 240000)
})

test('capture v1.2.1: the page builds the handoff from capturePayload and the saved inputs', () => {
  const js = readFileSync(join(ROOT, 'fire-flow/app.js'), 'utf8')
  assert.match(js, /Nfpa1FireFlow\.capturePayload\(out, readInput\(\)/)
  assert.match(js, /payload\.fireFlowGpm/)
  assert.match(js, /payload\.residualPsi/)
  assert.doesNotMatch(js, /flowGpm: Math\.round\(gpm\)/)
})

// v1.3.0: NFPA 1 one- and two-family dwellings and the unsprinklered open parking reduction.
// Expected values from NFPA 1-2024 18.4.4.1, 18.4.4.2, 18.4.4.3.5 and NFPA 1-2021 18.4.5.1, 18.4.5.2, 18.4.5.3.5 (NFPA LiNK, 12/27/2026).
test('NFPA 1 one- and two-family up to 5,000 sq ft: 1,000 gpm for 1 h; sprinklered 75% off but not below 500 gpm', () => {
  const base = { basis: 'nfpa1', dwelling: 'oneTwoFamily', area: 3000, group: 'VB' }
  for (const edition of ['2021', '2024']) {
    const a = FF.requiredFireFlow({ ...base, edition })
    assert.equal(a.gpm, 1000); assert.equal(a.hours, 1)
    const s = FF.requiredFireFlow({ ...base, edition, sprinkler: '13d' })
    assert.equal(s.gpm, 500) // 25% of 1,000 = 250, floor 500
    const sep = FF.requiredFireFlow({ ...base, edition, separationReduction: 40 })
    assert.equal(sep.gpm, 600)
  }
  assert.match(FF.requiredFireFlow({ ...base, edition: '2024', sprinkler: '13d' }).cite, /§18\.4\.4\.1\.2.*§18\.4\.4\.1\.5/)
  assert.match(FF.requiredFireFlow({ ...base, edition: '2021', separationReduction: 25 }).cite, /Table 18\.4\.5\.1\.4/)
})
test('NFPA 1 one- and two-family over 5,000 sq ft: table flow; sprinklered 75% and 1 h, cap 2,000 gpm / 1 h, floor 500', () => {
  const big = FF.requiredFireFlow({ basis: 'nfpa1', edition: '2024', dwelling: 'oneTwoFamily', area: 9000, group: 'VB' })
  assert.equal(big.gpm, 2500); assert.equal(big.hours, 2) // Table 18.4.4.2.1, V(000), 7,700 < 9,000 <= 9,400 sq ft
  const s = FF.requiredFireFlow({ basis: 'nfpa1', edition: '2024', dwelling: 'oneTwoFamily', area: 9000, group: 'VB', sprinkler: '13d' })
  assert.equal(s.gpm, 625); assert.equal(s.hours, 1)
  const cap = FF.requiredFireFlow({ basis: 'nfpa1', edition: '2021', dwelling: 'oneTwoFamily', area: 9000, sprinkler: '13', tableGpm: 12000, tableHours: 4 })
  assert.equal(cap.gpm, 2000); assert.equal(cap.hours, 1); assert.equal(cap.capBinds, true)
})
test('NFPA 1 unsprinklered open parking structure, Type I or II with a Class I standpipe: 75% off, not below 1,000 gpm', () => {
  const o = { basis: 'nfpa1', edition: '2024', group: 'I', area: 100000, openParking: true }
  const full = FF.requiredFireFlow(o)
  assert.equal(full.gpm, 3500) // Table 18.4.4.2.1, Type I column: 97,700 < 100,000 <= 112,700 sq ft is the 3,500 gpm row
  const r = FF.requiredFireFlow({ ...o, typeIorII: true, classIStandpipe: true })
  assert.equal(r.gpm, 1000); assert.match(r.cite, /§18\.4\.4\.3\.5/)
  const r21 = FF.requiredFireFlow({ ...o, edition: '2021', area: 200000, typeIorII: true, classIStandpipe: true })
  assert.match(r21.cite, /§18\.4\.5\.3\.5/)
  assert.equal(FF.requiredFireFlow({ ...o, typeIorII: true, classIStandpipe: false }).gpm, full.gpm)
})
