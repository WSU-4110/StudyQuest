import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import MathText from '../MathText.jsx'

afterEach(cleanup)

describe('MathText', () => {
  it('leaves text without math unchanged', () => {
    const { container } = render(<p><MathText text="Costs $5" /></p>)
    expect(container.querySelector('p').innerHTML).toBe('Costs $5')
  })

  it('draws a fraction with KaTeX', () => {
    const { container } = render(<MathText text={'Half is \\(\\frac{1}{2}\\)'} />)
    expect(container.textContent).toContain('Half is ')
    expect(container.querySelector('.katex .mfrac')).not.toBeNull()
  })

  it('shows links in the markup as plain text, not as links', () => {
    const { container } = render(
      <MathText text={'\\(\\href{javascript:alert(1)}{x}\\)'} />,
    )
    expect(container.querySelector('a')).toBeNull()
  })
})

describe('MathText display math and errors', () => {
  it('draws \\[ \\] math on its own line', () => {
    const { container } = render(<MathText text={'Solve \\[x^{2} = 4\\]'} />)
    expect(container.querySelector('.math-display .katex-display')).not.toBeNull()
  })

  it('draws plain notation like n^2 as math', () => {
    const { container } = render(<MathText text="Cost is n^2" />)
    expect(container.querySelector('.katex .msupsub')).not.toBeNull()
  })

  it('shows LaTeX that cannot be read as its source instead of an error', () => {
    const { container } = render(<MathText text={'Find \\(\\frac{1}{\\)'} />)
    expect(container.querySelector('.math-source').textContent).toBe('\\frac{1}{')
    expect(container.querySelector('.katex-error')).toBeNull()
  })
})
