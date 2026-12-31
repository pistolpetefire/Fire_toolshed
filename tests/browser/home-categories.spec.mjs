// Home page ("Find a tool"): every category button, nav link and workflow link must do something when tapped.
// Regression for Dec 31 2026: the Life Safety / Fire Alarm / Fire Suppression / Hazardous Materials buttons
// pointed at sections that the search script always hid, and All Calculators / Review pointed at ids that
// did not exist, so taps on iPhone did nothing.
//
// Runs against a local copy of the repo by default. Set LIVE_URL to test the published site instead, e.g.
//   LIVE_URL=https://pistolpetefire.github.io/Fire_toolshed/ npx playwright test home-categories.spec.mjs
import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { serve, ROOT } from '../helpers.mjs'
import { matches } from '../../directory/search.mjs'
import { GROUPS } from '../../directory/groups.mjs'

const catalog = JSON.parse(readFileSync(join(ROOT, 'directory/catalog.json'), 'utf8'))
const expected = (filters) => catalog.tools.filter((t) => matches(t, filters)).length
const LIVE = process.env.LIVE_URL ? process.env.LIVE_URL.replace(/\/?$/, '/') : ''

let server
let base
test.beforeAll(async () => {
  if (LIVE) base = LIVE
  else { server = await serve(); base = `${server.base}/` }
})
test.afterAll(async () => { if (server) await server.close() })
// Local runs cut off outside hosts (map tiles, CDNs) so results do not depend on the internet.
test.beforeEach(async ({ page }) => { if (!LIVE) await page.route((u) => u.hostname !== '127.0.0.1', (r) => r.abort()) })

// One line per tap, so the result of every tap shows in the test log (and as a notice in GitHub Actions).
function note(ctx, label, what) {
  const line = `[${ctx}] ${label} -> ${what}`
  console.log(line)
  if (process.env.GITHUB_ACTIONS) console.log(`::notice title=Home page tap (${ctx})::${line}`)
}

async function openHome(page) {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(base, { waitUntil: 'load' })
  await expect(page.locator('#count')).toHaveText(`${catalog.tools.length} tools`)
  return errors
}

async function press(page, locator, touch) {
  if (touch) await locator.tap()
  else await locator.click()
}

const visibleCards = (page) => page.locator('#tool-sections article.card:visible')

async function resultsInView(page) {
  // The results row (count + Clear filters) must be on screen after a category tap.
  await expect.poll(() => page.evaluate(() => {
    const r = document.querySelector('#results').getBoundingClientRect()
    return r.top >= -2 && r.top < window.innerHeight / 2
  }), { timeout: 5000 }).toBe(true)
}

