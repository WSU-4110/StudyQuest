import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import PixelAvatar from '../PixelAvatar.jsx'

afterEach(cleanup)

const cellsOf = (container) =>
  [...container.querySelectorAll('[data-layer="face"] rect')].map(
    (rect) => `${rect.getAttribute('x')},${rect.getAttribute('y')}`,
  )

describe('face cosmetics', () => {
  it.each(['face/heart-glasses', 'face/eye-patch', 'face/blush-stickers', 'face/flash-mask'])('draws %s over the hair', (asset) => {
    const { container } = render(<PixelAvatar equipped={{ face: asset }} />)

    const layers = [...container.querySelectorAll('svg.avatar > g')].map((layer) => layer.dataset.layer)
    expect(layers.indexOf('hair')).toBeLessThan(layers.indexOf('face'))
    expect(cellsOf(container).length).toBeGreaterThan(0)
  })

  it('covers both eyes with heart glasses and one eye with the eye patch', () => {
    const hearts = cellsOf(render(<PixelAvatar equipped={{ face: 'face/heart-glasses' }} />).container)
    expect(hearts).toEqual(expect.arrayContaining(['12,13', '19,13']))
    cleanup()

    const patch = cellsOf(render(<PixelAvatar equipped={{ face: 'face/eye-patch' }} />).container)
    expect(patch).toContain('19,13')
    expect(patch).not.toContain('12,13')
  })

  it('wraps the flash mask across the eyes and leaves the hair and mouth showing', () => {
    const { container } = render(<PixelAvatar equipped={{ face: 'face/flash-mask' }} />)

    const cells = cellsOf(container)
    expect(container.querySelector('[data-layer="hair"]')).toBeTruthy()
    expect(cells).toEqual(expect.arrayContaining(['8,10', '23,10', '12,13', '19,13']))
    expect(cells.some((cell) => Number(cell.split(',')[1]) < 8)).toBe(false)
    expect(cells).not.toContain('15,15')
  })

  it('covers the whole head with the dark vigilante cowl, ears included, and tucks short hair away', () => {
    const { container } = render(
      <PixelAvatar avatar={{ body: 'male', hair: 'short' }} equipped={{ face: 'face/dark-vigilante' }} />,
    )

    const cells = cellsOf(container)
    expect(container.querySelector('[data-layer="hair"]')).toBeNull()
    expect(cells).toEqual(expect.arrayContaining(['7,-3', '24,-3', '12,3', '8,10', '23,10', '12,13', '19,13']))
    expect(cells).not.toContain('15,15')
  })

  it('gives women with long hair one shared hair shape behind the dark vigilante cowl', () => {
    const layersFor = (hair) => {
      const { container } = render(
        <PixelAvatar avatar={{ body: 'female', hair }} equipped={{ face: 'face/dark-vigilante' }} />,
      )
      const html = container.querySelector('[data-layer="hair-back"]')?.innerHTML
      const names = [...container.querySelectorAll('svg.avatar > g')].map((layer) => layer.dataset.layer)
      cleanup()
      return { html, names }
    }

    const straight = layersFor('long-straight')
    const wavy = layersFor('wavy')
    expect(straight.html).toBeTruthy()
    expect(wavy.html).toBe(straight.html)
    expect(straight.names).not.toContain('hair')
    expect(straight.names.indexOf('hair-back')).toBeLessThan(straight.names.indexOf('skin'))
  })

  it('recolours the shared hair shape to the player\'s hair colour', () => {
    const shown = (hairColor) =>
      render(
        <PixelAvatar avatar={{ body: 'female', hair: 'wavy', hairColor }} equipped={{ face: 'face/dark-vigilante' }} />,
      ).container.querySelector('[data-layer="hair-back"]').innerHTML

    expect(shown('black')).not.toBe(shown('brown'))
  })

  it('keeps a man\'s own long hair, trimmed to below the cowl', () => {
    const { container } = render(
      <PixelAvatar avatar={{ body: 'male', hair: 'shaggy' }} equipped={{ face: 'face/dark-vigilante' }} />,
    )

    expect(container.querySelector('[data-layer="hair-back"]')).toBeNull()
    const hairRows = [...container.querySelectorAll('[data-layer="hair"] rect')].map((rect) => Number(rect.getAttribute('y')))
    expect(Math.min(...hairRows)).toBeGreaterThan(13)
  })

  it('keeps the blush stickers below the eyes', () => {
    const blush = cellsOf(render(<PixelAvatar equipped={{ face: 'face/blush-stickers' }} />).container)

    expect(blush.every((cell) => Number(cell.split(',')[1]) > 14)).toBe(true)
  })
})
