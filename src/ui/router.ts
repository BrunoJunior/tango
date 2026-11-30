import { createRouter, createWebHashHistory } from 'vue-router'
import BackupScreen from './backup/BackupScreen.vue'
import HomeScreen from './home/HomeScreen.vue'
import SessionScreen from './session/SessionScreen.vue'
import SettingsScreen from './settings/SettingsScreen.vue'
import StatsScreen from './stats/StatsScreen.vue'
import { useSession } from './session/use-session.ts'

export const router = createRouter({
  // Hash URLs: the server and the service worker only ever serve index.html (D81).
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeScreen },
    {
      path: '/session',
      name: 'session',
      component: SessionScreen,
      // No session in memory after a reload: home offers to resume it (D82).
      beforeEnter: () => useSession().session.value !== null || { name: 'home' },
    },
    { path: '/stats', name: 'stats', component: StatsScreen },
    { path: '/backup', name: 'backup', component: BackupScreen },
    { path: '/settings', name: 'settings', component: SettingsScreen },
    { path: '/:unknown(.*)', redirect: { name: 'home' } },
  ],
})

/** Leads home without stacking an entry: back from home must still leave the app (D82, D84). */
export function goHome(): void {
  if (router.currentRoute.value.name === 'home') return
  // Header screens replace each other (D82): home, when there, is the entry just behind.
  if (history.state.back === '/') router.back()
  else void router.replace({ name: 'home' })
}
