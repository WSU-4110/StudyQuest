import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import PixelAvatar from '../PixelAvatar.jsx'

afterEach(cleanup)

describe('wing cosmetics', () => {
  it.each(['back/angel-wings', 'back/demon-wings', 'back/dark-cape', 'back/jetpack'])('draws %s behind the body', (asset) => {
    const { container } = render(<PixelAvatar equipped={{ back: asset }} />)

    const layers = [...container.querySelectorAll('svg.avatar > g')]
    expect(layers[0].dataset.layer).toBe('back')
    expect(layers[0].querySelectorAll('rect').length).toBeGreaterThan(0)
    expect(layers.map((layer) => layer.dataset.layer)).toContain('skin')
  })

  it.each(['back/angel-wings', 'back/demon-wings', 'back/dark-cape', 'back/jetpack'])('keeps %s mirrored on both sides', (asset) => {
    const { container } = render(<PixelAvatar equipped={{ back: asset }} />)

    const cells = new Set()
    for (const rect of container.querySelectorAll('[data-layer="back"] rect')) {
      const x = Number(rect.getAttribute('x'))
      const y = Number(rect.getAttribute('y'))
      const width = Number(rect.getAttribute('width'))
      const fill = rect.parentElement.getAttribute('fill')
      for (let i = 0; i < width; i += 1) cells.add(`${x + i},${y},${fill}`)
    }
    for (const cell of cells) {
      const [x, y, fill] = cell.split(',')
      expect(cells.has(`${31 - Number(x)},${y},${fill}`)).toBe(true)
    }
  })
})
