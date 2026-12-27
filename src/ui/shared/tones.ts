import type { CompletionFacet, jlptLevelName } from '../../application/stats.ts'
import type { Status } from '../../application/session.ts'

/** Whole class names of a colour token, so that Tailwind finds them (D119). */
export interface Tone {
  /** Rings. */
  readonly stroke: string
  /** Legend swatches and the corner ribbon. */
  readonly background: string
}

// A level or a facet without a tone does not compile.
export const JLPT_TONES: Readonly<Record<ReturnType<typeof jlptLevelName>, Tone>> = {
  N5: { stroke: 'stroke-jlpt-n5', background: 'bg-jlpt-n5' },
  N4: { stroke: 'stroke-jlpt-n4', background: 'bg-jlpt-n4' },
  N3: { stroke: 'stroke-jlpt-n3', background: 'bg-jlpt-n3' },
  N2: { stroke: 'stroke-jlpt-n2', background: 'bg-jlpt-n2' },
  N1: { stroke: 'stroke-jlpt-n1', background: 'bg-jlpt-n1' },
  Extra: { stroke: 'stroke-jlpt-extra', background: 'bg-jlpt-extra' },
}

/** One colour per facet, on the rings of the facet completion and on the ribbon of an item (D125). */
export const FACET_TONES: Readonly<Record<CompletionFacet, Tone>> = {
  meaning: { stroke: 'stroke-facet-meaning', background: 'bg-facet-meaning' },
  fr_jp: { stroke: 'stroke-facet-fr-jp', background: 'bg-facet-fr-jp' },
  reading: { stroke: 'stroke-facet-reading', background: 'bg-facet-reading' },
  jp_fr: { stroke: 'stroke-facet-jp-fr', background: 'bg-facet-jp-fr' },
}

/**
 * Whole class names of a button of a facet grid, by facet and status: the facet colour at the
 * opacity of its ring shade, as the JLPT squares, with a text colour of at least 4.5:1 (#167).
 */
export const FACET_SQUARE_TONES: Readonly<
  Record<CompletionFacet, Readonly<Record<Status, string>>>
> = {
  meaning: {
    mastered: 'bg-facet-meaning text-on-accent',
    known: 'bg-facet-meaning/75 text-on-facet-75',
    inProgress: 'bg-facet-meaning/50 text-on-facet-50',
    seen: 'bg-facet-meaning/16 text-ink',
    new: 'bg-facet-meaning/16 text-ink',
  },
  fr_jp: {
    mastered: 'bg-facet-fr-jp text-on-accent',
    known: 'bg-facet-fr-jp/75 text-on-facet-75',
    inProgress: 'bg-facet-fr-jp/50 text-on-facet-50',
    seen: 'bg-facet-fr-jp/16 text-ink',
    new: 'bg-facet-fr-jp/16 text-ink',
  },
  reading: {
    mastered: 'bg-facet-reading text-on-accent',
    known: 'bg-facet-reading/75 text-on-facet-75',
    inProgress: 'bg-facet-reading/50 text-on-facet-50',
    seen: 'bg-facet-reading/16 text-ink',
    new: 'bg-facet-reading/16 text-ink',
  },
  jp_fr: {
    mastered: 'bg-facet-jp-fr text-on-accent',
    known: 'bg-facet-jp-fr/75 text-on-facet-75',
    inProgress: 'bg-facet-jp-fr/50 text-on-facet-50',
    seen: 'bg-facet-jp-fr/16 text-ink',
    new: 'bg-facet-jp-fr/16 text-ink',
  },
}

/**
 * Whole class names of a square of the JLPT grid, by level and status: the level colour at the
 * opacity of its ring shade (D124), the new and seen ones at the pale track's, with a text colour
 * of at least 4.5:1 on each (D133).
 */
export const JLPT_SQUARE_TONES: Readonly<
  Record<ReturnType<typeof jlptLevelName>, Readonly<Record<Status, string>>>
> = {
  N5: {
    mastered: 'bg-jlpt-n5 text-on-jlpt-n5',
    known: 'bg-jlpt-n5/75 text-on-jlpt-75',
    inProgress: 'bg-jlpt-n5/50 text-on-jlpt-50',
    seen: 'bg-jlpt-n5/16 text-ink',
    new: 'bg-jlpt-n5/16 text-ink',
  },
  N4: {
    mastered: 'bg-jlpt-n4 text-on-jlpt-n4',
    known: 'bg-jlpt-n4/75 text-on-jlpt-75',
    inProgress: 'bg-jlpt-n4/50 text-on-jlpt-50',
    seen: 'bg-jlpt-n4/16 text-ink',
    new: 'bg-jlpt-n4/16 text-ink',
  },
  N3: {
    mastered: 'bg-jlpt-n3 text-on-jlpt-n3',
    known: 'bg-jlpt-n3/75 text-on-jlpt-75',
    inProgress: 'bg-jlpt-n3/50 text-on-jlpt-50',
    seen: 'bg-jlpt-n3/16 text-ink',
    new: 'bg-jlpt-n3/16 text-ink',
  },
  N2: {
    mastered: 'bg-jlpt-n2 text-on-jlpt-n2',
    known: 'bg-jlpt-n2/75 text-on-jlpt-75',
    inProgress: 'bg-jlpt-n2/50 text-on-jlpt-50',
    seen: 'bg-jlpt-n2/16 text-ink',
    new: 'bg-jlpt-n2/16 text-ink',
  },
  N1: {
    mastered: 'bg-jlpt-n1 text-on-jlpt-n1',
    known: 'bg-jlpt-n1/75 text-on-jlpt-75',
    inProgress: 'bg-jlpt-n1/50 text-on-jlpt-50',
    seen: 'bg-jlpt-n1/16 text-ink',
    new: 'bg-jlpt-n1/16 text-ink',
  },
  Extra: {
    mastered: 'bg-jlpt-extra text-on-jlpt-extra',
    known: 'bg-jlpt-extra/75 text-on-jlpt-extra-75',
    inProgress: 'bg-jlpt-extra/50 text-on-jlpt-extra-50',
    seen: 'bg-jlpt-extra/16 text-ink',
    new: 'bg-jlpt-extra/16 text-ink',
  },
}
