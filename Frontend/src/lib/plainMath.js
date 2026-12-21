const SUPERSCRIPTS = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7',
  '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '-', 'ⁿ': 'n', 'ⁱ': 'i',
}
const SUBSCRIPTS = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7',
  '₈': '8', '₉': '9', '₊': '+', '₋': '-', 'ₙ': 'n', 'ᵢ': 'i', 'ⱼ': 'j', 'ₖ': 'k',
}
const SUP = Object.keys(SUPERSCRIPTS).join('')
const SUB = Object.keys(SUBSCRIPTS).join('')

const FUNCTIONS = {
  log: '\\log', ln: '\\ln', lg: '\\lg', sin: '\\sin', cos: '\\cos', tan: '\\tan',
  exp: '\\exp', lim: '\\lim', max: '\\max', min: '\\min', gcd: '\\gcd', det: '\\det',
  lcm: '\\operatorname{lcm}',
}
const OPERATORS = new Set(['+', '-', '−', '=', '<', '>', '≤', '≥', '≠', '×', '·', '*', '/', '÷', '±', '≈'])

const MATH_CHARS = new RegExp(
  `^[A-Za-z0-9 ()+\\-−*/=<>^_{}.,'|≤≥≠×·÷±≈∞√′\\u0391-\\u03A9\\u03B1-\\u03C9${SUP}${SUB}]+$`,
)
const CODE = /==|=>|->|<-|\+\+|--|\|\||\/\/|\.\w+\(|^\.|\.$/
const SCRIPT = '(?:-?\\d+(?:\\.\\d+)?(?![A-Za-z])|[A-Za-z](?![A-Za-z0-9])|\\{[^{}]+\\}|\\([^()]+\\))'
const SEEDS = [
  new RegExp(`(?:(?<![A-Za-z])[A-Za-z]|(?<![A-Za-z0-9.])\\d+(?:\\.\\d+)?|\\))\\^${SCRIPT}`),
  /(?<![A-Za-z])[A-Za-z]_(?:\d+(?![A-Za-z])|[A-Za-z](?![A-Za-z0-9])|\{[^{}]+\})/,
  new RegExp(`(?:(?<![A-Za-z])[a-z]|[0-9)])[${SUP}]+`),
  new RegExp(`(?<![A-Za-z])[a-z][${SUB}]+`),
  /(?<![A-Za-z])(?:log|lg)(?:_(?:\d+|[A-Za-z]|\{[^{}]+\})|[₀-₉]+)/,
]
const LOG_HEAD = /^(?:log|lg|ln)(?:_(?:\d+|[A-Za-z]|\{[^{}]+\})|[₀-₉]+)?$/
const CALL = /^[A-Za-z]\([^()]*\)$/
const WORD_LIKE = /^(?:a|A|I)$/
const NUMBER = /^\d+(?:\.\d+)?$/
const UNIT = new RegExp(`^[A-Za-z/]+(?:\\^\\S+|[${SUP}]+)$`)
const AMBIGUOUS = /[A-Za-z0-9)}\]]\^[A-Za-z0-9({]/
const CODE_WORDS = /\b(?:xor|bitwise|operators?|code|programming|regex|syntax|compiler|boolean)\b/i
const LANGUAGES = /\b(?:Java(?:Script)?|Python|Ruby|Rust|TypeScript|[Ii]n C)\b|C\+\+|C#/
const isCode = (text) => CODE_WORDS.test(text) || LANGUAGES.test(text)

const count = (text, char) => text.split(char).length - 1
const opens = (text) => count(text, '(') - count(text, ')')

function wrapsWhole(text) {
  if (!text.startsWith('(') || !text.endsWith(')')) return false
  let depth = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') depth++
    else if (text[i] === ')' && --depth === 0 && i < text.length - 1) return false
  }
  return depth === 0
}

function splitToken(word) {
  let pre = ''
  let core = word
  let post = ''
  for (;;) {
    const trailing = core.match(/[.,;:?!"”’]$/)?.[0]
    if (trailing) {
      post = trailing + post
      core = core.slice(0, -1)
    } else if (core.endsWith(')') && opens(core) < 0) {
      post = ')' + post
      core = core.slice(0, -1)
    } else break
  }
  for (;;) {
    const leading = core.match(/^["“‘]/)?.[0]
    if (leading) {
      pre += leading
      core = core.slice(1)
    } else if (core.startsWith('(') && opens(core) > 0) {
      pre += '('
      core = core.slice(1)
    } else break
  }
  if (wrapsWhole(core) && core.length > 2) {
    pre += '('
    post = ')' + post
    core = core.slice(1, -1)
  }
  return { pre, core, post }
}

function lettersOk(core) {
  return [...core.matchAll(/[A-Za-z]{2,}/g)].every(
    ({ 0: run, index }) => run in FUNCTIONS || (/^[a-z]{2,3}$/.test(run) && /\d/.test(core[index - 1] ?? '')),
  )
}

function isMath(core) {
  return (
    core !== '' &&
    MATH_CHARS.test(core) &&
    !CODE.test(core) &&
    /[A-Za-z0-9\u0391-\u03C9]/.test(core) &&
    lettersOk(core)
  )
}

const hasSeed = (core, codeContext = false) =>
  isMath(core) && SEEDS.some((seed, index) => !(codeContext && index === 0) && seed.test(core))

const scripted = (marker, value) => `${marker}{${value}}`

export function plainToLatex(plain) {
  return plain
    .replace(/<=/g, '\\le ')
    .replace(/>=/g, '\\ge ')
    .replace(new RegExp(`[${SUP}]+`, 'g'), (run) =>
      scripted('^', [...run].map((c) => SUPERSCRIPTS[c]).join('')),
    )
    .replace(new RegExp(`[${SUB}]+`, 'g'), (run) =>
      scripted('_', [...run].map((c) => SUBSCRIPTS[c]).join('')),
    )
    .replace(
      /([\^_])(?:\(([^()]+)\)|(-?\d+(?:\.\d+)?)|([A-Za-z]))/g,
      (_, marker, group, number, letter) => scripted(marker, group ?? number ?? letter),
    )
    .replace(/(?<![A-Za-z\\])(log|lg|ln|sin|cos|tan|exp|lim|max|min|gcd|det|lcm)(?![A-Za-z])/g, (name) => FUNCTIONS[name])
    .replace(/\*/g, ' \\cdot ')
    .replace(/\s+/g, ' ')
    .trim()
}

const OPERATOR_CHARS = '+\\-−=<>≤≥≠×·*/÷±≈'
const AFTER_MATH = new RegExp(`^\\s*[${OPERATOR_CHARS}]\\s*[\\p{L}\\p{N}(]`, 'u')
const BEFORE_MATH = new RegExp(`[\\p{L}\\p{N})]\\s*[${OPERATOR_CHARS}]\\s*$`, 'u')

export function hasAmbiguousMath(text) {
  return AMBIGUOUS.test(text) && !isCode(text)
}

export function hasDanglingOperator(text, { afterMath, beforeMath }) {
  return (afterMath && AFTER_MATH.test(text)) || (beforeMath && BEFORE_MATH.test(text))
}

function groupParentheses(words, gaps) {
  const tokens = []
  let i = 0
  while (i < words.length) {
    let joined = null
    if (opens(words[i]) > 0) {
      let text = words[i]
      for (let j = i + 1; j < Math.min(words.length, i + 8); j++) {
        text += ' ' + words[j]
        if (opens(text) === 0) {
          const { core } = splitToken(text)
          if (isMath(core)) joined = { word: text, end: j }
          break
        }
      }
    }
    if (joined) {
      tokens.push({ word: joined.word, gap: gaps[joined.end] })
      i = joined.end + 1
    } else {
      tokens.push({ word: words[i], gap: gaps[i] })
      i++
    }
  }
  return tokens
}

export function wrapPlainMath(text) {
  if (!/[\^_]|[A-Za-z]\(|log|ln|lg/.test(text) && !new RegExp(`[${SUP}${SUB}]`).test(text)) {
    return text
  }
  const pieces = text.split(/(\s+)/)
  const words = pieces.filter((_, index) => index % 2 === 0)
  const gaps = pieces.filter((_, index) => index % 2 === 1)
  const tokens = groupParentheses(words, gaps).map((token) => ({ ...token, ...splitToken(token.word) }))
  const codeContext = isCode(text)

  const isOperator = (k) => tokens[k] && OPERATORS.has(tokens[k].word)
  const isOperand = (k) => tokens[k] && isMath(tokens[k].core)
  const takesArgument = (k) =>
    LOG_HEAD.test(tokens[k].core) &&
    tokens[k].post === '' &&
    isOperand(k + 1) &&
    tokens[k + 1].pre === '' &&
    !WORD_LIKE.test(tokens[k + 1].core)
  const startsSpan = (k) => {
    const token = tokens[k]
    if (k > 0 && NUMBER.test(tokens[k - 1].core) && UNIT.test(token.core)) return false
    if (hasSeed(token.core, codeContext) || takesArgument(k)) return true
    return (
      CALL.test(token.core) &&
      token.post === '' &&
      isOperator(k + 1) &&
      tokens[k + 1].word === '=' &&
      isOperand(k + 2) &&
      tokens[k + 2].pre === ''
    )
  }

  let out = ''
  let done = 0
  for (let k = 0; k < tokens.length; k++) {
    if (!tokens[k].core || !startsSpan(k)) continue
    let start = k
    let end = k
    if (takesArgument(k)) end = k + 1
    while (
      tokens[end].post === '' &&
      isOperator(end + 1) &&
      isOperand(end + 2) &&
      tokens[end + 2].pre === ''
    ) {
      end += 2
    }
    while (
      tokens[start].pre === '' &&
      start - 2 >= done &&
      isOperator(start - 1) &&
      isOperand(start - 2) &&
      tokens[start - 2].post === ''
    ) {
      start -= 2
    }
    for (let m = done; m < start; m++) out += tokens[m].word + (tokens[m].gap ?? '')
    const inner = [tokens[start].core]
    for (let m = start + 1; m < end; m++) inner.push(tokens[m].word)
    if (end > start) inner.push(tokens[end].core)
    out += `${tokens[start].pre}\\(${plainToLatex(inner.join(' '))}\\)${tokens[end].post}${tokens[end].gap ?? ''}`
    done = end + 1
    k = end
  }
  for (let m = done; m < tokens.length; m++) out += tokens[m].word + (tokens[m].gap ?? '')
  return out
}
