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
// the phone's theme stays and the app still starts. A database open that hangs (e.g. blocked by an
// older tab) must not leave a blank screen: mount after 300 ms at most, the theme follows on read.
// shortcut: the empty page before this read shows the phone's theme (tens of ms, after the
// splash screen); mirror the theme in localStorage, read by an inline script, if it is noticed.
const themeApplied = loadSettings()
  .then((settings) => applyTheme(settings.theme))
  .catch((cause: unknown) => console.error(cause))
await Promise.race([themeApplied, new Promise((resolve) => setTimeout(resolve, 300))])

createApp(App).use(router).mount('#app')
