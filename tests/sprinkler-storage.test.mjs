// Storage / ESFR module on the Sprinkler System Estimator.
// Built-in figures are NFPA 13-2022 Table 23.3.1 and FM DS 8-9 Tables 3, 7, 8, 14 (owner's copies),
// plus the brief (NFPA head count, 85 ft tower). Demand is heads × K × √P.
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, serve } from './helpers.mjs'
import { withChrome } from './cdp.mjs'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function loadStorage() {
  const sandbox = { Math, Number, String, Object, Array, parseFloat, isFinite }
  sandbox.globalThis = sandbox
  vm.runInNewContext(readFileSync(join(ROOT, 'sprinkler-system-estimator/assets/storage.js'), 'utf8'), sandbox, { filename: 'storage.js' })
  return sandbox.FireToolshedStorage
}

test('storage math: Class IV, 35 ft storage, 40 ft ceiling, K-25.2 pendent is 1,512 gpm NFPA (12 at 25 psi) and 1,434 gpm FM (Table 8: 9 at 40 psi), plus 250 gpm hose for 60 min', () => {
  const S = loadStorage()
  assert.equal(12 * 25.2 * Math.sqrt(25), 1512)
  assert.ok(Math.abs(9 * 25.2 * Math.sqrt(40) - 1434.4) < 0.05)
  const ev = S.evaluate(S.sampleInput())
  assert.equal(ev.nfpa.heads, 12)
  assert.equal(ev.nfpa.psi, 25)
  assert.equal(ev.nfpa.kFactor, 25.2)
  assert.equal(ev.nfpa.rawGpm, 1512)
  assert.equal(ev.nfpa.sprinklerGpm, 1512)
  assert.equal(ev.nfpa.hoseGpm, 250)
  assert.equal(ev.nfpa.durationMin, 60)
  assert.equal(ev.nfpa.totalGpm, 1762)
  assert.equal(ev.nfpa.citation, 'NFPA 13-2022 Table 23.3.1')
  assert.equal(ev.fm.heads, 9)
  assert.equal(ev.fm.psi, 40)
  assert.equal(ev.fm.sprinklerGpm, 1434)
  assert.equal(S.format1(ev.fm.rawGpm), '1,434.4')
  assert.equal(ev.fm.hoseGpm, 250)
  assert.equal(ev.fm.durationMin, 60)
  assert.equal(ev.fm.totalGpm, 1684)
  assert.equal(ev.governingKey, 'nfpa')
  assert.equal(ev.governing.totalGpm, 1762)
  assert.equal(ev.hoseCitation, 'NFPA 13-2022 Table 20.15.2.6')
  assert.match(ev.fm.citation, /FM Data Sheet 8-9, Table 8/)
  assert.equal(ev.ds326.table2, '')
  assert.equal(ev.ds326.section, '')
  assert.match(ev.ds326.citation, /Table 2/)
  assert.match(ev.ds326.citation, /2\.3\.1\.14/)
})

