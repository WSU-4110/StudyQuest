import { describe, it, expect } from 'vitest'
import { editDistance, isCloseMatch, simplifyAnswer } from '../answerMatch.js'

describe('simplifyAnswer', () => {
  it('drops case, accents, punctuation and a leading article', () => {
    expect(simplifyAnswer('  The U.S.A.! ')).toBe('usa')
    expect(simplifyAnswer('Café-au-lait')).toBe('cafe au lait')
    expect(simplifyAnswer("Newton's   law")).toBe('newtons law')
  })

  it('keeps an article that is not at the start', () => {
    expect(simplifyAnswer('Vitamin A')).toBe('vitamin a')
  })
})

describe('editDistance', () => {
  it('counts a swap of neighbouring letters as one edit', () => {
    expect(editDistance('teh', 'the')).toBe(1)
    expect(editDistance('kitten', 'sitting')).toBe(3)
  })
})

describe('isCloseMatch', () => {
  it('accepts one typo in a longer answer', () => {
    expect(isCloseMatch('Mitochondira', 'Mitochondria')).toBe(true)
    expect(isCloseMatch('photosynthsis', 'photosynthesis')).toBe(true)
  })

  it('accepts differences in case, spacing, punctuation and articles', () => {
    expect(isCloseMatch('the mitochondria', 'Mitochondria')).toBe(true)
    expect(isCloseMatch('carbon-dioxide', 'carbon dioxide')).toBe(true)
    expect(isCloseMatch('USA', 'U.S.A.')).toBe(true)
  })

  it('requires short answers to be exact', () => {
    expect(isCloseMatch('car', 'cat')).toBe(false)
    expect(isCloseMatch('Cat', 'cat')).toBe(true)
  })

  it('rejects answers that are two letters away from a different word', () => {
    expect(isCloseMatch('increase', 'decrease')).toBe(false)
    expect(isCloseMatch('meiosis', 'mitosis')).toBe(false)
    expect(isCloseMatch('hypothyroidism', 'hyperthyroidism')).toBe(false)
  })

  it('rejects a different number', () => {
    expect(isCloseMatch('1946', '1945')).toBe(false)
    expect(isCloseMatch('World War 1', 'World War 2')).toBe(false)
  })

  it('rejects empty answers', () => {
    expect(isCloseMatch('', 'Paris')).toBe(false)
    expect(isCloseMatch('   ', 'Paris')).toBe(false)
    expect(isCloseMatch(null, 'Paris')).toBe(false)
  })

  it('falls back to an exact match when the answer is only punctuation', () => {
    expect(isCloseMatch('?', '?')).toBe(true)
    expect(isCloseMatch('!', '?')).toBe(false)
  })
})
