import katex from 'katex'
import { cleanMathText, hasUnclearMath, splitMath } from './mathMarkup.js'

export const MAX_REPAIRS = 40

export function mathProblems(text) {
  const problems = []
  for (const part of splitMath(text)) {
    if (part.type !== 'math') continue
    try {
      katex.renderToString(part.value, {
        throwOnError: true,
        strict: 'ignore',
        displayMode: Boolean(part.display),
      })
    } catch (err) {
      problems.push(`${part.value}: ${String(err?.message ?? err).replace(/^KaTeX parse error: /, '')}`)
    }
  }
  if (hasUnclearMath(text)) problems.push('Has notation outside \\( \\) that may be math')
  return problems
}

function textFields(card) {
  const fields = [['question', card.question]]
  if (typeof card.answer === 'string') fields.push(['answer', card.answer])
  if (Array.isArray(card.options)) {
    card.options.forEach((option, index) => fields.push([index, option]))
  }
  return fields.filter(([, value]) => typeof value === 'string')
}

function withField(card, field, value) {
  if (typeof field === 'number') {
    const options = [...card.options]
    options[field] = value
    return { ...card, options }
  }
  return { ...card, [field]: value }
}

export function cleanCardMath(card) {
  return textFields(card).reduce(
    (cleaned, [field, value]) => withField(cleaned, field, cleanMathText(value)),
    card,
  )
}

export function findMathProblems(cards) {
  return cards.flatMap((card, cardIndex) =>
    textFields(card)
      .map(([field, text]) => ({ cardIndex, field, text, problems: mathProblems(text) }))
      .filter((entry) => entry.problems.length > 0),
  )
}

const wordsOutsideMath = (text) =>
  splitMath(text)
    .filter((part) => part.type === 'text')
    .flatMap((part) => part.value.toLowerCase().match(/\p{L}{3,}/gu) ?? [])

function keepsWording(original, repaired) {
  const words = wordsOutsideMath(original)
  if (words.length === 0) return true
  const kept = new Set(repaired.toLowerCase().match(/\p{L}{3,}/gu) ?? [])
  return words.filter((word) => kept.has(word)).length / words.length >= 0.8
}

export function applyMathRepairs(cards, broken, fixed) {
  const repaired = [...cards]
  broken.forEach(({ cardIndex, field, text: original }, index) => {
    if (typeof fixed?.[index] !== 'string' || !fixed[index].trim()) return
    const text = cleanMathText(fixed[index].trim())
    if (mathProblems(text).length === 0 && keepsWording(original, text)) {
      repaired[cardIndex] = withField(repaired[cardIndex], field, text)
    }
  })
  return repaired
}
