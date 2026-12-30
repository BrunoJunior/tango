import { execSync } from 'node:child_process'
import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

/** Short SHA of the built commit, shown in Settings (D136); « inconnu » outside a git checkout. */
function buildSha(): string {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
  } catch {
    return 'inconnu'
  }
}

// https://vite.dev/config/
export default defineConfig({
  define: { __BUILD_SHA__: JSON.stringify(buildSha()) },
  plugins: [
    // Every component uses the Composition API: Vue's Options API support is dead weight (D149).
    vue({ features: { optionsAPI: false } }),
    tailwindcss(),
    // Default 'prompt' update mode without a prompt UI: a new service worker waits
    // until every app window is closed, so it never swaps assets mid-session.
    VitePWA({
      manifest: {
        name: 'Tango',
        short_name: 'Tango',
        lang: 'fr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#1e3a5f',
        background_color: '#f2f6fc',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // json: the reference data, hashed in assets/ like the scripts, so Workbox does not
        // download it again to bust the cache (D122).
        globPatterns: ['**/*.{js,css,html,ico,json}'],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