test('storage flags: at Class IV, 35 ft storage, 40 ft ceiling, K-14 and K-22.4 are not permitted and K-16.8 is permitted at 52 psi', () => {
  const S = loadStorage()
  const base = { edition: '2022', commodity: 'Class IV', storageFt: 35, ceilingFt: 40 }
  const k14 = S.kFactorFlag({ ...base, kFactor: 14 })
  const k224 = S.kFactorFlag({ ...base, kFactor: '22.4' })
  const k168 = S.kFactorFlag({ ...base, kFactor: 16.8 })
  const k252 = S.kFactorFlag({ ...base, kFactor: 25.2 })
  assert.equal(k14.permitted, false)
  assert.equal(k14.pressurePsi, null)
  assert.match(k14.message, /K-14 is not permitted/)
  assert.equal(k224.permitted, false)
  assert.match(k224.message, /K-22\.4 is not permitted/)
  assert.equal(k168.permitted, true)
  assert.equal(k168.pressurePsi, 52)
  assert.equal(k168.heads, 12)
  assert.equal(k252.permitted, true)
  assert.equal(k252.pressurePsi, 25)
  assert.equal(k252.heads, 12)
  const filled = S.fillFromRows({
    ...S.sampleInput(),
    kFactor: 16.8,
    nfpaPsiSource: 'builtin',
    nfpaHeadsSource: 'builtin',
    fmPsiSource: 'builtin',
    fmHeadsSource: 'builtin',
  })
  assert.equal(filled.nfpaPsi, 52)
  assert.equal(filled.nfpaHeads, 12)
  // FM Table 8, 40 ft row, K-16.8 pendent quick response: 12 at 52.
  assert.equal(filled.fmHeads, 12)
  assert.equal(filled.fmPsi, 52)
  const withHeads = S.evaluate({ ...filled, nfpaHeads: 12 })
  assert.equal(withHeads.nfpa.permitted, true)
  assert.equal(withHeads.nfpa.rawGpm, 12 * 16.8 * Math.sqrt(52))
  const blocked = S.evaluate(S.fillFromRows({
    ...S.sampleInput(),
    kFactor: 14,
    nfpaPsiSource: 'builtin',
    nfpaHeadsSource: 'builtin',
    fmPsiSource: 'builtin',
    fmHeadsSource: 'builtin',
  }))
  assert.equal(blocked.nfpa.blocked, true)
  assert.equal(blocked.nfpa.totalGpm, null)
  assert.equal(blocked.nfpa.sprinklerGpm, null)
  // NFPA is blocked at K-14; FM Table 8 still allows it (12 at 75), so FM governs.
  assert.equal(blocked.fm.psi, 75)
  assert.equal(blocked.governingKey, 'fm')
  const notes = S.permissionNotes({ ...base, kFactor: 25.2 })
  assert.equal(JSON.stringify(notes.map((n) => [n.kFactor, n.permitted, n.pressurePsi])), JSON.stringify([
    [25.2, true, 25],
    [16.8, true, 52],
    [14, false, null],
    [22.4, false, null],
  ]))
})

test('storage tower: 85 ft quick-response K-25.2 shielded fire is 12 heads at 50 psi, 2,138 gpm, and other arrangements are not invented', () => {
  const S = loadStorage()
  assert.ok(Math.abs(12 * 25.2 * Math.sqrt(50) - 2138.3) < 0.05)
  const tower = S.evaluate(S.fillFromRows(S.applyCase('tower-85-shielded', S.blankInput())))
  assert.equal(tower.fm.heads, 12)
  assert.equal(tower.fm.psi, 50)
  assert.equal(tower.fm.kFactor, 25.2)
  assert.equal(S.format1(tower.fm.rawGpm), '2,138.3')
  assert.equal(tower.fm.sprinklerGpm, 2138)
  assert.equal(tower.fm.totalGpm, 2388)
  assert.equal(tower.nfpa.sprinklerGpm, null)
  assert.match(tower.fm.flagMessage, /85 ft/)
  assert.match(tower.fm.flagMessage, /quick-response/)
  assert.match(tower.fm.flagMessage, /shielded/)
  assert.match(tower.fmRevisionText, /not entered/)
  assert.doesNotMatch(tower.fm.citation, /20\d{2}/)
  const typed = S.evaluate({ ...S.sampleInput(), fmRevision: 'as printed on my copy' })
  assert.match(typed.fm.citation, /as printed on my copy/)
  const custom = S.fillFromRows({ ...S.blankInput(), edition: 'custom', editionLabel: 'NFPA 13-2016' })
  assert.equal(custom.nfpaPsi, '')
  assert.equal(custom.nfpaHeads, '')
  const customEv = S.evaluate(custom)
  assert.equal(customEv.nfpa.permitted, null)
  assert.equal(customEv.nfpa.sprinklerGpm, null)
  assert.match(customEv.nfpa.flagMessage, /not 2022|not NFPA 13-2022|user-entered|Another|edition/i)
  assert.equal(S.FM_ROWS.length, 1)
})

const run = (S, over) => S.evaluate(S.fillFromRows({ ...S.blankInput(), ...over }))

