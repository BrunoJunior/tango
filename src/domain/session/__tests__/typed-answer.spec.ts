import { describe, expect, it } from 'vitest'
import { matchesJapanese, matchesMeanings, splitMeanings } from '../typed-answer.ts'

describe('splitMeanings', () => {
  it('splits on semicolons, commas and colons, without the parentheses', () => {
    expect(
      splitMeanings('particule possessive (« de ») ; nominalisation, fin : explicative'),
    ).toEqual(['particule possessive', 'nominalisation', 'fin', 'explicative'])
  })

  it('collapses spaces and drops empty meanings', () => {
    expect(splitMeanings('  voir   bien ;; , (seul) ')).toEqual(['voir bien'])
  })
})

describe('matchesMeanings', () => {
  it('accepts one of the meanings', () => {
    expect(matchesMeanings('voir', ['regarder', 'voir', 'visible'])).toBe(true)
  })

  it('refuses a meaning that is not one, even a part of one', () => {
    expect(matchesMeanings('voir', ['regarder'])).toBe(false)
    expect(matchesMeanings('temps', ['temps libre'])).toBe(false)
  })

  it('refuses a blank answer', () => {
    expect(matchesMeanings('', ['voir'])).toBe(false)
    expect(matchesMeanings('  , ; ', ['voir'])).toBe(false)
    expect(matchesMeanings('(voir)', ['voir'])).toBe(false)
  })

  it('ignores case, Latin accents, edge and repeated spaces', () => {
    expect(matchesMeanings('  ETRE   Humain ', ['être humain'])).toBe(true)
    expect(matchesMeanings('écoute', ['ECOUTE'])).toBe(true)
  })

  it('reads ligatures, curly apostrophes and ellipses as typed on a keyboard', () => {
    expect(matchesMeanings('coeur', ['cœur'])).toBe(true)
    expect(matchesMeanings("s'appeler", ['dire ; s’appeler'])).toBe(true)
    expect(matchesMeanings('ni... ni...', ['ni… ni…'])).toBe(true)
  })

  it('ignores text in parentheses on both sides', () => {
    expect(matchesMeanings('porter', ['porter (vêtement)'])).toBe(true)
    expect(matchesMeanings('porter (un manteau)', ['porter'])).toBe(true)
    expect(
      matchesMeanings('nominalisation', ['particule possessive (« de ») ; nominalisation']),
    ).toBe(true)
  })

  it('ignores surrounding punctuation and quotes', () => {
    expect(matchesMeanings('« voir »', ['voir'])).toBe(true)
    expect(matchesMeanings('n’est-ce pas', ['particule finale : n’est-ce pas ?'])).toBe(true)
  })

  it('splits a translation into meanings on semicolons, commas and colons', () => {
    const translation = 'copule : être (style neutre) ; il y a, exister'
    expect(matchesMeanings('être', [translation])).toBe(true)
    expect(matchesMeanings('exister', [translation])).toBe(true)
    expect(matchesMeanings('copule', [translation])).toBe(true)
  })

  it('accepts a series only when each of its meanings is one', () => {
    expect(matchesMeanings('voir, regarder', ['regarder', 'voir'])).toBe(true)
    expect(matchesMeanings('voir ; regarder', ['regarder, voir'])).toBe(true)
    expect(matchesMeanings('voir, entendre', ['regarder', 'voir'])).toBe(false)
  })

  it('ignores the empty elements of a series', () => {
    expect(matchesMeanings('voir, , regarder,', ['regarder', 'voir'])).toBe(true)
  })

  it('keeps the voicing marks of Japanese kana', () => {
    expect(matchesMeanings('が', ['か'])).toBe(false)
    expect(matchesMeanings('ぱ', ['は'])).toBe(false)
    expect(matchesMeanings('が', ['が'])).toBe(true)
  })
})

describe('matchesJapanese', () => {
  const forms = ['日本', 'にほん']

  it('accepts the kanji form or the kana reading', () => {
    expect(matchesJapanese('日本', forms)).toBe(true)
    expect(matchesJapanese('にほん', forms)).toBe(true)
    expect(matchesJapanese('にっぽん', forms)).toBe(false)
  })

  it('reads hiragana and katakana alike', () => {
    expect(matchesJapanese('ニホン', forms)).toBe(true)
    expect(matchesJapanese('こーひー', ['コーヒー'])).toBe(true)
  })

  it('reads half and full width alike, without edge spaces', () => {
    expect(matchesJapanese('ｺｰﾋｰ', ['コーヒー'])).toBe(true)
    expect(matchesJapanese('　にほん ', forms)).toBe(true)
  })

  it('keeps the voicing marks', () => {
    expect(matchesJapanese('かくせい', ['がくせい'])).toBe(false)
    expect(matchesJapanese('ｶﾞｸｾｲ', ['がくせい'])).toBe(true)
  })

  it('refuses a blank answer', () => {
    expect(matchesJapanese(' ', forms)).toBe(false)
  })
})
