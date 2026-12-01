import type { Theme } from '../../application/settings.ts'

/**
 * Shows the chosen theme over the phone's (D107): the colours follow the `data-theme` of the root
 * (style.css), and the browser bar takes the colour of the theme shown.
 */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement
  if (theme === 'system') delete root.dataset.theme
  else root.dataset.theme = theme
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const scheme = meta.dataset.scheme ?? ''
    if (theme === 'system') meta.media = `(prefers-color-scheme: ${scheme})`
    else meta.media = theme === scheme ? 'all' : 'not all'
  }
}
