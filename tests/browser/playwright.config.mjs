import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.mjs',
  timeout: 60000,
  workers: process.env.CI ? 4 : 2,
  reporter: 'list',
  use: { serviceWorkers: 'block' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    // The home page is checked on an emulated iPhone in WebKit (Safari's engine), tapping like a finger.
    { name: 'iphone-webkit', testMatch: 'home-categories.spec.mjs', use: { ...devices['iPhone 13'] } },
  ],
})
