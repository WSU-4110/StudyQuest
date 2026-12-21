import { describe, it, expect } from 'vitest'
import { cleanMathText, hasMath, latexToPlain, mathToPlain, splitMath } from '../mathMarkup.js'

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

  it('reads roots with a number, choose and logarithms', () => {
    expect(latexToPlain('\\sqrt[3]{8}')).toBe('∛8')
    expect(latexToPlain('\\sqrt[5]{x+1}')).toBe('(x+1)^(1/5)')
    expect(latexToPlain('\\binom{5}{2}')).toBe('C(5, 2)')
    expect(latexToPlain('\\log_{2}\\left(8\\right)')).toBe('log_2(8)')
    expect(latexToPlain('\\lim_{x \\to \\infty} \\frac{1}{x}')).toBe('lim_(x → ∞) 1/x')
  })

  it('reads brackets, matrices and piecewise functions', () => {
    expect(latexToPlain('\\left|{x-3}\\right|')).toBe('|x-3|')
    expect(latexToPlain('\\left\\lfloor{x}\\right\\rfloor')).toBe('⌊x⌋')
    expect(latexToPlain('\\left\\|{v}\\right\\|')).toBe('‖v‖')
    expect(latexToPlain('\\left.x^2\\right|_{0}^{1}')).toBe('x^2|_0^1')
    expect(latexToPlain('\\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}')).toBe('[1, 2; 3, 4]')
    expect(
      latexToPlain('\\begin{cases} x & \\text{if } x \\ge 0 \\\\ -x & \\text{otherwise} \\end{cases}'),
    ).toBe('{x, if x ≥ 0; -x, otherwise')
  })

  it('reads marks above letters, number sets and logic symbols', () => {
    expect(latexToPlain('\\bar{x}')).toBe('x\u0304')
    expect(latexToPlain('\\overrightarrow{AB}')).toBe('A\u20d7B\u20d7')
    expect(latexToPlain('x \\in \\mathbb{R}')).toBe('x ∈ ℝ')
    expect(latexToPlain('p \\Rightarrow q \\land \\neg r')).toBe('p ⇒ q ∧ ¬ r')
    expect(latexToPlain('50\\%')).toBe('50%')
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
      'What is the tight complexity of the function C(n) = \\(\\frac{n^{2}-n}{2}\\)?',
    )
    expect(splitMath(fromGemini)[1]).toEqual({ type: 'math', value: '\\frac{n^{2}-n}{2}' })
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
    expect(cleanMathText('It is \\Theta(n^2).')).toBe('It is \\(\\Theta(n^{2})\\).')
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
