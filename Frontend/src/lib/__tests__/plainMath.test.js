import { describe, expect, it } from 'vitest'
import { cleanMathText, hasUnclearMath, splitMath } from '../mathMarkup.js'
import { plainToLatex } from '../plainMath.js'

describe('cleanMathText with plain notation', () => {
  it('wraps the examples from Gemini replies', () => {
    expect(cleanMathText('n^2')).toBe('\\(n^{2}\\)')
    expect(cleanMathText('2^{n}')).toBe('\\(2^{n}\\)')
    expect(cleanMathText('log_2 n')).toBe('\\(\\log_{2} n\\)')
    expect(cleanMathText('\\Theta(n^2)')).toBe('\\(\\Theta(n^{2})\\)')
  })

  it('takes in a whole expression joined by operators', () => {
    expect(cleanMathText('Simplify 3n^2 + 2n + 1 steps')).toBe(
      'Simplify \\(3n^{2} + 2n + 1\\) steps',
    )
    expect(cleanMathText('Solve x² + 3x − 4 = 0.')).toBe('Solve \\(x^{2} + 3x − 4 = 0\\).')
    expect(cleanMathText('f(x) = x^2 + 1')).toBe('\\(f(x) = x^{2} + 1\\)')
    expect(cleanMathText('Evaluate 2^(n+1) - 1')).toBe('Evaluate \\(2^{n+1} - 1\\)')
  })

  it('reads recurrences, subscripts and big-O with a power', () => {
    expect(cleanMathText('T(n) = 2T(n/2) + n.')).toBe('\\(T(n) = 2T(n/2) + n\\).')
    expect(cleanMathText('Find x_1 and x_2.')).toBe('Find \\(x_{1}\\) and \\(x_{2}\\).')
    expect(cleanMathText('What is O(n^2 log n)?')).toBe('What is \\(O(n^{2} \\log n)\\)?')
    expect(cleanMathText('Binary search takes log_2 n steps')).toBe(
      'Binary search takes \\(\\log_{2} n\\) steps',
    )
  })

  it('turns Unicode powers and subscripts into LaTeX', () => {
    expect(cleanMathText('Is 10⁻³ small?')).toBe('Is \\(10^{-3}\\) small?')
    expect(cleanMathText('Let x₁ be the root')).toBe('Let \\(x_{1}\\) be the root')
  })

  it('does not wrap math twice', () => {
    const once = cleanMathText('Solve x^2 = 4 and \\(y^2 = 9\\)')
    expect(once).toBe('Solve \\(x^{2} = 4\\) and \\(y^2 = 9\\)')
    expect(cleanMathText(once)).toBe(once)
    expect(cleanMathText('\\(\\log_{2} n\\)')).toBe('\\(\\log_{2} n\\)')
  })

  it('leaves ordinary text, chemistry and units alone', () => {
    for (const text of [
      'Merge sort runs in O(n log n) time.',
      'Water is H₂O and CO₂ is carbon dioxide.',
      'Na⁺ ions move across it',
      'A 5 m² room',
      'g = 9.8 m/s^2 near Earth',
      'It costs $5 and $10',
      'the log a ticket',
      'e.g. this one',
    ]) {
      expect(cleanMathText(text)).toBe(text)
    }
  })

  it('leaves programming code alone', () => {
    for (const text of [
      'The variable file_name stores it',
      'Use snake_case names',
      'In C, a ^ b is XOR',
      'In C, a^b is XOR',
      'Python uses x**2 not x^2',
      'Call arr.length() first',
      'Open C:\\Users\\me',
    ]) {
      expect(cleanMathText(text)).toBe(text)
    }
  })

  it('flags notation it will not guess at', () => {
    expect(cleanMathText('E = mc^2')).toBe('E = mc^2')
    expect(hasUnclearMath('E = mc^2')).toBe(true)
    expect(hasUnclearMath('cos^2 x + sin^2 x = 1')).toBe(true)
    expect(hasUnclearMath('Solve x^2 = 4')).toBe(false)
    expect(hasUnclearMath('In C, a^b is XOR')).toBe(false)
  })
})

describe('display math', () => {
  it('splits \\[ \\] parts as display math', () => {
    expect(splitMath('Solve \\[x^{2} = 4\\] now')).toEqual([
      { type: 'text', value: 'Solve ' },
      { type: 'math', value: 'x^{2} = 4', display: true },
      { type: 'text', value: ' now' },
    ])
  })

  it('keeps \\[ \\] and turns $$ $$ into it', () => {
    expect(cleanMathText('\\[x^2\\] and \\(y\\)')).toBe('\\[x^2\\] and \\(y\\)')
    expect(cleanMathText('Sum: $$\\sum_{i=1}^{n} i$$')).toBe('Sum: \\[\\sum_{i=1}^{n} i\\]')
  })
})

describe('plainToLatex', () => {
  it('braces scripts and names functions', () => {
    expect(plainToLatex('n^2')).toBe('n^{2}')
    expect(plainToLatex('x²y₃')).toBe('x^{2}y_{3}')
    expect(plainToLatex('log_2 n')).toBe('\\log_{2} n')
    expect(plainToLatex('2*n')).toBe('2 \\cdot n')
  })
})
