import { hasAmbiguousMath, hasDanglingOperator, wrapPlainMath } from './plainMath.js'

// Formatted math lives in card text as LaTeX between \( and \), or between
// \[ and \] for an equation on its own line, for example "Simplify \(\frac{6}{8}\)".
// $ isn't a marker, so prices like "$5" stay text; cleanMathText converts
// $...$ and $$...$$ only when they hold LaTeX.

const MATH = /\\\((.+?)\\\)|\\\[(.+?)\\\]/gs

// JSON reads \f, \b, \t, \r and \n as control characters, so a "\frac" that
// Gemini didn't escape arrives as a form feed followed by "rac". Each entry
// lists the LaTeX commands that start with that letter.
const LOST_BACKSLASHES = [
  ['\f', ['frac', 'forall']],
  ['\b', ['beta', 'binom', 'bar', 'bmod', 'bigcup', 'bigcap', 'boldsymbol', 'big', 'bigl', 'bigr', 'boxed', 'bullet', 'because']],
  ['\t', ['theta', 'times', 'tan', 'tanh', 'tau', 'to', 'text', 'textbf', 'textit', 'textrm', 'tfrac', 'tilde', 'triangle', 'top', 'therefore']],
  ['\r', ['rho', 'rightarrow', 'right', 'rangle', 'rfloor', 'rceil', 'rbrace', 'rvert']],
  ['\n', ['neq', 'ne', 'nabla', 'nu', 'not', 'notin', 'neg', 'ni', 'nmid']],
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
      const close = c === '(' ? closingParen(text, j) : -1
      if (c === '{') {
        j = readArgument(text, j)[1]
      } else if (close > 0) {
        j = close + 1
      } else if (c === '(' || c === ')') {
        break
      } else if (/\s|[?!,;:]/.test(c) || (c === '.' && !/\d/.test(text[j + 1] ?? ''))) {
        break
      } else {
        j++
      }
    }
    out += `\\(${namedFunctions(braceScripts(text.slice(i, j)))}\\)`
    i = j
  }
  return out
}

function closingParen(text, open) {
  let depth = 0
  for (let k = open; k < text.length && k < open + 80; k++) {
    if (text[k] === '(') depth++
    else if (text[k] === ')' && --depth === 0) return k
    else if (/[.?!;:]/.test(text[k]) && !/\d/.test(text[k + 1] ?? '')) return -1
  }
  return -1
}

