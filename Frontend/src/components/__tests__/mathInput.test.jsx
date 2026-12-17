import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import MathInput from '../MathInput.jsx'
import { insertAt } from '../../lib/mathSymbols.js'

afterEach(cleanup)

describe('insertAt', () => {
  it('inserts at the cursor and moves the cursor after the symbol', () => {
    expect(insertAt('x + 1', '²', 1)).toEqual({ value: 'x² + 1', caret: 2 })
  })

  it('replaces a selection', () => {
    expect(insertAt('a - b', '±', 2, 3)).toEqual({ value: 'a ± b', caret: 3 })
  })

  it('appends when there is no cursor position', () => {
    expect(insertAt('2', 'π', undefined)).toEqual({ value: '2π', caret: 2 })
  })
})

function Harness({ onChange = () => {}, ...props }) {
  const [value, setValue] = useState('x')
  return (
    <MathInput
      aria-label="Answer"
      value={value}
      onChange={(next) => {
        setValue(next)
        onChange(next)
      }}
      {...props}
    />
  )
}

describe('MathInput', () => {
  it('opens the symbol grid and types a symbol into the box', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    expect(screen.queryByRole('button', { name: 'θ' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Math symbols' }))
    fireEvent.click(screen.getByRole('button', { name: '²' }))

    expect(onChange).toHaveBeenLastCalledWith('x²')
    expect(screen.getByLabelText('Answer')).toHaveValue('x²')
  })

  it('cannot be opened while the box is read-only', () => {
    render(<Harness readOnly />)
    expect(screen.getByRole('button', { name: 'Math symbols' })).toBeDisabled()
  })
})

describe('MathInput builders', () => {
  it('inserts a fraction from its top and bottom', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    fireEvent.click(screen.getByRole('button', { name: 'Math symbols' }))
    fireEvent.click(screen.getByRole('button', { name: /Fraction/ }))
    fireEvent.change(screen.getByLabelText('Top'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('Bottom'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Insert' }))

    expect(onChange).toHaveBeenLastCalledWith('x\\(\\frac{3}{4}\\)')
    expect(screen.getByText('Shows as:')).toBeInTheDocument()
  })

  it('inserts a summation with both bounds when Enter is pressed', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    fireEvent.click(screen.getByRole('button', { name: 'Math symbols' }))
    fireEvent.click(screen.getByRole('button', { name: /Summation/ }))
    fireEvent.change(screen.getByLabelText('Top (upper bound)'), { target: { value: 'n' } })
    fireEvent.change(screen.getByLabelText('Bottom (lower bound)'), { target: { value: 'i=1' } })
    fireEvent.change(screen.getByLabelText('Expression'), { target: { value: 'i' } })
    fireEvent.keyDown(screen.getByLabelText('Expression'), { key: 'Enter' })

    expect(onChange).toHaveBeenLastCalledWith('x\\(\\sum_{i=1}^{n} i\\)')
  })

  it('keeps Insert disabled until the fraction is filled in', () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Math symbols' }))
    fireEvent.click(screen.getByRole('button', { name: /Fraction/ }))
    fireEvent.change(screen.getByLabelText('Top'), { target: { value: '3' } })
    expect(screen.getByRole('button', { name: 'Insert' })).toBeDisabled()
  })
})
