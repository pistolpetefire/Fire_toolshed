// Browser checks for every app page. A new folder with an index.html is picked up automatically.
// Problems already present when the suite was added are listed in known-issues.json; only new ones fail.
import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs'
import { serve, ROOT } from '../helpers.mjs'

const pages = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '*index.html'], { cwd: ROOT, encoding: 'utf8' })
  .split('\n').filter((p) => p && !/^(study-buddy|rset-tool)\/|node_modules/.test(p)).sort()
const baselineFile = new URL('./known-issues.json', import.meta.url)
const known = existsSync(baselineFile) ? JSON.parse(readFileSync(baselineFile, 'utf8')) : {}
const found = new URL('./.found/', import.meta.url)

let server
test.beforeAll(async () => { server = await serve() })
test.afterAll(async () => { await server.close() })

async function open(page, path, issues) {
  // Outside hosts (map tiles, CDNs) are cut off so results do not depend on the internet.
  await page.route((u) => u.hostname !== '127.0.0.1', (r) => r.abort())
  page.on('pageerror', (e) => issues.add(`script error: ${e.message.split('\n')[0]}`))
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) issues.add(`missing file: ${new URL(r.url()).pathname}`) })
  page.on('dialog', (d) => d.dismiss())
  await page.goto(`${server.base}/${path}`, { waitUntil: 'load' })
  await page.waitForTimeout(400)
}

async function report(key, issues) {
  const list = [...issues].map((s) => s.replace(/127\.0\.0\.1:\d+/g, 'local')).sort()
  if (process.env.UPDATE_BASELINE) {
    mkdirSync(found, { recursive: true })
    writeFileSync(new URL(key.replace(/[^a-z0-9]+/gi, '_') + '.json', found), JSON.stringify({ key, list }))
    return
  }
  expect(list.filter((s) => !(known[key] || []).includes(s)), key).toEqual([])
}

for (const path of pages) {
  test(`loads and buttons work: ${path}`, async ({ page }) => {
    const issues = new Set()
    await open(page, path, issues)
    if (!(await page.locator('body').innerText()).trim()) issues.add('page is blank')
    // Press each visible button once, skipping ones that erase, print, download or leave the page.
    const count = await page.locator('button:visible').count()
    for (let i = 0; i < Math.min(count, 60); i++) {
      const b = page.locator('button:visible').nth(i)
      const label = await b.innerText({ timeout: 500 }).catch(() => null)
      if (label === null || /clear|reset|delete|remove|erase|print|pdf|export|download|save|open/i.test(label)) continue
      const before = page.url()
      await b.click({ timeout: 500 }).catch(() => {})
      if (page.url().split('#')[0] !== before.split('#')[0]) break
    }
    await report(`load ${path}`, issues)
  })

  test(`phone and tablet fit: ${path}`, async ({ page }) => {
    const issues = new Set()
    for (const [name, width, height] of [['phone', 390, 844], ['tablet', 820, 1180]]) {
      await page.setViewportSize({ width, height })
      if (name === 'phone') await open(page, path, new Set())
      else await page.reload()
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      if (over > 2) issues.add(`${name}: page scrolls sideways`)
    }
    await report(`fit ${path}`, issues)
  })

  // The portal is the public page itself, not an app printout.
  if (path !== 'index.html') test(`printout has no tool shed link: ${path}`, async ({ page }) => {
    const issues = new Set()
    await open(page, path, new Set())
    await page.emulateMedia({ media: 'print' })
    const bad = await page.evaluate(() => {
      const shed = /fire_toolshed|pistolpetefire/i
      const out = []
      for (const a of document.querySelectorAll('a[href]')) {
        if (!a.getClientRects().length || getComputedStyle(a).visibility === 'hidden') continue
        const u = new URL(a.getAttribute('href'), location.href)
        const inPage = u.pathname === location.pathname && u.hash
        if (!inPage && (u.host === location.host || shed.test(u.href))) out.push(`printed link: ${a.getAttribute('href')}`)
      }
      if (shed.test(document.body.innerText)) out.push('printed text names the tool shed')
      return out
    })
    bad.forEach((b) => issues.add(b))
    await report(`print ${path}`, issues)
  })
}
