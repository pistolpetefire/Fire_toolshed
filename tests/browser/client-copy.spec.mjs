// The printed client copy leaves out unfinished items; the screen still shows them; failed checks always print.
import { test, expect } from '@playwright/test'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const summary = require('../../water-supply-summary/assets/summary.js')
const pump = require('../../fire-pump-sizer/assets/pump-report.js')

const memory = (data = {}) => ({ getItem: (k) => (k in data ? data[k] : null), setItem() {}, removeItem() {} })
const UNFINISHED = /not yet run|not run\b|not entered|not saved|not captured|not checked|no saved|no capture|missing|unresolved/i
const sprinklerOnly = { 'fireToolshed.sprinklerHandoff.v1': JSON.stringify({ flowGpm: 750, pressurePsi: 95, durationMin: 60, framework: 'nfpa13' }) }

async function show(page, html, media) {
  await page.setContent(html.replace(/<script[\s\S]*?<\/script>/g, ''))
  await page.emulateMedia({ media })
  return page.locator('body').innerText()
}

for (const [name, html] of [
  ['summary, nothing saved', () => summary.buildHtml(summary.load(memory()), '')],
  ['summary, sprinkler only', () => summary.buildHtml(summary.load(memory(sprinklerOnly)), '')],
  ['pump report, nothing entered', () => pump.buildHtml({})],
  ['pump report, rating only', () => pump.buildHtml({ ratedGPM: '1500', ratedPSI: '100' })],
]) {
  test(`client copy: ${name}`, async ({ page }) => {
    expect(await show(page, html(), 'screen')).toMatch(UNFINISHED)
    const printed = await show(page, html(), 'print')
    expect(printed.split('\n').filter((l) => UNFINISHED.test(l))).toEqual([])
  })
}

test('client copy: a failed check still prints', async ({ page }) => {
  const model = summary.load(memory(sprinklerOnly))
  model.supply = { sprinkler: { status: 'FAIL', message: 'Demand is above the supply curve; test data missing margin.' } }
  expect(await show(page, summary.buildHtml(model, ''), 'print')).toContain('Demand is above the supply curve')
})

const fireOnly = { 'fireToolshed.fireFlowHandoff.v1': JSON.stringify({ flowGpm: 1500, residualPsi: 20, durationMin: 120, totalGallons: 180000, codeBasis: 'nfpa1', edition: '2021' }) }
const capture = (data, key) => JSON.parse(data[key])

for (const [label, data] of [['Sprinkler demand', sprinklerOnly], ['Fire flow', fireOnly]]) {
  test(`client copy: only ${label.toLowerCase()} saved is not called governing`, async ({ page }) => {
    const summaryText = await show(page, summary.buildHtml(summary.load(memory(data)), ''), 'print')
    expect(summaryText).not.toMatch(/governing|greater of/i)
    expect(summaryText).toContain(label)
    const snap = label === 'Fire flow'
      ? { fireflow: capture(data, 'fireToolshed.fireFlowHandoff.v1') }
      : { sprinkler: capture(data, 'fireToolshed.sprinklerHandoff.v1') }
    const pumpText = await show(page, pump.buildHtml(snap), 'print')
    expect(pumpText).not.toMatch(/governing demand|greater of/i)
  })
}
