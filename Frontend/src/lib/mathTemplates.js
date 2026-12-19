const clean = (value) => String(value ?? '').trim().replace(/(?<!\\)([%#&$])/g, '\\$1')
const math = (latex) => `\\(${latex}\\)`
const has = (...values) => values.every((value) => String(value ?? '').trim())
const option = (value, label = value) => ({ value, label })
const counts = (...numbers) => numbers.map((number) => option(String(number)))

export const cellKey = (row, col) => `cell-${row}-${col}`

function cells(values, rows, cols) {
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => clean(values[cellKey(row, col)])),
  )
}

const isSimple = (text) => /^[\p{L}\p{N}.]+$/u.test(text)

function isWrapped(text) {
  if (!text.startsWith('(') || !text.endsWith(')')) return false
  let depth = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') depth++
    else if (text[i] === ')' && --depth === 0) return i === text.length - 1
  }
  return false
}

const grouped = (text) => (isSimple(text) || isWrapped(text) ? text : `\\left(${text}\\right)`)

function bounds(from, to) {
  const lower = clean(from) ? `_{${clean(from)}}` : ''
  const upper = clean(to) ? `^{${clean(to)}}` : ''
  return lower + upper
}

const bounded = (command, { from, to, body }) => math(`${command}${bounds(from, to)} ${clean(body)}`)

const BOUND_FIELDS = [
  { key: 'to', label: 'Top (upper bound)', placeholder: 'e.g. n' },
  { key: 'from', label: 'Bottom (lower bound)', placeholder: 'e.g. i=1' },
  { key: 'body', label: 'Expression', placeholder: 'e.g. i^2' },
]

const BRACKETS = {
  absolute: ['|', '|'],
  norm: ['\\|', '\\|'],
  floor: ['\\lfloor', '\\rfloor'],
  ceiling: ['\\lceil', '\\rceil'],
  round: ['(', ')'],
  square: ['[', ']'],
  curly: ['\\{', '\\}'],
  angle: ['\\langle', '\\rangle'],
}

const INTEGRALS = { single: '\\int', double: '\\iint', triple: '\\iiint', closed: '\\oint' }

const MARKS = {
  bar: ['\\bar', '\\overline'],
  arrow: ['\\vec', '\\overrightarrow'],
  hat: ['\\hat', '\\widehat'],
  line: ['\\overleftrightarrow', '\\overleftrightarrow'],
  arc: ['\\overgroup', '\\overgroup'],
  dot: ['\\dot', '\\dot'],
  ddot: ['\\ddot', '\\ddot'],
  tilde: ['\\tilde', '\\widetilde'],
}

function condition(text) {
  if (!text) return ''
  const lead = text.match(/^(if|when|for)\s+(.+)$/i)
  if (lead) return ` & \\text{${lead[1].toLowerCase()} } ${lead[2]}`
  if (/^[\p{L}\s]+$/u.test(text)) return ` & \\text{${text}}`
  return ` & \\text{if } ${text}`
}

function derivative({ of, variable, order, kind }) {
  const target = clean(of)
  const power = clean(order) && clean(order) !== '1' ? `^{${clean(order)}}` : ''
  const d = kind === 'partial' ? '\\partial' : 'd'
  const gap = kind === 'partial' ? ' ' : ''
  const inline = !target || isSimple(target)
  const top = `${d}${power}${inline && target ? gap + target : ''}`
  const bottom = `${d}${gap}${clean(variable)}${power}`
  return math(`\\frac{${top}}{${bottom}}${inline ? '' : `\\left(${target}\\right)`}`)
}

