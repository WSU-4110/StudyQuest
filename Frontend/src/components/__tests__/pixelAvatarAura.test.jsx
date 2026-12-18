import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import PixelAvatar from '../PixelAvatar.jsx'

afterEach(cleanup)

const layerNames = (container) =>
  [...container.querySelectorAll('svg.avatar > g')].map((layer) => layer.dataset.layer)

describe('stinky aura', () => {
  it('glows behind the avatar and puts the flies in front', () => {
    const { container } = render(<PixelAvatar equipped={{ background: 'aura/stink' }} />)

    const names = layerNames(container)
    expect(names.slice(0, 2)).toEqual(['aura-glow', 'aura'])
    expect(names.at(-1)).toBe('aura-front')
    expect(container.querySelectorAll('[data-layer="aura"] .aura-wave')).toHaveLength(4)
    expect(container.querySelectorAll('[data-layer="aura-front"] .aura-fly')).toHaveLength(3)
  })

  it('stays behind wings and in front of a hat when worn together', () => {
    const { container } = render(
      <PixelAvatar equipped={{ background: 'aura/stink', back: 'back/angel-wings', hat: 'head/crown' }} />,
    )

    const names = layerNames(container)
    expect(names.indexOf('aura')).toBeLessThan(names.indexOf('back'))
    expect(names.indexOf('hat')).toBeLessThan(names.indexOf('aura-front'))
  })

  it('wraps the avatar in shadow smoke with motes in front', () => {
    const { container } = render(<PixelAvatar equipped={{ background: 'aura/shadow' }} />)

    const names = layerNames(container)
    expect(names.slice(0, 2)).toEqual(['aura-glow', 'aura'])
    expect(names.at(-1)).toBe('aura-front')
    expect(container.querySelectorAll('[data-layer="aura"] .aura-wave')).toHaveLength(6)
    expect(container.querySelectorAll('[data-layer="aura-front"] .aura-wave')).toHaveLength(4)
    expect(container.querySelector('.aura-fly')).toBeNull()
  })

  it('traces the glow around the avatar outline, including what it wears', () => {
    const { container } = render(
      <PixelAvatar equipped={{ background: 'aura/shadow', back: 'back/angel-wings', hat: 'head/crown' }} />,
    )

    const glow = container.querySelector('[data-layer="aura-glow"]')
    const filterId = glow.querySelector('filter').id
    const traced = glow.querySelector('.aura-glow')
    expect(traced.getAttribute('filter')).toBe(`url(#${filterId})`)
    expect(glow.querySelectorAll('feMorphology')).toHaveLength(2)
    expect(traced.children).toHaveLength(container.querySelectorAll('svg.avatar > g').length - 3)
  })

  it.each([
    ['aura/flame', '.aura-wave'],
    ['aura/holy', '.aura-twinkle'],
    ['aura/lovestruck', '.aura-wave'],
    ['aura/lightning', '.aura-zap'],
    ['aura/frost', '.aura-fall'],
    ['aura/scholar', '.aura-wave'],
    ['aura/bat', '.aura-fly'],
  ])('draws %s with an outline glow and particles on both sides', (asset, particle) => {
    const { container } = render(<PixelAvatar equipped={{ background: asset }} />)

    const names = layerNames(container)
    expect(names.slice(0, 2)).toEqual(['aura-glow', 'aura'])
    expect(names.at(-1)).toBe('aura-front')
    expect(container.querySelectorAll(`[data-layer="aura"] ${particle}`).length).toBeGreaterThan(0)
    expect(container.querySelectorAll('[data-layer="aura-front"] rect').length).toBeGreaterThan(0)
  })

  it('is left off when no aura is equipped', () => {
    const { container } = render(<PixelAvatar equipped={{ hat: 'head/crown' }} />)

    expect(container.querySelector('[data-layer^="aura"]')).toBeNull()
  })
})