function run(ctx, touch) {
  test(`category buttons filter and scroll (${ctx})`, async ({ page }) => {
    const errors = await openHome(page)
    for (const g of GROUPS) {
      await page.evaluate(() => window.scrollTo(0, 0))
      const btn = page.locator(`.quick-links a[data-group="${g.id}"]`)
      await expect(btn).toHaveText(g.label)
      await press(page, btn, touch)
      const n = expected({ group: g.id })
      await expect(page.locator('#count')).toHaveText(`${g.label}: ${n} tools`)
      await expect(visibleCards(page)).toHaveCount(n)
      await expect(btn).toHaveAttribute('aria-current', 'true')
      expect(page.url()).toContain(`group=${g.id}`)
      await resultsInView(page)
      note(ctx, g.label, `list filtered to ${n} tools, scrolled to results`)
    }
    for (const [label, task, name] of [['All Calculators', 'Calculate', 'Calculators'], ['Review', 'Review', 'Review']]) {
      await page.evaluate(() => window.scrollTo(0, 0))
      const btn = page.locator('.quick-links a', { hasText: new RegExp(`^${label}$`) })
      await press(page, btn, touch)
      const n = expected({ task })
      await expect(page.locator('#count')).toHaveText(`${name}: ${n} tools`)
      await expect(visibleCards(page)).toHaveCount(n)
      await expect(page.locator(`#tool-sections section[data-task="${task}"]`)).toBeVisible()
      await expect(btn).toHaveAttribute('aria-current', 'true')
      await resultsInView(page)
      note(ctx, label, `list filtered to ${n} tools, scrolled to results`)
    }
    await press(page, page.locator('#reset'), touch)
    await expect(page.locator('#count')).toHaveText(`${catalog.tools.length} tools`)
    await expect(visibleCards(page)).toHaveCount(catalog.tools.length)
    note(ctx, 'Clear filters', `all ${catalog.tools.length} tools shown again`)

    await page.evaluate(() => window.scrollTo(0, 0))
    await press(page, page.locator('.workflow-nav a', { hasText: 'Run a calculation' }), touch)
    await expect(page.locator('#count')).toHaveText(`Calculators: ${expected({ task: 'Calculate' })} tools`)
    await resultsInView(page)
    note(ctx, 'Run a calculation', 'list filtered to calculators, scrolled to results')

    await page.evaluate(() => window.scrollTo(0, 0))
    await press(page, page.locator('header nav a', { hasText: 'Learning' }), touch)
    await expect(page.locator('#count')).toHaveText(`Learn: ${expected({ task: 'Learn' })} tools`)
    await resultsInView(page)
    note(ctx, 'Learning (top nav)', `list filtered to ${expected({ task: 'Learn' })} learning tools, scrolled to results`)
    expect(errors, 'script errors on the home page').toEqual([])
  })

  test(`links that leave the page open the right place (${ctx})`, async ({ page }) => {
    const cases = [
      ['header nav a', 'Find a tool', /\/(Fire_toolshed\/)?$/, '#count'],
      ['header nav a', 'AI & Automation', /\/automation\/$/, 'h1'],
      ['header nav a', 'Review case', /\/peer-review\/$/, 'body'],
      ['.quick-links a', 'AI & Automation', /\/automation\/$/, 'h1'],
      ['.workflow-nav a', 'Combined Water Supply Path', /\/water-supply\/$/, 'body'],
      ['.workflow-nav a', 'Hazmat SDS to HMIS', /\/hazardous-materials\/$/, 'body'],
      ['.workflow-nav a', 'Review an RFP', /\/proposal-review\/$/, 'body'],
      ['.workflow-nav a', 'Review shop submittals', /\/shop-review\/$/, 'body'],
      ['.workflow-nav a', 'Manage design QC', /\/peer-review\/$/, 'body'],
      ['.actions a', 'Detailed tools guide', /\/tools-guide\.html$/, 'body'],
      ['#featured-water-supply a', 'Open', /\/water-supply\/$/, 'body'],
      ['#tool-hanger-helper a', 'Open', /\/hanger-helper\/$/, 'body'],
    ]
    for (const [where, label, url, check] of cases) {
      await openHome(page)
      const link = page.locator(where, { hasText: label }).first()
      await link.scrollIntoViewIfNeeded()
      await press(page, link, touch)
      await expect(page).toHaveURL(url)
      await expect(page.locator(check).first()).toBeVisible()
      note(ctx, `${label} (${where})`, `opened ${new URL(page.url()).pathname}`)
    }
  })

  test(`category links work without the script too (${ctx})`, async ({ page }) => {
    // A full page load of a category link (what happens if the tap reloads the page) shows the filtered list.
    await page.goto(`${base}?group=fire-alarm#results`, { waitUntil: 'load' })
    await expect(page.locator('#count')).toHaveText(`Fire Alarm: ${expected({ group: 'fire-alarm' })} tools`)
    await expect(page.locator('.quick-links a[data-group="fire-alarm"]')).toHaveAttribute('aria-current', 'true')
    note(ctx, 'Direct load ?group=fire-alarm', 'filtered list shown')
  })
}

test.describe('phone (touch)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test.skip(({ browserName }) => browserName === 'firefox', 'isMobile is not supported in Firefox')
  run('phone', true)
})

test.describe('desktop', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'iphone-webkit', 'desktop pass runs in the desktop project') })
  test.use({ viewport: { width: 1280, height: 900 } })
  run('desktop', false)
})

test('every link on the home page reaches a page that exists', async ({ page, request }, info) => {
  test.skip(info.project.name === 'iphone-webkit', 'checked once, in the desktop project')
  await page.goto(base, { waitUntil: 'load' })
  const hrefs = await page.$$eval('a[href]', (as) => [...new Set(as.map((a) => a.href.split('#')[0]))])
  const bad = []
  for (const href of hrefs) {
    if (!href.startsWith(base)) continue
    const res = await request.get(href)
    if (!res.ok()) bad.push(`${res.status()} ${href}`)
  }
  console.log(`checked ${hrefs.length} links on the home page`)
  expect(bad).toEqual([])
})
