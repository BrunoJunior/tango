import { defineConfig } from '@playwright/test'

// Runs against the production build: the service worker does not exist in dev.
export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: 'http://localhost:4173',
    // System Chrome: no Playwright browser download.
    channel: 'chrome',
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
  },
})
