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
