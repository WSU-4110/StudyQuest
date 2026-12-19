import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import {
  MathField,
  MathToolsButton,
  MathToolsPanel,
  MathToolsProvider,
} from '../MathTools.jsx'

afterEach(cleanup)

function Page() {
  const [values, setValues] = useState(['x', 'y'])
  const [showSecond, setShowSecond] = useState(true)
  return (
    <MathToolsProvider>
      {values.map((value, index) =>
        index === 1 && !showSecond ? null : (
          <MathField
            key={index}
            aria-label={`Box ${index + 1}`}
            value={value}
            onChange={(next) =>
              setValues((prev) => prev.map((old, i) => (i === index ? next : old)))
            }
          />
        ),
      )}
      <button type="button" onClick={() => setShowSecond(false)}>
        Remove box 2
      </button>
      <MathToolsPanel />
      <MathToolsButton />
    </MathToolsProvider>
  )
}

const box = (number) => screen.getByLabelText(`Box ${number}`)
const openTools = () => fireEvent.click(screen.getByRole('button', { name: 'Math' }))
const clickIn = (field) => act(() => field.focus())

describe('Shared math button', () => {
  it('is one button for every box', () => {
    render(<Page />)

    expect(screen.getAllByRole('button', { name: 'Math' })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: '²' })).not.toBeInTheDocument()
  })

  it('asks you to click in a box before it can type anything', () => {
    render(<Page />)
    openTools()

    expect(screen.getByText('Click in a text box first.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '²' })).toBeDisabled()
  })

  it('types into the box clicked last, at the cursor', () => {
    render(<Page />)

    clickIn(box(2))
    openTools()
    fireEvent.click(screen.getByRole('button', { name: '²' }))
    expect(box(2)).toHaveValue('y²')
    expect(box(1)).toHaveValue('x')

    clickIn(box(1))
    box(1).setSelectionRange(0, 0)
    fireEvent.click(screen.getByRole('button', { name: 'Greek' }))
    fireEvent.click(screen.getByRole('button', { name: 'θ' }))
    expect(box(1)).toHaveValue('θx')
    expect(box(2)).toHaveValue('y²')
  })

  it('highlights the box it will type into while open', () => {
    render(<Page />)

    clickIn(box(2))
    expect(box(2)).not.toHaveClass('math-target')

    openTools()
    expect(box(2)).toHaveClass('math-target')
    expect(box(1)).not.toHaveClass('math-target')
    expect(screen.queryByText('Click in a text box first.')).not.toBeInTheDocument()
  })

  it('puts a built fraction into the box clicked last', () => {
    render(<Page />)

    clickIn(box(1))
    openTools()
    fireEvent.click(screen.getByRole('button', { name: /Fraction/ }))
    fireEvent.change(screen.getByLabelText('Top'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('Bottom'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Insert' }))

    expect(box(1)).toHaveValue('x\\(\\frac{3}{4}\\)')
    expect(screen.getByText('Shows as:')).toBeInTheDocument()
  })

  it('puts a template inside math that is already there', () => {
    render(<Page />)

    clickIn(box(1))
    openTools()
    fireEvent.click(screen.getByRole('button', { name: /Fraction/ }))
    fireEvent.change(screen.getByLabelText('Top'), { target: { value: 'a' } })
    fireEvent.change(screen.getByLabelText('Bottom'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Insert' }))
    expect(box(1)).toHaveValue('x\\(\\frac{a}{4}\\)')

    box(1).setSelectionRange(10, 10)
    fireEvent.click(screen.getByRole('button', { name: /Root/ }))
    fireEvent.change(screen.getByLabelText('Under the root'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Insert' }))
    expect(box(1)).toHaveValue('x\\(\\frac{a\\sqrt{2}}{4}\\)')
  })

  it('forgets a box that is removed', () => {
    render(<Page />)

    clickIn(box(2))
    openTools()
    fireEvent.click(screen.getByRole('button', { name: 'Remove box 2' }))

    expect(screen.getByRole('button', { name: '²' })).toBeDisabled()
  })
})

describe('Default target', () => {
  function Card() {
    const [question, setQuestion] = useState('')
    const [answer, setAnswer] = useState('')
    return (
      <MathToolsProvider>
        <MathField aria-label="Question" value={question} onChange={setQuestion} defaultTarget />
        <MathField aria-label="Answer" value={answer} onChange={setAnswer} />
        <MathToolsPanel />
        <MathToolsButton />
      </MathToolsProvider>
    )
  }

  it('types into the default box until another box is clicked', () => {
    render(<Card />)
    openTools()

    fireEvent.click(screen.getByRole('button', { name: '²' }))
    expect(screen.getByLabelText('Question')).toHaveValue('²')

    clickIn(screen.getByLabelText('Answer'))
    fireEvent.click(screen.getByRole('button', { name: '³' }))
    expect(screen.getByLabelText('Answer')).toHaveValue('³')
    expect(screen.getByLabelText('Question')).toHaveValue('²')
  })
})
