// Forgiving short-answer matching that runs in the browser, so it is instant
// and free. It accepts small typos but not answers that mean something else;
// different wording is left for the AI check in gradeAnswers.js.

import { mathToPlain } from './mathMarkup.js'

// Only before a word, so the "a" in "a + b" stays.
const LEADING_ARTICLE = /^(the|a|an) (?=\p{L})/u

const SUPERSCRIPTS = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6',
  '⁷': '7', '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '−', 'ⁿ': 'n',
}
const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉'

// x² -> x^2 so either way of typing a power matches. H₂O -> H2O.
function plainScripts(text) {
  return text
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ]+/gu, (run) =>
      `^${[...run].map((c) => SUPERSCRIPTS[c]).join('')}`,
    )
    .replace(/[₀-₉]/gu, (c) => String(SUBSCRIPTS.indexOf(c)))
}

// "The U.S.A.!" -> "usa", "Café-au-lait" -> "cafe au lait", "x² ≤ -3.5" ->
// "x^2 ≤ −3.5", "\(\frac{x+1}{2}\)" -> "(x+1)/2". Math symbols, brackets,
// decimal points and minus signs are kept.
export function simplifyAnswer(value) {
  return plainScripts(
    mathToPlain(value)
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase(),
  )
    .replace(/['’]/g, '')
    .replace(/(?<!\p{N})\.|\.(?!\p{N})/gu, '')
    .replace(/[-−](?=\p{N})|(?<=\p{N})[-−]/gu, '−')
    .replace(/[^\p{L}\p{N}\p{Sm}^/.()]+/gu, ' ')
    .trim()
    .replace(LEADING_ARTICLE, '')
}

// Optimal string alignment distance: insertions, deletions, substitutions and
// swapping two neighbouring letters each count as one edit.
export function editDistance(a, b) {
  const rows = a.length + 1
  const cols = b.length + 1
  const d = Array.from({ length: rows }, (_, i) => {
    const row = new Array(cols).fill(0)
    row[0] = i
    return row
  })
  for (let j = 0; j < cols; j++) d[0][j] = j

  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
      }
    }
  }
  return d[a.length][b.length]
}

// Short answers must be exact: one letter turns "cat" into "car". Longer ones
// allow one typo; two would let "increase" pass for "decrease".
function allowedTypos(length) {
  if (length <= 4) return 0
  if (length < 16) return 1
  return 2
}

const numbersIn = (text) => (text.match(/\p{N}+/gu) ?? []).join(' ')
const symbolsIn = (text) => (text.match(/[\p{Sm}^/]/gu) ?? []).join('')

export function isCloseMatch(response, expected) {
  const given = simplifyAnswer(response)
  const wanted = simplifyAnswer(expected)

  // Answers made only of punctuation or an article simplify to nothing.
  if (!wanted) {
    const exact = (v) => String(v ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
    return exact(response) !== '' && exact(response) === exact(expected)
  }
  if (!given) return false

  // 1945 vs 1946, or x < 5 vs x ≤ 5, is a different answer, not a typo.
  if (numbersIn(given) !== numbersIn(wanted)) return false
  if (symbolsIn(given) !== symbolsIn(wanted)) return false

  const a = given.replace(/ /g, '')
  const b = wanted.replace(/ /g, '')
  if (a === b) return true
  return editDistance(a, b) <= allowedTypos(b.length)
}
