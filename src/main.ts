import { createApp } from 'vue'
import App from './ui/App.vue'
import './ui/style.css'
import { router } from './ui/router.ts'

// Asks the browser not to evict IndexedDB under storage pressure. `storage` is missing outside
// secure contexts (e.g. plain HTTP on the LAN), hence the guard.
void navigator.storage?.persist()

createApp(App).use(router).mount('#app')
