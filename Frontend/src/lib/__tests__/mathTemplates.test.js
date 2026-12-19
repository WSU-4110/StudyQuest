import { describe, expect, it } from 'vitest'
import katex from 'katex'
import { TEMPLATES, cellKey, startingValues } from '../mathTemplates.js'
import { SYMBOL_GROUPS, insertMathAt, symbolParts } from '../mathSymbols.js'

const build = (kind, values) => {
  const template = TEMPLATES[kind]
  return template.build({ ...startingValues(template), ...values })
}

const grid = (rows) =>
  Object.fromEntries(
    rows.flatMap((row, r) => row.map((value, c) => [cellKey(r, c), value])),
  )

const SAMPLES = {
  fraction: { top: 'x + 1', bottom: '2', whole: '3' },
  power: { base: 'x + 1', exponent: '2' },
  subscript: { base: 'a', sub: 'n+1' },
  root: { inside: 'x', index: '3' },
  scientific: { number: '6.02', exponent: '23' },
  absolute: { inside: 'x - 3' },
  logarithm: { base: '2', of: '8' },
  piecewise: { name: 'f(x)', ...grid([['x', 'x ≥ 0'], ['-x', 'otherwise']]) },
  system: grid([['x + y = 2'], ['x - y = 0']]),
  repeating: { before: '0.1', repeat: '6' },
  limit: { approaches: '∞', body: '1/x' },
  derivative: { of: 'x^2 + 1', order: '2' },
  integral: { from: '0', to: '1', body: 'x^2' },
  evaluated: { body: 'x^2', from: '0', to: '1' },
  summation: { from: 'i=1', to: 'n', body: 'i^2' },
  product: { from: 'i=1', to: 'n', body: 'a_i' },
  choose: { n: '5', k: '2' },
  matrix: grid([['1', '2'], ['3', '4']]),
  accent: { inside: 'AB', mark: 'arrow' },
}

const render = (latex) => katex.renderToString(latex, { throwOnError: true, strict: 'ignore' })
const inner = (markup) => markup.slice(2, -2)

