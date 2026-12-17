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

  it('keeps math symbols, decimal points and minus signs', () => {
    expect(simplifyAnswer('x² ≤ -3.5')).toBe('x^2 ≤ −3.5')
    expect(simplifyAnswer('a + b')).toBe('a + b')
    expect(simplifyAnswer('H₂O')).toBe('h2o')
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

  it('treats x² and x^2 as the same', () => {
    expect(isCloseMatch('x^2', 'x²')).toBe(true)
    expect(isCloseMatch('a² + b² = c²', 'a^2+b^2=c^2')).toBe(true)
    expect(isCloseMatch('H2O', 'H₂O')).toBe(true)
  })

  it('rejects answers that differ by a math symbol, power or sign', () => {
    expect(isCloseMatch('x2', 'x²')).toBe(false)
    expect(isCloseMatch('x³', 'x²')).toBe(false)
    expect(isCloseMatch('2', '√2')).toBe(false)
    expect(isCloseMatch('x < 5000', 'x ≤ 5000')).toBe(false)
    expect(isCloseMatch('5', '-5')).toBe(false)
    expect(isCloseMatch('314', '3.14')).toBe(false)
  })

  it('accepts a minus sign typed as a hyphen', () => {
    expect(isCloseMatch('-5', '−5')).toBe(true)
    expect(isCloseMatch('carbon-dioxide', 'carbon dioxide')).toBe(true)
  })

  it('accepts Greek letters and typos around them', () => {
    expect(isCloseMatch('2πr', '2πr')).toBe(true)
    expect(isCloseMatch('sin θ', 'sinθ')).toBe(true)
  })

  it('compares formatted fractions and sums with typed ones', () => {
    expect(isCloseMatch('1/2', '\\(\\frac{1}{2}\\)')).toBe(true)
    expect(isCloseMatch('(x+1)/2', '\\(\\frac{x+1}{2}\\)')).toBe(true)
    expect(isCloseMatch('\\(\\frac{x+1}{2}\\)', '\\(\\frac{x+1}{2}\\)')).toBe(true)
    expect(isCloseMatch('x+1/2', '\\(\\frac{x+1}{2}\\)')).toBe(false)
    expect(isCloseMatch('2/1', '\\(\\frac{1}{2}\\)')).toBe(false)
    expect(
      isCloseMatch('\\(\\sum_{i=1}^{n} i\\)', '\\(\\sum_{i=1}^{n} i\\)'),
    ).toBe(true)
    expect(
      isCloseMatch('\\(\\sum_{i=0}^{n} i\\)', '\\(\\sum_{i=1}^{n} i\\)'),
    ).toBe(false)
  })

  it('matches answer keys whose LaTeX Gemini wrote without markers', () => {
    expect(isCloseMatch('Θ(n²)', '\\Theta(n^2)')).toBe(true)
    expect(isCloseMatch('(n^2-n)/2', JSON.parse('"\\frac{n^2-n}{2}"'))).toBe(true)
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
