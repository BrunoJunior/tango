import { createApp } from 'vue'
import { loadSettings } from './application/settings.ts'
import App from './ui/App.vue'
import { applyTheme } from './ui/shared/apply-theme.ts'
import './ui/style.css'
import { router } from './ui/router.ts'

// Asks the browser not to evict IndexedDB under storage pressure. `storage` is missing outside
// secure contexts (e.g. plain HTTP on the LAN), hence the guard.
void navigator.storage?.persist()

// Before mounting: the screens never show in the other theme. The stored settings decide; unread,
// the phone's theme stays and the app still starts.
// shortcut: the empty page before this read shows the phone's theme (tens of ms, after the
// splash screen); mirror the theme in localStorage, read by an inline script, if it is noticed.
try {
  applyTheme((await loadSettings()).theme)
} catch (cause) {
  console.error(cause)
}

createApp(App).use(router).mount('#app')
