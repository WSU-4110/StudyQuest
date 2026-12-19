const named = (show, text, tex) => ({ show, text, tex })
const call = (name, tex = `\\${name}`) => named(name, `${name}(`, `${tex}(`)

export const SYMBOL_GROUPS = [
  {
    label: 'Common',
    templates: ['fraction', 'power', 'root'],
    symbols: ['²', '³', '×', '÷', '±', '·', '√', 'π', '°', '≠', '≈', '≤', '≥', '∞', '½', '¼', '¾', '→'],
  },
  {
    label: 'Powers',
    templates: ['power', 'scientific'],
    symbols: [
      '⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹', '⁺', '⁻', '⁼', '⁽', '⁾', 'ⁿ', 'ˣ', 'ʸ', 'ⁱ', '⁻¹', '⁻²',
    ],
  },
  {
    label: 'Subscripts',
    templates: ['subscript'],
    symbols: [
      '₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉', '₊', '₋', '₌', '₍', '₎', 'ₐ', 'ₑ', 'ᵢ', 'ⱼ', 'ₖ', 'ₘ', 'ₙ', 'ₓ',
    ],
  },
  {
    label: 'Algebra',
    templates: ['fraction', 'root', 'absolute', 'logarithm', 'piecewise', 'system', 'repeating'],
    symbols: [
      '×', '÷', '±', '∓', '·', '∗', '≠', '≈', '≡', '≤', '≥', '≪', '≫', '∝', '∞', '‰', '√', '∛', '∜',
      '½', '⅓', '⅔', '¼', '¾', '⅕', '⅛', '…', '⌊', '⌋', '⌈', '⌉',
    ],
  },
  {
    label: 'Calculus',
    templates: ['limit', 'derivative', 'integral', 'evaluated', 'summation', 'product'],
    symbols: ['∑', '∏', '∫', '∬', '∭', '∮', '∂', '∇', '∆', '′', '″', '‴', '→', '∞', 'ε', 'δ', '∘'],
  },
  {
    label: 'Geometry',
    templates: ['accent'],
    symbols: [
      '°', '′', '″', '∠', '∡', '∟', '△', '▱', '□', '○', '⊙', '⊥', '∥', '∦', '≅', '≇', '∼', '≈', 'π', '⌒',
      '↔', '→', 'θ', 'α', 'β', 'γ', 'φ',
    ],
  },
  {
    label: 'Functions',
    templates: ['logarithm'],
    symbols: [
      call('sin'), call('cos'), call('tan'), call('csc'), call('sec'), call('cot'),
      named('sin⁻¹', 'sin⁻¹(', '\\sin^{-1}('), named('cos⁻¹', 'cos⁻¹(', '\\cos^{-1}('),
      named('tan⁻¹', 'tan⁻¹(', '\\tan^{-1}('),
      call('sinh'), call('cosh'), call('tanh'), call('log'), call('ln'), call('exp'),
      call('max'), call('min'), call('gcd'), call('lcm', '\\operatorname{lcm}'),
      named('lim', 'lim ', '\\lim '), named('mod', ' mod ', ' \\bmod '),
      'f(x)', 'g(x)', 'f⁻¹(x)',
    ],
  },
  {
    label: 'Sets & logic',
    symbols: [
      '∈', '∉', '∋', '⊂', '⊃', '⊆', '⊇', '⊄', '∪', '∩', '∖', '∅', 'ℕ', 'ℤ', 'ℚ', 'ℝ', 'ℂ',
      '∀', '∃', '∄', '¬', '∧', '∨', '⊕', '⇒', '⇔', '∴', '∵', '⊤', '⊥', '⊢', '⊨', '∣', '∤',
    ],
  },
  {
    label: 'Statistics',
    templates: ['choose', 'accent', 'summation'],
    symbols: [
      'μ', 'σ', 'σ²', 'ρ', 'χ²', 'x̄', 'ȳ', 'p̂', 'ŷ', 'Σ', '∩', '∪', '≈', '±', '∼',
      '∝', 'α', 'β', 'λ',
    ],
  },
  {
    label: 'Matrices',
    templates: ['matrix', 'accent'],
    symbols: ['·', '×', '⊗', '⊕', 'ᵀ', '⁻¹', '‖', '⟨', '⟩', 'î', 'ĵ', 'k̂', 'λ', '∇'],
  },
  {
    label: 'Arrows',
    symbols: ['→', '←', '↔', '↑', '↓', '↗', '↘', '↙', '↖', '⇒', '⇐', '⇔', '↦', '⟶', '⇌', '↺', '↻'],
  },
  {
    label: 'Greek',
    symbols: [
      'α', 'β', 'γ', 'δ', 'ε', 'ζ', 'η', 'θ', 'ι', 'κ', 'λ', 'μ', 'ν', 'ξ', 'ο', 'π', 'ρ', 'σ', 'τ', 'υ',
      'φ', 'χ', 'ψ', 'ω', 'ϵ', 'ϑ', 'ϕ', 'ς', 'Γ', 'Δ', 'Θ', 'Λ', 'Ξ', 'Π', 'Σ', 'Φ', 'Ψ', 'Ω',
    ],
  },
]

export const symbolParts = (symbol) =>
  typeof symbol === 'string' ? { show: symbol, text: symbol, tex: symbol } : symbol

export function insertAt(value, text, start, end = start) {
  const from = Math.max(0, Math.min(start ?? value.length, value.length))
  const to = Math.max(from, Math.min(end ?? from, value.length))
  return { value: value.slice(0, from) + text + value.slice(to), caret: from + text.length }
}

function insideMath(value, caret) {
  const before = value.slice(0, caret)
  const open = before.lastIndexOf('\\(')
  return open >= 0 && !before.includes('\\)', open) && value.includes('\\)', caret)
}

export function insertMathAt(value, text, start, end = start, tex = text) {
  const caret = Math.max(0, Math.min(start ?? value.length, value.length))
  if (!insideMath(value, caret)) return insertAt(value, text, start, end)
  const bare = /^\\\((.*)\\\)$/s.exec(tex)?.[1] ?? tex
  return insertAt(value, bare, start, end)
}