const namedFunctions = (latex) =>
  latex.replace(/(?<![A-Za-z\\{])(log|ln|lg|sin|cos|tan|exp|max|min|gcd|det)(?![A-Za-z])/g, '\\$1')

const braceScripts = (latex) =>
  latex.replace(/(?<!\\)([\^_])(?![{\s])(\\[A-Za-z]+|[A-Za-z0-9])/g, '$1{$2}')

function splitMarked(source) {
  const parts = []
  let last = 0
  for (const match of source.matchAll(MATH)) {
    if (match.index > last) parts.push({ type: 'text', value: source.slice(last, match.index) })
    parts.push(
      match[1] === undefined
        ? { type: 'math', value: match[2], display: true }
        : { type: 'math', value: match[1] },
    )
    last = match.index + match[0].length
  }
  if (last < source.length) parts.push({ type: 'text', value: source.slice(last) })
  return parts
}

const marked = (part) => (part.display ? `\\[${part.value}\\]` : `\\(${part.value}\\)`)

// Repairs math Gemini wrote badly: lost backslashes, $...$ instead of \( \),
// LaTeX with no markers, and plain notation such as n^2, x² or log_2 n.
// Text that is already fine is unchanged.
export function cleanMathText(text) {
  let source = String(text ?? '')
  for (const [pattern, backslash] of LOST_BACKSLASHES) {
    source = source.replace(pattern, backslash)
  }
  // Only $...$ that holds LaTeX, so "$5 and $10" stays as prices.
  source = source.replace(/\$\$([^$]*[\\^_{][^$]*)\$\$/g, '\\[$1\\]')
  source = source.replace(/\$([^$\n]*[\\^_{][^$\n]*)\$/g, '\\($1\\)')
  return splitMarked(source)
    .flatMap((part) => (part.type === 'math' ? [part] : splitMarked(wrapBareLatex(part.value))))
    .map((part) => (part.type === 'math' ? marked(part) : wrapPlainMath(part.value)))
    .join('')
}

export function hasUnclearMath(text) {
  const parts = splitMath(text)
  return parts.some(
    (part, index) =>
      part.type === 'text' &&
      (hasAmbiguousMath(part.value) ||
        hasDanglingOperator(part.value, {
          afterMath: parts[index - 1]?.type === 'math',
          beforeMath: parts[index + 1]?.type === 'math',
        })),
  )
}

// "a \(x\) b" -> [{ type: 'text', value: 'a ' }, { type: 'math', value: 'x' }, ...]
export function splitMath(text) {
  return splitMarked(cleanMathText(text))
}

export function hasMath(text) {
  return splitMath(text).some((part) => part.type === 'math')
}

const SYMBOLS = {
  cdot: '·', times: '×', div: '÷', pm: '±', mp: '∓', le: '≤', leq: '≤', ge: '≥',
  geq: '≥', ne: '≠', neq: '≠', approx: '≈', infty: '∞', to: '→', rightarrow: '→',
  sum: '∑', prod: '∏', int: '∫', partial: '∂', angle: '∠', perp: '⊥', parallel: '∥',
  in: '∈', cup: '∪', cap: '∩', circ: '°', degree: '°',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', theta: 'θ',
  lambda: 'λ', mu: 'μ', pi: 'π', sigma: 'σ', phi: 'φ', omega: 'ω',
  Delta: 'Δ', Sigma: 'Σ', Omega: 'Ω', Theta: 'Θ', Pi: 'Π',
  zeta: 'ζ', eta: 'η', iota: 'ι', kappa: 'κ', nu: 'ν', xi: 'ξ', rho: 'ρ', tau: 'τ',
  upsilon: 'υ', chi: 'χ', psi: 'ψ', varepsilon: 'ε', vartheta: 'ϑ', varphi: 'φ',
  varsigma: 'ς', Gamma: 'Γ', Lambda: 'Λ', Xi: 'Ξ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ',
  leftarrow: '←', gets: '←', leftrightarrow: '↔', uparrow: '↑', downarrow: '↓',
  Rightarrow: '⇒', implies: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', iff: '⇔',
  mapsto: '↦', longrightarrow: '⟶', rightleftharpoons: '⇌',
  equiv: '≡', cong: '≅', sim: '∼', simeq: '≃', propto: '∝', ll: '≪', gg: '≫',
  lt: '<', gt: '>', ast: '∗', star: '⋆', bullet: '•', oplus: '⊕', otimes: '⊗',
  forall: '∀', exists: '∃', nexists: '∄', neg: '¬', lnot: '¬', land: '∧', wedge: '∧',
  lor: '∨', vee: '∨', therefore: '∴', because: '∵', top: '⊤', bot: '⊥', vdash: '⊢',
  models: '⊨', notin: '∉', ni: '∋', subset: '⊂', supset: '⊃', subseteq: '⊆',
  supseteq: '⊇', setminus: '∖', emptyset: '∅', varnothing: '∅', mid: '∣', nmid: '∤',
  nabla: '∇', iint: '∬', iiint: '∭', oint: '∮', prime: '′', ell: 'ℓ', hbar: 'ℏ',
  triangle: '△', square: '□', nparallel: '∦', measuredangle: '∡',
  vert: '|', lvert: '|', rvert: '|', Vert: '‖', lVert: '‖', rVert: '‖',
  lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', langle: '⟨', rangle: '⟩',
  lbrace: '{', rbrace: '}', ldots: '…', dots: '…', cdots: '⋯', vdots: '⋮', ddots: '⋱',
}
// Commands that only change spacing or size and can be dropped.
const IGNORED = new Set([
  'left', 'right', 'displaystyle', 'textstyle', 'limits', 'nolimits', 'quad', 'qquad',
  'big', 'Big', 'bigg', 'Bigg',
])
const WORDS = new Set([
  'text', 'textbf', 'textit', 'mathrm', 'mathbf', 'mathit', 'mathsf', 'operatorname',
  'boldsymbol',
])
const STACKED = new Set(['overset', 'underset', 'stackrel'])
const MARKS = {
  bar: '̄', overline: '̅', vec: '⃗', overrightarrow: '⃗',
  hat: '̂', widehat: '̂', tilde: '̃', widetilde: '̃',
  dot: '̇', ddot: '̈', overleftrightarrow: '⃡', overgroup: '̑',
}
const DOUBLE_STRUCK = { N: 'ℕ', Z: 'ℤ', Q: 'ℚ', R: 'ℝ', C: 'ℂ', P: 'ℙ' }
const ENVIRONMENTS = {
  matrix: ['[', ']'], bmatrix: ['[', ']'], pmatrix: ['(', ')'], Bmatrix: ['{', '}'],
  vmatrix: ['|', '|'], Vmatrix: ['‖', '‖'], cases: ['{', ''],
}
const ESCAPED = { '|': '‖', '\\': '; ' }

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

function rootToPlain(index, inside) {
  if (index === '3') return `∛${inside}`
  if (index === '4') return `∜${inside}`
  if (index && index !== '2') return `${inside}^(1/${index})`
  return `√${inside}`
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
        out += /[,;:! ]/.test(next) ? ' ' : (ESCAPED[next] ?? next)
        i += 2
        continue
      }
      i += name.length + 1
      if (name === 'frac' || name === 'dfrac' || name === 'tfrac') {
        const [top, afterTop] = readArgument(source, i)
        const [bottom, afterBottom] = readArgument(source, afterTop)
        out += `${wrap(latexToPlain(top))}/${wrap(latexToPlain(bottom))}`
        i = afterBottom
      } else if (name === 'binom' || name === 'dbinom' || name === 'tbinom') {
        const [total, afterTotal] = readArgument(source, i)
        const [chosen, afterChosen] = readArgument(source, afterTotal)
        out += `C(${latexToPlain(total)}, ${latexToPlain(chosen)})`
        i = afterChosen
      } else if (name === 'sqrt') {
        const close = source[i] === '[' ? source.indexOf(']', i) : -1
        const index = close > 0 ? latexToPlain(source.slice(i + 1, close)) : ''
        const [radicand, after] = readArgument(source, close > 0 ? close + 1 : i)
        out += rootToPlain(index, wrap(latexToPlain(radicand)))
        i = after
      } else if (name === 'begin') {
        const [environment, afterName] = readArgument(source, i)
        const end = source.indexOf(`\\end{${environment}}`, afterName)
        const body = source.slice(afterName, end < 0 ? source.length : end)
        const [open, close] = ENVIRONMENTS[environment] ?? ['', '']
        const rows = body
          .split('\\\\')
          .map((row) => row.split('&').map(latexToPlain).filter(Boolean).join(', '))
          .filter(Boolean)
        out += `${open}${rows.join('; ')}${close}`
        i = end < 0 ? source.length : end + environment.length + 6
      } else if (name in MARKS) {
        const [marked, after] = readArgument(source, i)
        out += [...latexToPlain(marked)]
          .map((char) => (char === ' ' ? char : char + MARKS[name]))
          .join('')
        i = after
      } else if (name === 'mathbb') {
        const [letter, after] = readArgument(source, i)
        out += DOUBLE_STRUCK[letter] ?? letter
        i = after
      } else if (WORDS.has(name)) {
        const [words, after] = readArgument(source, i)
        out += words
        i = after
      } else if (STACKED.has(name)) {
        const [, afterTop] = readArgument(source, i)
        const [base, after] = readArgument(source, afterTop)
        out += latexToPlain(base)
        i = after
      } else if (name in SYMBOLS) {
        out += SYMBOLS[name]
      } else if (!IGNORED.has(name)) {
        out += name
      } else if (source[i] === '.' && (name === 'left' || name === 'right')) {
        i++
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
