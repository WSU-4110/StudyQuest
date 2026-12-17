import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import ProfilePicture, { HEAD_VIEW_BOX } from '../ProfilePicture.jsx'
import {
  DEFAULT_BACKGROUND,
  avatarBackground,
  normalizeAvatar,
  randomAvatar,
  switchBody,
} from '../../lib/avatarOptions.js'

afterEach(cleanup)

describe('avatar background', () => {
  it('keeps a valid hex colour and drops anything else', () => {
    expect(normalizeAvatar({ body: 'male', background: '#FF8800' }).background).toBe('#ff8800')
    expect(normalizeAvatar({ body: 'male', background: 'red' })).not.toHaveProperty('background')
    expect(normalizeAvatar({ body: 'male', background: '#fff' })).not.toHaveProperty('background')
    expect(avatarBackground({})).toBe(DEFAULT_BACKGROUND)
    expect(avatarBackground({ background: 'url(x)' })).toBe(DEFAULT_BACKGROUND)
  })

  it('survives switching body and randomizing', () => {
    const avatar = { body: 'female', background: '#123456' }
    expect(switchBody(avatar, 'male').background).toBe('#123456')
    expect(randomAvatar(avatar).background).toBe('#123456')
  })
})

const rowsOf = (group) =>
  [...group.querySelectorAll('rect')].map((rect) => ({
    x: Number(rect.getAttribute('x')),
    y: Number(rect.getAttribute('y')),
    width: Number(rect.getAttribute('width')),
  }))

describe('ProfilePicture', () => {
  it('shows only the head, clipped to a disc on the chosen background', () => {
    const { container } = render(
      <ProfilePicture avatar={{ body: 'female', background: '#2f8f4e' }} name="mia" size={48} />,
    )
    const circle = container.querySelector('.profile-picture')
    const svg = circle.querySelector('svg')
    const clipId = svg.querySelector('clipPath').id
    const head = svg.querySelector('[data-layer="skin"]').parentElement

    expect(circle.querySelector('.profile-picture-disc')).toHaveAttribute('fill', '#2f8f4e')
    expect(svg).toHaveAttribute('viewBox', HEAD_VIEW_BOX)
    expect(svg).toHaveAttribute('width', '48')
    expect(svg).toHaveAttribute('shape-rendering', 'crispEdges')
    expect(head).toHaveAttribute('clip-path', `url(#${clipId})`)
    expect(circle).toHaveAttribute('aria-hidden', 'true')
    expect(circle.style.getPropertyValue('--pfp-cell')).toBe('2px')
  })

  it('draws the circle as whole pixels on the head grid, with a dark ring on top', () => {
    const { container } = render(<ProfilePicture avatar={{ body: 'male' }} />)
    const svg = container.querySelector('svg')
    const disc = rowsOf(svg.querySelector('.profile-picture-disc'))
    const [left, top, side] = HEAD_VIEW_BOX.split(' ').map(Number)

    expect(disc).toHaveLength(side)
    disc.forEach((row, index) => {
      expect(Number.isInteger(row.x)).toBe(true)
      expect(row.y).toBe(top + index)
      expect(row.x - left).toBe(left + side - (row.x + row.width))
      expect(row).toEqual({ ...disc[side - 1 - index], y: row.y })
    })
    expect(disc[0].width).toBeLessThan(disc[side / 2].width)
    expect(disc[side / 2].width).toBe(side)
    expect(svg.lastElementChild).toHaveClass('profile-picture-ring')
    expect(rowsOf(svg.querySelector('.profile-picture-light')).length).toBeGreaterThan(0)
    expect(rowsOf(svg.querySelector('.profile-picture-shade')).length).toBeGreaterThan(0)
  })

  it('shows the first letter until the player has an avatar', () => {
    const { container } = render(<ProfilePicture avatar={{}} name="sam" size={96} />)
    const circle = container.querySelector('.profile-picture')

    expect(circle.querySelector('[data-layer]')).toBeNull()
    expect(circle).toHaveTextContent('S')
    expect(circle.querySelector('.profile-picture-disc')).toHaveAttribute('fill', DEFAULT_BACKGROUND)
    expect(circle.style.getPropertyValue('--pfp-cell')).toBe('4px')
  })
})