test('storage tables: FM DS 8-9 Tables 7, 8 and 3 rows match the supplied copy', () => {
  const S = loadStorage()
  const row = (t, h, g) => S.FM_TABLES[t][h][g].join(' | ')
  assert.equal(row('7', 35, 'pendent-quick'), ' | 12@75 | 12@52 | 12@29 | 12@23 | 6@60')
  assert.equal(row('7', 25, 'upright-standard'), '15@16 | 15@7 | 10@20')
  assert.equal(row('8', 25, 'pendent-quick'), '15@65 | 9@35 | 9@24 | 9@20 | 9@20 | 6@22')
  assert.equal(row('8', 40, 'pendent-standard'), ' |  |  | 9@30')
  assert.equal(row('3', 40, 'pendent-quick'), ' | 9@75 | 9@52 | 9@28 | 9@22 | ')
  assert.equal(row('3', 30, 'upright-standard'), '25@50 | 25@22 | 12@20')
  for (const t of Object.keys(S.FM_TABLES)) for (const h of Object.keys(S.FM_TABLES[t])) {
    for (const g of Object.keys(S.FM_COLS)) assert.equal(S.FM_TABLES[t][h][g].length, S.FM_COLS[g].length, `${t} ${h} ${g}`)
  }
})

test('storage tables: FM demand and Table 14 hose follow arrangement, commodity, response and coverage', () => {
  const S = loadStorage()
  // Table 7, 25 ft, K-16.8 quick: 12 at 11. 12 x 16.8 x sqrt(11) = 668.6
  const t7 = run(S, { commodity: 'Class III', storageFt: 20, ceilingFt: 25, kFactor: 16.8 })
  assert.equal(t7.fm.sprinklerGpm, 669)
  assert.equal(t7.fm.totalGpm, 919)
  // Table 3, 30 ft, K-11.2 standard: 25 at 50. 1,979.9 gpm; 20 or more heads = 500 gpm, 120 min.
  const t3 = run(S, { caseId: 'pile', commodity: 'Cartoned unexpanded plastic', storageFt: 20, ceilingFt: 30, kFactor: 11.2, response: 'standard-response' })
  assert.equal(t3.fm.sprinklerGpm, 1980)
  assert.equal(t3.fm.hoseGpm, 500)
  assert.equal(t3.fm.durationMin, 120)
  assert.equal(t3.fm.totalGpm, 2480)
  // Table 8, 25 ft, K-11.2 quick: 15 at 65 = 1,354.5; 13 to 19 heads = 500 gpm, 90 min.
  const mid = run(S, { storageFt: 20, ceilingFt: 25, kFactor: 11.2 })
  assert.equal(mid.fm.totalGpm, 1854)
  assert.equal(mid.fm.durationMin, 90)
  // Extended coverage: 6 heads = 250/60. 6 x 25.2 x sqrt(22) = 709.2
  const ec = run(S, { storageFt: 20, ceilingFt: 25, coverage: 'extended' })
  assert.equal(ec.fm.totalGpm, 959)
  assert.equal(ec.nfpa.sprinklerGpm, null)
  // Upright EC 35 ft: 8 at 40 = 1,275.0; 7 to 9 EC heads = 500 gpm, 90 min, with the footnote.
  const ec8 = run(S, { storageFt: 30, ceilingFt: 35, coverage: 'extended', orientation: 'upright' })
  assert.equal(ec8.fm.totalGpm, 1775)
  assert.match(ec8.fm.hoseNote, /12 ft/)
  // Blank cells, over 40 ft, and unloaded commodities give nothing.
  assert.equal(run(S, { storageFt: 20, ceilingFt: 30, kFactor: 11.2 }).fm.sprinklerGpm, null)
  assert.equal(run(S, { ceilingFt: 45 }).fm.sprinklerGpm, null)
  assert.equal(run(S, { commodity: 'Exposed expanded plastic', storageFt: 20, ceilingFt: 30 }).fm.sprinklerGpm, null)
  assert.equal(run(S, { caseId: 'custom' }).fm.sprinklerGpm, null)
})

