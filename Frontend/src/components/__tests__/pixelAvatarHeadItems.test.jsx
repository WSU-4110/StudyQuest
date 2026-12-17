import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import PixelAvatar from '../PixelAvatar.jsx'
import ProfilePicture from '../ProfilePicture.jsx'

afterEach(cleanup)

const AVATAR = { body: 'male', hair: 'short' }

function layers(equipped) {
  const { container } = render(<PixelAvatar avatar={AVATAR} equipped={equipped} />)
  const groups = [...container.querySelectorAll('svg.avatar > g')]
  const found = Object.fromEntries(groups.map((layer) => [layer.dataset.layer, layer]))
  const order = groups.map((layer) => layer.dataset.layer)
  const hair = found.hair.innerHTML
  cleanup()
  return { found, order, hair }
}

describe('halo and horn cosmetics', () => {
  it.each(['head/angel-halo', 'head/demon-horns'])('draws %s on top of the hair', (asset) => {
    const { found, order } = layers({ hat: asset })

    expect(order.at(-1)).toBe('hat')
    expect(found.hat.querySelectorAll('rect').length).toBeGreaterThan(0)
  })

  it.each(['head/angel-halo', 'head/demon-horns'])('keeps the full hair under %s', (asset) => {
    const bare = layers({}).hair
    const withItem = layers({ hat: asset }).hair
    const underHat = layers({ hat: 'head/graduation-cap' }).hair

    expect(withItem).toBe(bare)
    expect(underHat).not.toBe(bare)
  })

  it.each(['head/angel-halo', 'head/demon-horns'])('draws %s above the top of the canvas', (asset) => {
    const { found } = layers({ hat: asset })
    const rows = [...found.hat.querySelectorAll('rect')].map((rect) => Number(rect.getAttribute('y')))

    expect(Math.min(...rows)).toBeLessThan(0)
  })

  it('floats the halo ring clear of the hair', () => {
    const { found } = layers({ hat: 'head/angel-halo' })
    const ring = found.hat.querySelectorAll('g:not([data-tone^="glow"]) > rect')

    expect(ring.length).toBeGreaterThan(0)
    for (const rect of ring) expect(Number(rect.getAttribute('y'))).toBeLessThan(-1)
  })

  it('pops only tall items out of the round profile picture', () => {
    const clipped = (hat) => {
      const { container } = render(<ProfilePicture avatar={AVATAR} equipped={{ hat }} />)
      const hats = container.querySelectorAll('[data-layer="hat"]')
      const result = [hats.length, Boolean(hats[0].closest('[clip-path]'))]
      cleanup()
      return result
    }

    expect(clipped('head/angel-halo')).toEqual([1, false])
    expect(clipped('head/demon-horns')).toEqual([1, false])
    expect(clipped('head/crown')).toEqual([1, true])
  })
})
