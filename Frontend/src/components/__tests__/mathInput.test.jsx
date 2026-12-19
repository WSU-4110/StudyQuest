import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import MathInput from '../MathInput.jsx'
import { SYMBOL_GROUPS, insertAt, symbolParts } from '../../lib/mathSymbols.js'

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
    fireEvent.click(screen.getByRole('button', { name: 'Calculus' }))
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

  it('types symbols into the template box clicked last, from any group', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    fireEvent.click(screen.getByRole('button', { name: 'Math symbols' }))
    fireEvent.click(screen.getByRole('button', { name: /Root/ }))
    fireEvent.click(screen.getByRole('button', { name: 'π' }))
    expect(screen.getByLabelText('Under the root')).toHaveValue('π')

    act(() => screen.getByLabelText('Root number (optional)').focus())
    fireEvent.click(screen.getByRole('button', { name: 'Greek' }))
    fireEvent.click(screen.getByRole('button', { name: 'θ' }))
    expect(screen.getByLabelText('Root number (optional)')).toHaveValue('θ')
    expect(onChange).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Insert' }))
    expect(onChange).toHaveBeenLastCalledWith('x\\(\\sqrt[θ]{π}\\)')
    expect(screen.queryByRole('button', { name: 'Insert' })).toBeNull()
  })

  it('uses LaTeX function names inside a template and plain ones in the box', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    fireEvent.click(screen.getByRole('button', { name: 'Math symbols' }))
    fireEvent.click(screen.getByRole('button', { name: 'Functions' }))
    fireEvent.click(screen.getByRole('button', { name: 'sin' }))
    expect(onChange).toHaveBeenLastCalledWith('xsin(')

    fireEvent.click(screen.getByRole('button', { name: /Logarithm/ }))
    act(() => screen.getByLabelText('Of').focus())
    fireEvent.click(screen.getByRole('button', { name: 'cos' }))
    expect(screen.getByLabelText('Of')).toHaveValue('\\cos(')
  })

  it('builds a matrix from a grid that follows the chosen size', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    fireEvent.click(screen.getByRole('button', { name: 'Math symbols' }))
    fireEvent.click(screen.getByRole('button', { name: 'Matrices' }))
    fireEvent.click(screen.getByRole('button', { name: /Matrix/ }))
    expect(screen.getAllByLabelText(/^Row \d, column \d$/)).toHaveLength(4)

    fireEvent.change(screen.getByLabelText('Rows'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Columns'), { target: { value: '3' } })
    const cells = screen.getAllByLabelText(/^Row \d, column \d$/)
    expect(cells).toHaveLength(3)
    expect(screen.getByRole('button', { name: 'Insert' })).toBeDisabled()

    cells.forEach((cell, index) => fireEvent.change(cell, { target: { value: String(index + 1) } }))
    fireEvent.click(screen.getByRole('button', { name: 'Insert' }))
    expect(onChange).toHaveBeenLastCalledWith('x\\(\\begin{bmatrix} 1 & 2 & 3 \\end{bmatrix}\\)')
  })

  it('offers every group of symbols', () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Math symbols' }))

    for (const group of SYMBOL_GROUPS) {
      fireEvent.click(screen.getByRole('button', { name: group.label }))
      expect(screen.getByRole('button', { name: group.label })).toHaveAttribute('aria-pressed', 'true')
      for (const symbol of group.symbols) {
        expect(screen.getByRole('button', { name: symbolParts(symbol).show })).toBeInTheDocument()
      }
    }
  })
})