test('storage tables: NFPA 13-2022 Table 23.3.1, including the plastics rows', () => {
  const S = loadStorage()
  // 25 ft Class IV K-25.2: 15 psi. 12 x 25.2 x sqrt(15) = 1,171.2
  assert.equal(run(S, { storageFt: 20, ceilingFt: 25 }).nfpa.sprinklerGpm, 1171)
  assert.equal(run(S, { storageFt: 30, ceilingFt: 35, kFactor: 22.4 }).nfpa.psi, 35)
  assert.equal(run(S, { storageFt: 40, ceilingFt: 45, kFactor: 22.4 }).nfpa.psi, 40)
  assert.equal(run(S, { commodity: 'Cartoned expanded plastic', storageFt: 20, ceilingFt: 30, kFactor: 16.8 }).nfpa.psi, 35)
  assert.equal(run(S, { commodity: 'Exposed unexpanded plastic', storageFt: 35, ceilingFt: 40 }).nfpa.psi, 60)
  const xx = { commodity: 'Exposed expanded plastic', storageFt: 18 }
  const at25 = run(S, { ...xx, ceilingFt: 25 })
  assert.equal(at25.nfpa.blocked, true)
  assert.match(at25.nfpa.flagMessage, /30 ft row lists K-25\.2 at 30 psi/)
  // 12 x 25.2 x sqrt(30) = 1,656.3
  const at30 = run(S, { ...xx, ceilingFt: 30 })
  assert.equal(at30.nfpa.sprinklerGpm, 1656)
  assert.match(at30.nfpa.flagMessage, /vertical barriers/)
  assert.equal(run(S, { ...xx, ceilingFt: 40 }).nfpa.blocked, true)
  assert.equal(run(S, { ...xx, ceilingFt: 40, caseId: 'pile' }).nfpa.sprinklerGpm, 2342)
})