export const TEMPLATES = {
  fraction: {
    title: 'Fraction',
    icon: 'a⁄b',
    fields: [
      { key: 'top', label: 'Top', placeholder: 'e.g. x + 1' },
      { key: 'bottom', label: 'Bottom', placeholder: 'e.g. 2' },
      { key: 'whole', label: 'Whole number (optional)', placeholder: 'e.g. 3' },
    ],
    ready: ({ top, bottom }) => has(top, bottom),
    build: ({ top, bottom, whole }) =>
      math(`${clean(whole)}\\frac{${clean(top)}}{${clean(bottom)}}`),
  },
  power: {
    title: 'Power',
    icon: 'xⁿ',
    fields: [
      { key: 'base', label: 'Base', placeholder: 'e.g. x' },
      { key: 'exponent', label: 'Exponent', placeholder: 'e.g. 2' },
    ],
    ready: ({ base, exponent }) => has(base, exponent),
    build: ({ base, exponent }) => math(`${grouped(clean(base))}^{${clean(exponent)}}`),
  },
  subscript: {
    title: 'Subscript',
    icon: 'xₙ',
    fields: [
      { key: 'base', label: 'Base', placeholder: 'e.g. a' },
      { key: 'sub', label: 'Subscript', placeholder: 'e.g. n+1' },
    ],
    ready: ({ base, sub }) => has(base, sub),
    build: ({ base, sub }) => math(`${clean(base)}_{${clean(sub)}}`),
  },
  root: {
    title: 'Root',
    icon: '√x',
    fields: [
      { key: 'inside', label: 'Under the root', placeholder: 'e.g. x + 1' },
      { key: 'index', label: 'Root number (optional)', placeholder: 'e.g. 3' },
    ],
    ready: ({ inside }) => has(inside),
    build: ({ inside, index }) => {
      const n = clean(index)
      return math(`\\sqrt${n && n !== '2' ? `[${n}]` : ''}{${clean(inside)}}`)
    },
  },
  scientific: {
    title: 'Scientific notation',
    icon: '×10ⁿ',
    fields: [
      { key: 'number', label: 'Number', placeholder: 'e.g. 6.02' },
      { key: 'exponent', label: 'Power of ten', placeholder: 'e.g. 23' },
    ],
    ready: ({ number, exponent }) => has(number, exponent),
    build: ({ number, exponent }) => math(`${clean(number)} \\times 10^{${clean(exponent)}}`),
  },
  absolute: {
    title: 'Absolute value',
    icon: '|x|',
    fields: [
      { key: 'inside', label: 'Inside', placeholder: 'e.g. x - 3' },
      {
        key: 'kind',
        label: 'Type',
        initial: 'absolute',
        options: [
          option('absolute', '|x| Absolute value'),
          option('norm', '‖v‖ Norm'),
          option('floor', '⌊x⌋ Floor'),
          option('ceiling', '⌈x⌉ Ceiling'),
          option('round', '( ) Tall parentheses'),
          option('square', '[ ] Tall square brackets'),
          option('curly', '{ } Tall braces'),
          option('angle', '⟨ ⟩ Angle brackets'),
        ],
      },
    ],
    ready: ({ inside }) => has(inside),
    build: ({ inside, kind }) => {
      const [open, close] = BRACKETS[kind]
      return math(`\\left${open}{${clean(inside)}}\\right${close}`)
    },
  },
  logarithm: {
    title: 'Logarithm',
    icon: 'log',
    fields: [
      { key: 'base', label: 'Base (optional)', placeholder: 'e.g. 2 or e' },
      { key: 'of', label: 'Of', placeholder: 'e.g. x' },
    ],
    ready: ({ of }) => has(of),
    build: ({ base, of }) => {
      const b = clean(base)
      const name = b === 'e' ? '\\ln' : `\\log${b ? `_{${b}}` : ''}`
      return math(`${name}\\left(${clean(of)}\\right)`)
    },
  },
  piecewise: {
    title: 'Piecewise',
    icon: '{',
    fields: [
      { key: 'name', label: 'Function name (optional)', placeholder: 'e.g. f(x)' },
      { key: 'pieces', label: 'Pieces', initial: '2', options: counts(2, 3, 4) },
    ],
    grid: ({ pieces }) => ({
      rows: Number(pieces),
      cols: 2,
      label: (row, col) => `${col === 0 ? 'Value' : 'Condition'} ${row + 1}`,
      hint: (row, col) => (col === 0 ? 'Value' : 'When, e.g. x ≥ 0'),
    }),
    ready: (values) => cells(values, Number(values.pieces), 2).every(([value]) => value),
    build: (values) => {
      const rows = cells(values, Number(values.pieces), 2).map(
        ([value, when]) => value + condition(when),
      )
      const name = clean(values.name)
      return math(`${name ? `${name} = ` : ''}\\begin{cases} ${rows.join(' \\\\ ')} \\end{cases}`)
    },
  },
  system: {
    title: 'System of equations',
    icon: '{',
    fields: [{ key: 'count', label: 'Equations', initial: '2', options: counts(2, 3, 4) }],
    grid: ({ count }) => ({
      rows: Number(count),
      cols: 1,
      label: (row) => `Equation ${row + 1}`,
      hint: () => 'e.g. x + y = 2',
    }),
    ready: (values) => cells(values, Number(values.count), 1).every(([equation]) => equation),
    build: (values) => {
      const rows = cells(values, Number(values.count), 1).map(([equation]) => equation)
      return math(`\\begin{cases} ${rows.join(' \\\\ ')} \\end{cases}`)
    },
  },
  repeating: {
    title: 'Repeating decimal',
    icon: '0.3̅',
    fields: [
      { key: 'before', label: 'Before the repeat', placeholder: 'e.g. 0.1' },
      { key: 'repeat', label: 'Repeating digits', placeholder: 'e.g. 6' },
    ],
    ready: ({ before, repeat }) => has(before, repeat),
    build: ({ before, repeat }) => math(`${clean(before)}\\overline{${clean(repeat)}}`),
  },
  limit: {
    title: 'Limit',
    icon: 'lim',
    fields: [
      { key: 'variable', label: 'Variable', initial: 'x', placeholder: 'e.g. x' },
      { key: 'approaches', label: 'Approaches', placeholder: 'e.g. 0 or ∞' },
      { key: 'body', label: 'Expression', placeholder: 'e.g. 1/x' },
    ],
    ready: ({ variable, approaches, body }) => has(variable, approaches, body),
    build: ({ variable, approaches, body }) =>
      math(`\\lim_{${clean(variable)} \\to ${clean(approaches)}} ${clean(body)}`),
  },
  derivative: {
    title: 'Derivative',
    icon: 'd⁄dx',
    fields: [
      { key: 'of', label: 'Of (optional)', placeholder: 'e.g. y or x^2 + 1' },
      { key: 'variable', label: 'With respect to', initial: 'x', placeholder: 'e.g. x' },
      { key: 'order', label: 'Order (optional)', placeholder: 'e.g. 2' },
      {
        key: 'kind',
        label: 'Type',
        initial: 'ordinary',
        options: [option('ordinary', 'd Ordinary'), option('partial', '∂ Partial')],
      },
    ],
    ready: ({ variable }) => has(variable),
    build: derivative,
  },
  integral: {
    title: 'Integral',
    icon: '∫',
    fields: [
      { key: 'to', label: 'Top (optional)', placeholder: 'e.g. 1' },
      { key: 'from', label: 'Bottom (optional)', placeholder: 'e.g. 0' },
      { key: 'body', label: 'Expression', placeholder: 'e.g. x^2' },
      { key: 'variable', label: 'With respect to', initial: 'x', placeholder: 'e.g. x' },
      {
        key: 'kind',
        label: 'Type',
        initial: 'single',
        options: [
          option('single', '∫ Single'),
          option('double', '∬ Double'),
          option('triple', '∭ Triple'),
          option('closed', '∮ Closed path'),
        ],
      },
    ],
    ready: ({ body }) => has(body),
    build: ({ from, to, body, variable, kind }) => {
      const d = clean(variable) ? `\\,d${clean(variable)}` : ''
      return math(`${INTEGRALS[kind]}${bounds(from, to)} ${clean(body)}${d}`)
    },
  },
  evaluated: {
    title: 'Evaluated between',
    icon: '|ₐᵇ',
    fields: [
      { key: 'body', label: 'Expression', placeholder: 'e.g. x^2' },
      { key: 'to', label: 'Top', placeholder: 'e.g. 1' },
      { key: 'from', label: 'Bottom', placeholder: 'e.g. 0' },
    ],
    ready: ({ body, from, to }) => has(body, from, to),
    build: ({ body, from, to }) => math(`\\left.${clean(body)}\\right|${bounds(from, to)}`),
  },
  summation: {
    title: 'Summation',
    icon: '∑',
    fields: BOUND_FIELDS,
    ready: ({ body }) => has(body),
    build: (values) => bounded('\\sum', values),
  },
  product: {
    title: 'Product',
    icon: '∏',
    fields: BOUND_FIELDS,
    ready: ({ body }) => has(body),
    build: (values) => bounded('\\prod', values),
  },
  choose: {
    title: 'Choose',
    icon: 'nCr',
    fields: [
      { key: 'n', label: 'Total (n)', placeholder: 'e.g. 5' },
      { key: 'k', label: 'Chosen (r)', placeholder: 'e.g. 2' },
      {
        key: 'kind',
        label: 'Type',
        initial: 'binomial',
        options: [
          option('binomial', 'n over r'),
          option('combination', 'nCr Combinations'),
          option('permutation', 'nPr Permutations'),
        ],
      },
    ],
    ready: ({ n, k }) => has(n, k),
    build: ({ n, k, kind }) => {
      if (kind === 'binomial') return math(`\\binom{${clean(n)}}{${clean(k)}}`)
      return math(`{}_{${clean(n)}}${kind === 'combination' ? 'C' : 'P'}_{${clean(k)}}`)
    },
  },
  matrix: {
    title: 'Matrix',
    icon: '[ ]',
    fields: [
      { key: 'rows', label: 'Rows', initial: '2', options: counts(1, 2, 3, 4, 5) },
      { key: 'cols', label: 'Columns', initial: '2', options: counts(1, 2, 3, 4, 5) },
      {
        key: 'brackets',
        label: 'Brackets',
        initial: 'bmatrix',
        options: [
          option('bmatrix', '[ ] Square'),
          option('pmatrix', '( ) Round'),
          option('vmatrix', '| | Determinant'),
          option('matrix', 'None'),
        ],
      },
    ],
    grid: ({ rows, cols }) => ({
      rows: Number(rows),
      cols: Number(cols),
      label: (row, col) => `Row ${row + 1}, column ${col + 1}`,
    }),
    ready: (values) =>
      cells(values, Number(values.rows), Number(values.cols)).every((row) => row.every(Boolean)),
    build: (values) => {
      const rows = cells(values, Number(values.rows), Number(values.cols)).map((row) =>
        row.join(' & '),
      )
      return math(
        `\\begin{${values.brackets}} ${rows.join(' \\\\ ')} \\end{${values.brackets}}`,
      )
    },
  },
  accent: {
    title: 'Bar or arrow',
    icon: 'x̄',
    fields: [
      { key: 'inside', label: 'Letters', placeholder: 'e.g. x or AB' },
      {
        key: 'mark',
        label: 'Mark above',
        initial: 'bar',
        options: [
          option('bar', 'Bar (mean, segment)'),
          option('arrow', 'Arrow (vector, ray)'),
          option('line', 'Arrow both ways (line)'),
          option('arc', 'Arc'),
          option('hat', 'Hat'),
          option('dot', 'Dot'),
          option('ddot', 'Two dots'),
          option('tilde', 'Tilde'),
        ],
      },
    ],
    ready: ({ inside }) => has(inside),
    build: ({ inside, mark }) => {
      const text = clean(inside)
      const [single, wide] = MARKS[mark]
      return math(`${[...text].length > 1 ? wide : single}{${text}}`)
    },
  },
}

export function startingValues(template) {
  return Object.fromEntries(template.fields.map((field) => [field.key, field.initial ?? '']))
}
