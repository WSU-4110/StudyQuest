// Formatted math lives in card text as LaTeX between \( and \), for example
// "Simplify \(\frac{6}{8}\)". $ isn't used so prices like "$5" stay text.

const MATH = /\\\((.+?)\\\)/gs

// "a \(x\) b" -> [{ type: 'text', value: 'a ' }, { type: 'math', value: 'x' }, ...]
export function splitMath(text) {
  const source = String(text ?? '')
  const parts = []
  let last = 0
  for (const match of source.matchAll(MATH)) {
    if (match.index > last) parts.push({ type: 'text', value: source.slice(last, match.index) })
    parts.push({ type: 'math', value: match[1] })
    last = match.index + match[0].length
  }
  if (last < source.length) parts.push({ type: 'text', value: source.slice(last) })
  return parts
}

export function hasMath(text) {
  return splitMath(text).some((part) => part.type === 'math')
}

export function fractionMarkup(top, bottom) {
  return `\\(\\frac{${top.trim()}}{${bottom.trim()}}\\)`
}

export function summationMarkup(from, to, body) {
  const lower = from.trim() ? `_{${from.trim()}}` : ''
  const upper = to.trim() ? `^{${to.trim()}}` : ''
  return `\\(\\sum${lower}${upper} ${body.trim()}\\)`
}

const SYMBOLS = {
  cdot: '·', times: '×', div: '÷', pm: '±', mp: '∓', le: '≤', leq: '≤', ge: '≥',
  geq: '≥', ne: '≠', neq: '≠', approx: '≈', infty: '∞', to: '→', rightarrow: '→',
  sum: '∑', prod: '∏', int: '∫', partial: '∂', angle: '∠', perp: '⊥', parallel: '∥',
  in: '∈', cup: '∪', cap: '∩', circ: '°', degree: '°',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', theta: 'θ',
  lambda: 'λ', mu: 'μ', pi: 'π', sigma: 'σ', phi: 'φ', omega: 'ω',
  Delta: 'Δ', Sigma: 'Σ', Omega: 'Ω', Theta: 'Θ', Pi: 'Π',
}
// Commands that only change spacing or size and can be dropped.
const IGNORED = new Set(['left', 'right', 'displaystyle', 'limits', 'quad', 'qquad'])

const isSimple = (text) => /^[\p{L}\p{N}.]+$/u.test(text)
const wrap = (text) => (isSimple(text) ? text : `(${text})`)

// Reads a {group} or a single character at i. Returns [content, next index].
function readArgument(source, i) {
  while (source[i] === ' ') i++
  if (source[i] !== '{') return [source[i] ?? '', i + 1]
  let depth = 0
  for (let j = i; j < source.length; j++) {
    if (source[j] === '{') depth++
    else if (source[j] === '}' && --depth === 0) return [source.slice(i + 1, j), j + 1]
  }
  return [source.slice(i + 1), source.length]
}

// LaTeX -> readable plain text: \frac{x+1}{2} -> (x+1)/2, \sqrt{2} -> √2,
// \sum_{i=1}^{n} i -> ∑_(i=1)^n i.
export function latexToPlain(latex) {
  const source = String(latex ?? '')
  let out = ''
  let i = 0
  while (i < source.length) {
    const c = source[i]
    if (c === '\\') {
      const name = source.slice(i + 1).match(/^[A-Za-z]+/)?.[0]
      if (!name) {
        // \, \; \! and similar spacing, or an escaped character like \{.
        const next = source[i + 1] ?? ''
        out += /[,;:! ]/.test(next) ? ' ' : next
        i += 2
        continue
      }
      i += name.length + 1
      if (name === 'frac' || name === 'dfrac' || name === 'tfrac') {
        const [top, afterTop] = readArgument(source, i)
        const [bottom, afterBottom] = readArgument(source, afterTop)
        out += `${wrap(latexToPlain(top))}/${wrap(latexToPlain(bottom))}`
        i = afterBottom
      } else if (name === 'sqrt') {
        const [radicand, after] = readArgument(source, i)
        out += `√${wrap(latexToPlain(radicand))}`
        i = after
      } else if (name in SYMBOLS) {
        out += SYMBOLS[name]
      } else if (!IGNORED.has(name)) {
        out += name
      }
    } else if (c === '^' || c === '_') {
      const [argument, after] = readArgument(source, i + 1)
      out += `${c}${wrap(latexToPlain(argument))}`
      i = after
    } else if (c === '{') {
      const [group, after] = readArgument(source, i)
      out += latexToPlain(group)
      i = after
    } else {
      out += c === '}' ? '' : c
      i++
    }
  }
  return out.replace(/\s+/g, ' ').trim()
}

// Card text with each \( \) part turned into plain text.
export function mathToPlain(text) {
  return splitMath(text)
    .map((part) => (part.type === 'math' ? latexToPlain(part.value) : part.value))
    .join('')
}
