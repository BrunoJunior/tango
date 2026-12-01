import { createRouter, createWebHashHistory } from 'vue-router'
import AverageScreen from './stats/AverageScreen.vue'
import BackupScreen from './backup/BackupScreen.vue'
import DailyValuesScreen from './stats/DailyValuesScreen.vue'
import HomeScreen from './home/HomeScreen.vue'
import JlptScreen from './stats/JlptScreen.vue'
import MostFailedScreen from './stats/MostFailedScreen.vue'
import ScoresScreen from './stats/ScoresScreen.vue'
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
    // A sub-screen of Stats, pushed above it: back leads to Stats (D82, D98).
    { path: '/stats/most-failed', name: 'mostFailed', component: MostFailedScreen },
    // The values of the JLPT rings (D119) and of each daily chart (D110), sub-screens of Stats too.
    { path: '/stats/jlpt', name: 'jlpt', component: JlptScreen },
    {
      path: '/stats/answers',
      name: 'dailyAnswers',
      component: DailyValuesScreen,
      props: { chart: 'answers' },
    },
    {
      path: '/stats/error-rate',
      name: 'dailyErrors',
      component: DailyValuesScreen,
      props: { chart: 'errors' },
    },
    // Sub-screens of home or Stats, pushed above the screen whose tile opens them (D82, D111).
    { path: '/scores', name: 'scores', component: ScoresScreen },
    { path: '/average', name: 'average', component: AverageScreen },
    { path: '/backup', name: 'backup', component: BackupScreen },
    { path: '/settings', name: 'settings', component: SettingsScreen },
    { path: '/:unknown(.*)', redirect: { name: 'home' } },
  ],
})

/**
 * History state of a sub-screen pushed from the current screen: when that screen is right above
 * home, home is two entries back from the sub-screen (D82, D98). `replace` keeps it, so a header
 * screen replacing the sub-screen knows it too.
 */
export function subScreenState(): { twoAboveHome?: true } {
  return stepsToHome() === 1 ? { twoAboveHome: true } : {}
}

/** How many entries back home is; null when it is not behind (direct open, reload). */
function stepsToHome(): number | null {
  const state: unknown = history.state
  if (typeof state !== 'object' || state === null) return null
  if ('back' in state && state.back === '/') return 1
  return 'twoAboveHome' in state && state.twoAboveHome === true ? 2 : null
}

/** Leads home without stacking an entry: back from home must still leave the app (D82, D84). */
export function goHome(): void {
  if (router.currentRoute.value.name === 'home') return
  // Header screens replace each other (D82): home, when there, is one or two entries behind.
  const steps = stepsToHome()
  if (steps === null) void router.replace({ name: 'home' })
  else router.go(-steps)
}

/**
 * Opens the session in memory right above home, as from home, so that back during the session
 * leads home (D82, D98): back to home first when it is behind, else in place of the current screen.
 */
export async function openSessionAboveHome(): Promise<void> {
  const steps = stepsToHome()
  if (steps === null) {
    await router.replace({ name: 'session' })
    return
  }
  await new Promise<void>((resolve) => {
    const stop = router.afterEach(() => {
      stop()
      resolve()
    })
    router.go(-steps)
  })
  await router.push({ name: 'session' })
}
