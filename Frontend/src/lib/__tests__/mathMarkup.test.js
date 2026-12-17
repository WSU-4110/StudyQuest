import { describe, it, expect } from 'vitest'
import {
  cleanMathText,
  fractionMarkup,
  hasMath,
  latexToPlain,
  mathToPlain,
  splitMath,
  summationMarkup,
} from '../mathMarkup.js'

describe('splitMath', () => {
  it('splits text and \\( \\) math parts in order', () => {
    expect(splitMath('Simplify \\(\\frac{6}{8}\\) now')).toEqual([
      { type: 'text', value: 'Simplify ' },
      { type: 'math', value: '\\frac{6}{8}' },
      { type: 'text', value: ' now' },
    ])
  })

  it('leaves dollar signs and unclosed markers as text', () => {
    expect(hasMath('It costs $5 and $10')).toBe(false)
    expect(hasMath('Half is \\(x + 1')).toBe(false)
  })
})

describe('builders', () => {
  it('builds a fraction', () => {
    expect(fractionMarkup(' x + 1 ', '2')).toBe('\\(\\frac{x + 1}{2}\\)')
  })

  it('builds a summation with or without bounds', () => {
    expect(summationMarkup('i=1', 'n', 'i^2')).toBe('\\(\\sum_{i=1}^{n} i^2\\)')
    expect(summationMarkup('', '', 'a_k')).toBe('\\(\\sum a_k\\)')
  })
})

describe('latexToPlain', () => {
  it('turns fractions, roots, sums and symbols into readable text', () => {
    expect(latexToPlain('\\frac{1}{2}')).toBe('1/2')
    expect(latexToPlain('\\frac{x+1}{2}')).toBe('(x+1)/2')
    expect(latexToPlain('\\frac{\\frac{1}{2}}{3}')).toBe('(1/2)/3')
    expect(latexToPlain('\\sqrt{2}')).toBe('√2')
    expect(latexToPlain('\\sum_{i=1}^{n} i^2')).toBe('∑_(i=1)^n i^2')
    expect(latexToPlain('2\\pi r \\cdot \\theta')).toBe('2π r · θ')
    expect(latexToPlain('\\int_{0}^{1} x\\,dx')).toBe('∫_0^1 x dx')
  })

  it('replaces only the math parts of card text', () => {
    expect(mathToPlain('Half is \\(\\frac{1}{2}\\).')).toBe('Half is 1/2.')
  })
})

describe('cleanMathText', () => {
  it('repairs a \\frac whose \\f was read as a form feed, and adds the markers', () => {
    const fromGemini = JSON.parse(
      '"What is the tight complexity of the function C(n) = \\frac{n^2-n}{2}?"',
    )
    expect(fromGemini).toContain('\f')
    expect(cleanMathText(fromGemini)).toBe(
      'What is the tight complexity of the function C(n) = \\(\\frac{n^2-n}{2}\\)?',
    )
    expect(splitMath(fromGemini)[1]).toEqual({ type: 'math', value: '\\frac{n^2-n}{2}' })
  })

  it('repairs other commands that lost their backslash', () => {
    expect(cleanMathText(JSON.parse('"\\theta = \\beta"'))).toBe('\\(\\theta\\) = \\(\\beta\\)')
    expect(cleanMathText(JSON.parse('"x \\neq 2"'))).toBe('x \\(\\neq\\) 2')
    expect(cleanMathText(JSON.parse(String.raw`"\\(a \times b \rightarrow c\\)"`))).toBe(
      '\\(a \\times b \\rightarrow c\\)',
    )
  })

  it('leaves ordinary tabs and new lines alone', () => {
    expect(cleanMathText('one\ttwo\nthree')).toBe('one\ttwo\nthree')
  })

  it('wraps bare LaTeX up to the next space or punctuation', () => {
    expect(cleanMathText('It is \\Theta(n^2).')).toBe('It is \\(\\Theta(n^2)\\).')
    expect(cleanMathText('\\sqrt{2} is irrational')).toBe('\\(\\sqrt{2}\\) is irrational')
  })

  it('turns $...$ holding LaTeX into markers but keeps prices', () => {
    expect(cleanMathText('Find $\\frac{1}{2}$ of it')).toBe('Find \\(\\frac{1}{2}\\) of it')
    expect(cleanMathText('It costs $5 and $10')).toBe('It costs $5 and $10')
  })

  it('leaves marked math and non-math backslashes unchanged', () => {
    expect(cleanMathText('Half is \\(\\frac{1}{2}\\)')).toBe('Half is \\(\\frac{1}{2}\\)')
    expect(cleanMathText('Open C:\\Users\\me')).toBe('Open C:\\Users\\me')
  })
})
