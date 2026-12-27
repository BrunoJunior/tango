import { createRouter, createWebHashHistory } from 'vue-router'
import AverageScreen from './stats/AverageScreen.vue'
import BackupScreen from './backup/BackupScreen.vue'
import DailyValuesScreen from './stats/DailyValuesScreen.vue'
import FacetGridScreen from './stats/FacetGridScreen.vue'
import FacetScreen from './stats/FacetScreen.vue'
import HomeScreen from './home/HomeScreen.vue'
import ItemSheetScreen from './stats/ItemSheetScreen.vue'
import JlptScreen from './stats/JlptScreen.vue'
import MostFailedScreen from './stats/MostFailedScreen.vue'
import NewItemsScreen from './home/NewItemsScreen.vue'
import ScoresScreen from './stats/ScoresScreen.vue'
import SearchResultsScreen from './search/SearchResultsScreen.vue'
import SearchScreen from './search/SearchScreen.vue'
import SessionScreen from './session/SessionScreen.vue'
import SettingsScreen from './settings/SettingsScreen.vue'
import StatsScreen from './stats/StatsScreen.vue'
import StudyListScreen from './home/StudyListScreen.vue'
import { useSearch } from './search/use-search.ts'
import { useSession } from './session/use-session.ts'
import { kanjiMeaningCardKey } from '../application/stats.ts'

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
    {
      path: '/search',
      name: 'search',
      component: SearchScreen,
      // Only back from the sheets finds the query again (D120).
      beforeEnter: (_to, from) => {
        if (from.name !== 'searchResults') useSearch().clearSearch()
      },
    },
    {
      // The sheets found, a sub-screen of Search: back leads to the field, query kept (D120). None
      // in memory (reload): the field.
      path: '/search/results',
      name: 'searchResults',
      component: SearchResultsScreen,
      beforeEnter: () => (useSearch().found.value?.total ?? 0) > 0 || { name: 'search' },
    },
    { path: '/stats', name: 'stats', component: StatsScreen },
    { path: '/settings', name: 'settings', component: SettingsScreen },
    // A sub-screen of Stats, pushed above it: back leads to Stats (D82, D98).
    { path: '/stats/most-failed', name: 'mostFailed', component: MostFailedScreen },
    // The values of the JLPT rings (D119), of the facet rings (D125) and of each daily chart (D110),
    // sub-screens of Stats too.
    { path: '/stats/jlpt', name: 'jlpt', component: JlptScreen },
    // The sheet of a kanji of the JLPT grid, pushed above its sub-screen: back leads to it (D133).
    {
      path: '/stats/jlpt/:character',
      name: 'jlptKanji',
      component: ItemSheetScreen,
      props: ({ params }) => ({
        cardKey: kanjiMeaningCardKey(String(params.character)),
        title: 'Fiche du kanji',
      }),
    },
    { path: '/stats/facets', name: 'facets', component: FacetScreen },
    // The grid of a facet, pushed above « Complétion par type », then the sheet of one of its items
    // above it: back leads to the grid (#167).
    { path: '/stats/facets/:facet', name: 'facetGrid', component: FacetGridScreen, props: true },
    {
      path: '/stats/facets/:facet/:cardKey',
      name: 'facetItem',
      component: ItemSheetScreen,
      props: ({ params }) => ({
        cardKey: String(params.cardKey),
        // From the key actually loaded: an address typed by hand may pair any facet with any key.
        title: String(params.cardKey).startsWith('kanji:') ? 'Fiche du kanji' : 'Fiche du mot',
      }),
    },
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
    // A sub-screen of home: the sheets of the new items of the day (D128).
    { path: '/new-items', name: 'newItems', component: NewItemsScreen },
    // A sub-screen of home: the sheets of the personal list (D131).
    { path: '/study-list', name: 'studyList', component: StudyListScreen },
    // A sub-screen of Settings, pushed above it: back leads to Settings (D82, D84).
    { path: '/backup', name: 'backup', component: BackupScreen },
    { path: '/:unknown(.*)', redirect: { name: 'home' } },
  ],
})

/**
 * History state of a sub-screen pushed from the current screen: when that screen is right above
 * home, home is two entries back from the sub-screen (D82, D98); three from the sheet of a kanji
 * pushed above the JLPT sub-screen (D133), or from a facet grid; four from the sheet of an item
 * pushed above that grid (#167).
 */
export function subScreenState():
  { twoAboveHome?: true } | { threeAboveHome?: true } | { fourAboveHome?: true } {
  const steps = stepsToHome()
  if (steps === 1) return { twoAboveHome: true }
  if (steps === 2) return { threeAboveHome: true }
  return steps === 3 ? { fourAboveHome: true } : {}
}

/** How many entries back home is; null when it is not behind (direct open, reload). */
export function stepsToHome(): number | null {
  const state: unknown = history.state
  if (typeof state !== 'object' || state === null) return null
  if ('back' in state && state.back === '/') return 1
  if ('twoAboveHome' in state && state.twoAboveHome === true) return 2
  if ('threeAboveHome' in state && state.threeAboveHome === true) return 3
  return 'fourAboveHome' in state && state.fourAboveHome === true ? 4 : null
}

/**
 * The rest of the address of the entry ahead in the history when it starts with `prefix`, else
 * null: the item whose sheet back just left, whose button gets the focus (D133).
 */
export function returnedFrom(prefix: string): string | null {
  const state: unknown = history.state
  if (typeof state !== 'object' || state === null || !('forward' in state)) return null
  const forward = state.forward
  if (typeof forward !== 'string' || !forward.startsWith(prefix)) return null
  return decodeURIComponent(forward.slice(prefix.length))
}

/** Leads home without stacking an entry: back from home must still leave the app (D82, D84). */
export function goHome(): void {
  if (router.currentRoute.value.name === 'home') return
  // Header screens replace each other (D82): home, when there, is one or two entries behind.
  const steps = stepsToHome()
  if (steps === null) void router.replace({ name: 'home' })
  else void goBack(steps)
}

/** Set while going back: a second tap would go back as far again, past home (D82). */
let goingBack = false

/**
 * Goes `steps` entries back, once even on a double tap; resolves with the navigation failure, if
 * any (a refusal of D86), or true when already going back.
 */
export function goBack(steps: number): Promise<unknown> {
  if (goingBack) return Promise.resolve(true)
  goingBack = true
  return new Promise((resolve) => {
    // An unexpected error skips afterEach: onError ends the wait too, or the flag would stay up.
    const done = (failure: unknown): void => {
      stopAfterEach()
      stopOnError()
      goingBack = false
      resolve(failure)
    }
    const stopAfterEach = router.afterEach((_to, _from, failure) => done(failure))
    const stopOnError = router.onError(() => done(true))
    router.go(-steps)
  })
}

/**
 * Opens a screen right above home, as from home, so that back from it leads home (D82, D98): back
 * to home first when it is behind, else in place of the current screen. Opens nothing when the
 * current screen refuses to be left (D86).
 */
export async function openAboveHome(
  name: 'session' | 'search' | 'stats' | 'settings',
): Promise<void> {
  const steps = stepsToHome()
  if (steps === null) await router.replace({ name })
  else if (!(await goBack(steps))) await router.push({ name })
}
