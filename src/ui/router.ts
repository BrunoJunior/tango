import { createRouter, createWebHashHistory } from 'vue-router'
import BackupScreen from './BackupScreen.vue'
import HomeScreen from './HomeScreen.vue'
import SessionScreen from './SessionScreen.vue'
import SettingsScreen from './SettingsScreen.vue'
import { useSession } from './use-session.ts'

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
    { path: '/backup', name: 'backup', component: BackupScreen },
    { path: '/settings', name: 'settings', component: SettingsScreen },
    { path: '/:unknown(.*)', redirect: { name: 'home' } },
  ],
})

// Position (vue-router's history.state.position) of the last home shown: the title goes back to it.
let homePosition: number | undefined
router.afterEach((to, _from, failure) => {
  if (to.name === 'home' && !failure) homePosition = history.state.position
})

/** Leads home without stacking an entry: back from home must still leave the app (D82, D84). */
export function goHome(): void {
  if (router.currentRoute.value.name === 'home') return
  const { position, back } = history.state
  if (homePosition !== undefined && homePosition < position) router.go(homePosition - position)
  // Reloaded on a screen opened from home: home is just behind, but its position was not seen.
  else if (back === '/') router.back()
  // Opened directly on this screen: no home behind to go back to.
  else void router.replace({ name: 'home' })
}
