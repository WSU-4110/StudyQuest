import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import BookIcon from '../BookIcon.jsx'

afterEach(cleanup)

function fills(index) {
  const { container } = render(<BookIcon index={index} />)
  const colors = [...container.querySelectorAll('rect')].map((rect) => rect.getAttribute('fill'))
  cleanup()
  return colors
}

describe('BookIcon', () => {
  it('gives neighbouring books different covers', () => {
    expect(fills(1)).not.toEqual(fills(0))
  })

  it('cycles back to the first cover after the last one', () => {
    expect(fills(5)).toEqual(fills(0))
  })

  it('draws every pixel with a colour', () => {
    expect(fills(0).every(Boolean)).toBe(true)
  })
})
