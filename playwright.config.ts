import { defineConfig } from '@playwright/test'

// Runs against the production build: the service worker does not exist in dev.
export default defineConfig({
  testDir: './e2e',
  // At most 2 Chrome (D108): the default, half the cores, saturates the machine and times out.
  workers: 2,
  use: {
    baseURL: 'http://localhost:4173',
    // System Chrome: no Playwright browser download.
    channel: 'chrome',
    // No transitions or fades: less rendering work, nothing to wait for (D108).
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
  },
  // reporter: 'html',
})
