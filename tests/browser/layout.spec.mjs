// Layout guards for the water supply path and the hazmat SDS pages.
import { test, expect } from '@playwright/test'
import { serve } from '../helpers.mjs'

let server
test.beforeAll(async () => { server = await serve() })
test.afterAll(async () => { await server.close() })

for (const width of [390, 1440]) {
  test(`water path project name stays on screen at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(`${server.base}/water-supply/`)
    const box = await page.locator('.wps-project-input').boundingBox()
    expect(box.x + box.width).toBeLessThanOrEqual(width)
  })
}

test('water path tools start within the first phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${server.base}/water-supply/`)
  const box = await page.locator('.wps-hub h1').boundingBox()
  expect(box.y).toBeLessThan(500)
})

test('bulk SDS start over is set apart from the other workspace buttons', async ({ page }) => {
  await page.goto(`${server.base}/hazardous-materials/bulk.html`)
  const color = (id) => page.locator(id).evaluate((e) => getComputedStyle(e).color)
  expect(await color('#start-over')).not.toBe(await color('#backup'))
})
