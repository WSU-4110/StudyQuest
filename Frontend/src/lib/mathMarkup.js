// Formatted math lives in card text as LaTeX between \( and \), for example
// "Simplify \(\frac{6}{8}\)". $ isn't a marker, so prices like "$5" stay text;
// cleanMathText converts $...$ only when it holds LaTeX.

const MATH = /\\\((.+?)\\\)/gs

// JSON reads \f, \b, \t, \r and \n as control characters, so a "\frac" that
// Gemini didn't escape arrives as a form feed followed by "rac". Each entry
// lists the LaTeX commands that start with that letter.
const LOST_BACKSLASHES = [
  ['\f', ['frac', 'forall']],
  ['\b', ['beta', 'binom', 'bar', 'bmod', 'bigcup', 'bigcap', 'boldsymbol']],
  ['\t', ['theta', 'times', 'tan', 'tau', 'to', 'text', 'tfrac', 'tilde', 'triangle', 'top']],
  ['\r', ['rho', 'rightarrow', 'right', 'rangle', 'rfloor', 'rceil']],
  ['\n', ['neq', 'ne', 'nabla', 'nu', 'not', 'neg', 'ni']],
].map(([control, commands]) => {
  const rests = commands
    .map((command) => command.slice(1))
    .sort((a, b) => b.length - a.length)
    .join('|')
  return [new RegExp(`${control}(?=(?:${rests})(?![A-Za-z]))`, 'g'), `\\${commands[0][0]}`]
})

// Commands that mark text as math even without \( \) around it.
const BARE_COMMANDS = new Set([
  'frac', 'dfrac', 'tfrac', 'sqrt', 'sum', 'prod', 'int', 'lim', 'log', 'ln',
  'sin', 'cos', 'tan', 'cdot', 'times', 'div', 'pm', 'le', 'leq', 'ge', 'geq',
  'ne', 'neq', 'approx', 'infty', 'binom', 'to', 'rightarrow', 'ldots', 'cdots',
  'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'theta', 'lambda', 'mu', 'pi',
  'sigma', 'phi', 'omega', 'Delta', 'Sigma', 'Omega', 'Theta', 'Pi',
])

// Wraps LaTeX that is missing its \( \) markers, from the command up to the
// next space or sentence punctuation: "C(n) = \frac{n}{2}?" -> "C(n) = \(\frac{n}{2}\)?"
function wrapBareLatex(text) {
  let out = ''
  let i = 0
  while (i < text.length) {
    const name = text[i] === '\\' ? text.slice(i + 1).match(/^[A-Za-z]+/)?.[0] : null
    if (!name || !BARE_COMMANDS.has(name)) {
      out += text[i]
      i++
      continue
    }
    let j = i + 1 + name.length
    while (j < text.length) {
      const c = text[j]
      if (c === '{') {
        j = readArgument(text, j)[1]
      } else if (/\s|[?!,;:]/.test(c) || (c === '.' && !/\d/.test(text[j + 1] ?? ''))) {
        break
      } else {
        j++
      }
    }
    out += `\\(${text.slice(i, j)}\\)`
    i = j
  }
  return out
}

function splitMarked(source) {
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

// Repairs math Gemini wrote badly: lost backslashes, $...$ instead of \( \),
// and LaTeX with no markers at all. Text that is already fine is unchanged.
export function cleanMathText(text) {
  let source = String(text ?? '')
  for (const [pattern, backslash] of LOST_BACKSLASHES) {
    source = source.replace(pattern, backslash)
  }
  // Only $...$ that holds LaTeX, so "$5 and $10" stays as prices.
  source = source.replace(/\$([^$\n]*[\\^_{][^$\n]*)\$/g, '\\($1\\)')
  return splitMarked(source)
    .map((part) => (part.type === 'math' ? `\\(${part.value}\\)` : wrapBareLatex(part.value)))
    .join('')
}

// "a \(x\) b" -> [{ type: 'text', value: 'a ' }, { type: 'math', value: 'x' }, ...]
export function splitMath(text) {
  return splitMarked(cleanMathText(text))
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