describe('templates', () => {
  it('builds fractions, mixed numbers and powers', () => {
    expect(build('fraction', { top: ' x + 1 ', bottom: '2' })).toBe('\\(\\frac{x + 1}{2}\\)')
    expect(build('fraction', SAMPLES.fraction)).toBe('\\(3\\frac{x + 1}{2}\\)')
    expect(build('power', { base: 'x', exponent: '2' })).toBe('\\(x^{2}\\)')
    expect(build('power', SAMPLES.power)).toBe('\\(\\left(x + 1\\right)^{2}\\)')
    expect(build('power', { base: '(a)(b)', exponent: 'n' })).toBe('\\(\\left((a)(b)\\right)^{n}\\)')
    expect(build('power', { base: '(a+b)', exponent: 'n' })).toBe('\\((a+b)^{n}\\)')
  })

  it('builds roots with or without a number', () => {
    expect(build('root', { inside: 'x' })).toBe('\\(\\sqrt{x}\\)')
    expect(build('root', { inside: 'x', index: '2' })).toBe('\\(\\sqrt{x}\\)')
    expect(build('root', SAMPLES.root)).toBe('\\(\\sqrt[3]{x}\\)')
  })

  it('builds sums and products with or without bounds', () => {
    expect(build('summation', SAMPLES.summation)).toBe('\\(\\sum_{i=1}^{n} i^2\\)')
    expect(build('summation', { body: 'a_k' })).toBe('\\(\\sum a_k\\)')
    expect(build('product', SAMPLES.product)).toBe('\\(\\prod_{i=1}^{n} a_i\\)')
  })

  it('builds limits, derivatives and integrals', () => {
    expect(build('limit', SAMPLES.limit)).toBe('\\(\\lim_{x \\to ∞} 1/x\\)')
    expect(build('derivative', { of: 'y' })).toBe('\\(\\frac{dy}{dx}\\)')
    expect(build('derivative', {})).toBe('\\(\\frac{d}{dx}\\)')
    expect(build('derivative', SAMPLES.derivative)).toBe(
      '\\(\\frac{d^{2}}{dx^{2}}\\left(x^2 + 1\\right)\\)',
    )
    expect(build('derivative', { of: 'f', variable: 'y', kind: 'partial' })).toBe(
      '\\(\\frac{\\partial f}{\\partial y}\\)',
    )
    expect(build('integral', SAMPLES.integral)).toBe('\\(\\int_{0}^{1} x^2\\,dx\\)')
    expect(build('integral', { body: 'f', variable: '', kind: 'closed' })).toBe('\\(\\oint f\\)')
    expect(build('evaluated', SAMPLES.evaluated)).toBe('\\(\\left.x^2\\right|_{0}^{1}\\)')
  })

  it('builds logarithms, brackets and counting', () => {
    expect(build('logarithm', SAMPLES.logarithm)).toBe('\\(\\log_{2}\\left(8\\right)\\)')
    expect(build('logarithm', { base: 'e', of: 'x' })).toBe('\\(\\ln\\left(x\\right)\\)')
    expect(build('absolute', SAMPLES.absolute)).toBe('\\(\\left|{x - 3}\\right|\\)')
    expect(build('absolute', { inside: 'x', kind: 'floor' })).toBe(
      '\\(\\left\\lfloor{x}\\right\\rfloor\\)',
    )
    expect(build('choose', SAMPLES.choose)).toBe('\\(\\binom{5}{2}\\)')
    expect(build('choose', { n: '5', k: '2', kind: 'permutation' })).toBe('\\({}_{5}P_{2}\\)')
    expect(build('scientific', SAMPLES.scientific)).toBe('\\(6.02 \\times 10^{23}\\)')
    expect(build('repeating', SAMPLES.repeating)).toBe('\\(0.1\\overline{6}\\)')
  })

  it('builds matrices, systems and piecewise functions from a grid', () => {
    expect(build('matrix', SAMPLES.matrix)).toBe(
      '\\(\\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}\\)',
    )
    expect(build('matrix', { rows: '1', brackets: 'vmatrix', ...grid([['a', 'b']]) })).toBe(
      '\\(\\begin{vmatrix} a & b \\end{vmatrix}\\)',
    )
    expect(build('system', SAMPLES.system)).toBe(
      '\\(\\begin{cases} x + y = 2 \\\\ x - y = 0 \\end{cases}\\)',
    )
    expect(build('piecewise', SAMPLES.piecewise)).toBe(
      '\\(f(x) = \\begin{cases} x & \\text{if } x ≥ 0 \\\\ -x & \\text{otherwise} \\end{cases}\\)',
    )
    expect(build('piecewise', grid([['1', 'for x > 0'], ['0', '']]))).toBe(
      '\\(\\begin{cases} 1 & \\text{for } x > 0 \\\\ 0 \\end{cases}\\)',
    )
  })

  it('picks a wide mark for more than one letter', () => {
    expect(build('accent', { inside: 'x' })).toBe('\\(\\bar{x}\\)')
    expect(build('accent', { inside: 'AB' })).toBe('\\(\\overline{AB}\\)')
    expect(build('accent', SAMPLES.accent)).toBe('\\(\\overrightarrow{AB}\\)')
  })

  it('escapes characters that would break the math', () => {
    expect(build('fraction', { top: '50%', bottom: '2' })).toBe('\\(\\frac{50\\%}{2}\\)')
    expect(build('fraction', { top: '50\\%', bottom: '2' })).toBe('\\(\\frac{50\\%}{2}\\)')
  })

  it('waits for the parts each template needs', () => {
    for (const [kind, template] of Object.entries(TEMPLATES)) {
      const blank = { ...startingValues(template), variable: '' }
      expect(Boolean(template.ready(blank)), kind).toBe(false)
      expect(Boolean(template.ready({ ...startingValues(template), ...SAMPLES[kind] })), kind).toBe(true)
    }
  })

  it('draws every template and every option with KaTeX', () => {
    for (const [kind, template] of Object.entries(TEMPLATES)) {
      expect(() => render(inner(build(kind, SAMPLES[kind]))), kind).not.toThrow()
      for (const field of template.fields.filter((item) => item.options && !template.grid)) {
        for (const { value } of field.options) {
          const markup = build(kind, { ...SAMPLES[kind], [field.key]: value })
          expect(() => render(inner(markup)), `${kind} ${value}`).not.toThrow()
        }
      }
    }
    for (const brackets of ['pmatrix', 'vmatrix', 'matrix']) {
      expect(() => render(inner(build('matrix', { ...SAMPLES.matrix, brackets })))).not.toThrow()
    }
  })
})

describe('symbol groups', () => {
  it('only names templates that exist, and offers every template', () => {
    const offered = new Set(SYMBOL_GROUPS.flatMap((group) => group.templates ?? []))
    expect([...offered].filter((kind) => !TEMPLATES[kind])).toEqual([])
    expect(Object.keys(TEMPLATES).filter((kind) => !offered.has(kind))).toEqual([])
  })

  it('has no symbol twice in one group', () => {
    for (const group of SYMBOL_GROUPS) {
      const shown = group.symbols.map((symbol) => symbolParts(symbol).show)
      expect(shown.filter((show, index) => shown.indexOf(show) !== index), group.label).toEqual([])
    }
  })

  it('draws every symbol inside math with KaTeX', () => {
    for (const group of SYMBOL_GROUPS) {
      for (const symbol of group.symbols) {
        const { show, tex } = symbolParts(symbol)
        const latex = tex.trim().endsWith('(') ? `${tex}x)` : `a ${tex} b`
        expect(() => render(latex), `${group.label} ${show}`).not.toThrow()
      }
    }
  })
})

describe('insertMathAt', () => {
  it('inserts as written outside math', () => {
    expect(insertMathAt('x = ', '\\(\\sqrt{2}\\)', 4)).toEqual({
      value: 'x = \\(\\sqrt{2}\\)',
      caret: 16,
    })
    expect(insertMathAt('\\(a\\) and ', 'sin(', 10, 10, '\\sin(').value).toBe('\\(a\\) and sin(')
  })

  it('drops the markers and uses LaTeX names when the cursor is already inside math', () => {
    const inside = '\\(\\frac{}{3}\\)'
    expect(insertMathAt(inside, '\\(\\sqrt{2}\\)', 8).value).toBe('\\(\\frac{\\sqrt{2}}{3}\\)')
    expect(insertMathAt(inside, 'sin(', 8, 8, '\\sin(').value).toBe('\\(\\frac{\\sin(}{3}\\)')
  })
})