test('storage page: past fixes stay in place, and the sample comparison shows on the estimator', async () => {
  const html = readFileSync(join(ROOT, 'sprinkler-system-estimator/index.html'), 'utf8')
  const app = readFileSync(join(ROOT, 'sprinkler-system-estimator/assets/app.js'), 'utf8')
  const ver = (app.match(/APP_VERSION\s*=\s*"([^"]+)"/) || [])[1]
  assert.ok(ver, 'APP_VERSION')
  const cache = ver.replace(/-prelim$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  assert.match(html, new RegExp(`assets/app\\.js\\?v=${cache}`))
  assert.match(html, new RegExp(`assets/storage\\.js\\?v=${cache}`))
  assert.match(html, /water-path-shell\.js\?v=8/)
  assert.doesNotMatch(html, /verify-tab\.js/)
  assert.doesNotMatch(html + app, /kctestprep|KC Test Prep/i)
  assert.doesNotMatch(html, /<option value="aip"/)
  assert.match(app, /id: "esfr-k252-40"[\s\S]{0,220}headPsi: 60/)
  assert.match(app, /id: "esfr-k14-40"[\s\S]{0,220}headPsi: 75/)
  assert.match(app, /id: "fm-esfr-k252-40"/)
  assert.match(app, /id: "fm-esfr-k14-40"/)
  assert.match(html, /id="readmeModal"/)
  assert.match(html, /Storage \/ ESFR/)
  const s = await serve()
  try {
    await withChrome(async (b) => {
      const p = await b.page(`${s.base}/sprinkler-system-estimator/`, 2500)
      assert.ok((await p.eval(`document.getElementById('appVersion').textContent`)).includes(ver), ver)
      assert.match(await p.eval(`document.getElementById('codeEdition').textContent`), /^Code basis: NFPA 13-2022/)
      const logos = await p.eval(`[...document.getElementById('reportLogoSource').options].map(o => o.value).join(',')`)
      assert.match(logos, /benham/)
      assert.match(logos, /aip/)
      assert.match(logos, /haskell/)
      assert.match(logos, /upload/)
      await p.eval(`document.querySelector('input[name="mode"][value="storage"]').click()`)
      await sleep(400)
      const text = await p.eval(`document.getElementById('storageCompare').innerText`)
      assert.match(text, /1,512/)
      assert.match(text, /1,434/)
      assert.match(text, /1,434\.4/)
      assert.match(text, /250/)
      assert.match(text, /60/)
      assert.match(text, /not entered/i)
      assert.equal(await p.eval(`document.getElementById('metricFlow').textContent`), '1762')
      assert.equal(await p.eval(`document.getElementById('metricDuration').textContent`), '60')
      assert.equal(await p.eval(`document.getElementById('metricRemote').textContent`), '25')
      const flags = await p.eval(`document.getElementById('storagePermission').innerText`)
      assert.match(flags, /K-14/)
      assert.match(flags, /not permitted/i)
      assert.match(flags, /K-22\.4/)
      assert.match(flags, /K-16\.8/)
      assert.match(flags, /52/)
      // Project check: exposed expanded plastic under a 25 ft roof has no NFPA ESFR cell and no loaded FM table.
      const set = (id, v) => p.eval(`(() => { const e = document.getElementById('${id}'); e.value = '${v}'; e.dispatchEvent(new Event('change', { bubbles: true })) })()`)
      await set('storageCeilingFt', '25')
      await set('storageHeightFt', '18')
      await set('storageCommodity', 'Exposed expanded plastic')
      await sleep(400)
      const xx = await p.eval(`document.getElementById('storageCompare').innerText`)
      assert.match(xx, /Not permitted/)
      assert.match(xx, /No FM table is loaded/)
      await set('storageCommodity', 'Class IV')
      await set('storageHeightFt', '35')
      await set('storageCeilingFt', '40')
      await p.eval(`document.getElementById('storageCase').value = 'tower-85-shielded'; document.getElementById('storageCase').dispatchEvent(new Event('change', { bubbles: true }))`)
      await sleep(400)
      const tower = await p.eval(`document.getElementById('storageCompare').innerText`)
      assert.match(tower, /2,138/)
      assert.match(tower, /2,138\.3/)
      assert.match(tower, /√50/)
      assert.equal(await p.eval(`document.getElementById('metricFlow').textContent`), '2388')
      await p.close()
    })
  } finally { await s.close() }
})

test('estimator v1.12.0: parking garage presets follow the Florida edition (2019 OH-1, 2022 OH-2), wet and dry', () => {
  const src = readFileSync(join(ROOT, 'sprinkler-system-estimator/assets/app.js'), 'utf8')
  assert.match(src, /APP_VERSION = "1\.12\.0-prelim"/)
  // NFPA 13-2019 A.4.3.3(1): automobile parking = OH-1; NFPA 13-2022 A.4.3.3.2(2): automobile parking garages = OH-2
  assert.match(src, /id: "garage-2022", name: "Parking garage, NFPA 13-2022 \(FFPC 9th\) — OH-2 wet · 0\.20\/1,500 · K8\.0", sys: "wet", density: 0\.2, area: 1500/)
  assert.match(src, /id: "garage-2019", name: "Parking garage, NFPA 13-2019 \(FFPC 8th\) — OH-1 wet · 0\.15\/1,500 · K5\.6", sys: "wet", density: 0\.15, area: 1500/)
  assert.match(src, /id: "garage-2022-dry",[^\n]*density: 0\.2, area: 1950/)
  assert.match(src, /id: "garage-2019-dry",[^\n]*density: 0\.15, area: 1950/)
  assert.match(src, /A\.4\.3\.3\.2\(2\)/); assert.match(src, /A\.4\.3\.3\(1\)/)
  assert.match(src, /id === "garage-2019" \|\| id === "garage-2019-dry"/) // 60 min planning with OH-1
  assert.match(src, /id === "garage-2022" \|\| id === "garage-2022-dry"/) // 90 min planning with OH-2
  const html = readFileSync(join(ROOT, 'sprinkler-system-estimator/index.html'), 'utf8')
  assert.match(html, /assets\/app\.js\?v=1\.12\.0/)
  assert.match(html, /NFPA 13-2019 for the 8th Edition/)
})
