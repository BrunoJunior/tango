import { ref } from 'vue'
import type { FoundItems } from '../../application/search.ts'

// Module state (D83): back from the sheets finds the query as typed and the sheets as found (D120).
const query = ref('')
/** The query of the last search, as sent. */
const searched = ref('')
/** Null before the first search. */
const found = ref<FoundItems | null>(null)

/** The state of the search, shared by its field and its sheets. */
export function useSearch() {
  return { query, searched, found, clearSearch }
}

/** An empty field, as opened from the header: only back from the sheets keeps the query (D120). */
function clearSearch(): void {
  query.value = ''
  searched.value = ''
  found.value = null
}
