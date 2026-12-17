export const SYMBOL_GROUPS = [
  { label: 'Powers', symbols: ['²', '³', 'ⁿ', '⁻¹', '⁰', '¹', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹', '⁺', '⁻'] },
  { label: 'Subscripts', symbols: ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'] },
  {
    label: 'Operators',
    symbols: ['×', '÷', '±', '·', '√', '∛', '≠', '≈', '≤', '≥', '∞', '°', '½', '¼', '¾', '∑', '∫', '∂', '→', '∠', '⊥', '∥', '∈', '∪', '∩'],
  },
  { label: 'Greek', symbols: ['α', 'β', 'γ', 'δ', 'ε', 'θ', 'λ', 'μ', 'π', 'σ', 'φ', 'ω', 'Δ', 'Θ', 'Π', 'Σ', 'Ω'] },
]

// value with text put in place of the selection from start to end.
export function insertAt(value, text, start, end = start) {
  const from = Math.max(0, Math.min(start ?? value.length, value.length))
  const to = Math.max(from, Math.min(end ?? from, value.length))
  return { value: value.slice(0, from) + text + value.slice(to), caret: from + text.length }
}
