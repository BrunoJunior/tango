import type { CompletionFacet, jlptLevelName } from '../../application/stats.ts'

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
