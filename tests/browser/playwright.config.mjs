import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.mjs',
  timeout: 60000,
  workers: process.env.CI ? 4 : 2,
  reporter: 'list',
  use: { browserName: 'chromium', serviceWorkers: 'block' },
})
