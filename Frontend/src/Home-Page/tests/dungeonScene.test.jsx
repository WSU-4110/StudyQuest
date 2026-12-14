import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import DungeonScene from '../dungeon/DungeonScene.jsx'
import { CHAINS, PILLARS, STAGE, TORCHES } from '../dungeon/layout.js'
import homeDungeonCss from '../dungeon/DungeonScene.css?raw'
import gameCss from '../../Game-Page/GamePage.css?raw'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('dungeon layout', () => {
  it('puts each torch on its pillar', () => {
    TORCHES.forEach((torch, i) => {
      expect(torch.x).toBeGreaterThanOrEqual(PILLARS[i].x)
      expect(torch.x).toBeLessThan(PILLARS[i].x + PILLARS[i].width)
    })
  })

  it('keeps everything inside the art', () => {
    for (const thing of [...TORCHES, ...CHAINS]) {
      expect(thing.x).toBeGreaterThanOrEqual(0)
      expect(thing.x).toBeLessThan(STAGE.width)
    }
  })
})

describe('DungeonScene', () => {
  it('is hidden from screen readers', () => {
    render(<DungeonScene />)
    expect(screen.getByTestId('home-dungeon-scene')).toHaveAttribute('aria-hidden', 'true')
  })

  it('draws a flame and a glow for every torch, and one sprite per chain', () => {
    const { container } = render(<DungeonScene />)
    expect(container.querySelectorAll('.home-dungeon-torch-flame')).toHaveLength(TORCHES.length)
    expect(container.querySelectorAll('.home-dungeon-torch-glow')).toHaveLength(TORCHES.length)
    expect(container.querySelectorAll('.home-dungeon-chain')).toHaveLength(CHAINS.length)
  })

  it('pins a front pillar to each edge, outside the centred scene', () => {
    const { container } = render(<DungeonScene />)
    const edges = container.querySelector('.home-dungeon-edges')
    expect(edges.querySelector('.home-dungeon-edge--left')).not.toBeNull()
    expect(edges.querySelector('.home-dungeon-edge--right')).not.toBeNull()
    expect(container.querySelector('.home-dungeon-stage .home-dungeon-edge')).toBeNull()
  })

  it('stays put when the mouse moves over the header', () => {
    const { container } = render(
      <header>
        <DungeonScene />
      </header>,
    )
    const stage = screen.getByTestId('home-dungeon-scene')
    const before = stage.getAttribute('style')

    fireEvent.pointerMove(container.querySelector('header'), { clientX: 0, clientY: 0 })

    expect(stage.getAttribute('style')).toBe(before)
  })

  it('pauses while the header is off screen and resumes when it comes back', () => {
    let report
    const disconnect = vi.fn()
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback) {
          report = callback
        }
        observe() {}
        disconnect = disconnect
      },
    )
    const { unmount } = render(
      <header>
        <DungeonScene />
      </header>,
    )
    const stage = screen.getByTestId('home-dungeon-scene')

    report([{ isIntersecting: false }])
    expect(stage).toHaveClass('is-paused')
    report([{ isIntersecting: true }])
    expect(stage).not.toHaveClass('is-paused')

    unmount()
    expect(disconnect).toHaveBeenCalled()
  })

  it('renders where IntersectionObserver is missing', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    expect(() => render(<DungeonScene />)).not.toThrow()
  })

  // CSS is global: a shared .dungeon rule once made the Survival game unclickable.
  it('shares no class or keyframe names with the game styles', () => {
    const names = (css) =>
      new Set(css.match(/\.[a-z][\w-]*(?=[\s{.,:[)])|@keyframes\s+[\w-]+/g) ?? [])
    const game = names(gameCss)
    const shared = [...names(homeDungeonCss)].filter((name) => game.has(name))
    expect(shared).toEqual([])
  })
})
