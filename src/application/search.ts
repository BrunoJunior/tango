import { cardStatus, type Status } from '../domain/card/status.ts'
import { wordFrJpCardKey, wordReadingCardKey } from '../domain/card/card-key.ts'
import { search } from '../domain/search/search.ts'
import { loadCards, loadNotes } from '../infrastructure/database.ts'
import { loadKanji, loadWords } from '../infrastructure/reference-data.ts'
import { detailedItems, type DetailedItem } from './session.ts'

/** A kanji or a word found, with its details and the status of its card (D120). */
export type FoundItem = DetailedItem & { readonly status: Status }

export interface FoundItems {
  /** At most SEARCH_RESULT_CAP, best first. */
  readonly items: readonly FoundItem[]
  /** Every match, beyond the cap too. */
  readonly total: number
}

/** The notes of a word's other facets, shown read-only on its sheet, each after its facet. */
const OTHER_FACETS = [
  { label: 'Français → japonais', cardKey: wordFrJpCardKey },
  { label: 'Lecture', cardKey: wordReadingCardKey },
]

/**
 * Every kanji and word of the reference matching the query, seen or not (D120). A word comes with
 * its jp_fr card, whose personal note is the one edited; the notes of its other facets join its
 * history notes, named by their facet. Reads only.
 */
export async function searchItems(query: string): Promise<FoundItems> {
  const [kanji, words, cards] = await Promise.all([loadKanji(), loadWords(), loadCards()])
  const found = search(query, kanji, words)
  const ranks = found.items.flatMap((item) => (item.kind === 'word' ? [item.word.rank] : []))
  const [detailed, otherNotes] = await Promise.all([
    detailedItems(found.items, words, cards),
    loadNotes(ranks.flatMap((rank) => OTHER_FACETS.map((facet) => facet.cardKey(rank)))),
  ])
  const cardsByKey = new Map(cards.map((card) => [card.cardKey, card]))
  const facetNotes = (rank: number) =>
    OTHER_FACETS.flatMap(({ label, cardKey }) =>
      otherNotes
        .filter((note) => note.cardKey === cardKey(rank))
        .map((note) => `${label} : ${note.text}`),
    )
  return {
    items: detailed.map((item) => ({
      ...item,
      notes: item.kind === 'word' ? [...item.notes, ...facetNotes(item.word.rank)] : item.notes,
      status: cardStatus(cardsByKey.get(item.cardKey)),
    })),
    total: found.total,
  }
}
