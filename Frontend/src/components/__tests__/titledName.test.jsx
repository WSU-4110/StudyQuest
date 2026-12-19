import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import TitledName, { titleKey } from '../TitledName.jsx'

describe('TitledName', () => {
  it('turns a title into a class key', () => {
    expect(titleKey('Veteran')).toBe('veteran')
    expect(titleKey('Quiz Master')).toBe('quiz-master')
    expect(titleKey(null)).toBe('')
  })

  it('shows the name with the effect class for the title', () => {
    render(<TitledName name="Maya" title="Study Legend" />)
    const name = screen.getByText('Maya')
    expect(name).toHaveClass('titled-name', 'titled-name--study-legend')
  })

  it('falls back to the plain name when there is no title', () => {
    render(<TitledName name="Maya" />)
    expect(screen.getByText('Maya').className).toBe('titled-name')
  })
})
