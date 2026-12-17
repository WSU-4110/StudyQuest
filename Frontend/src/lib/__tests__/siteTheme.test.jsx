import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SiteTheme, useVisitedFrame } from '../siteTheme.js'

const state = vi.hoisted(() => ({}))

vi.mock('../../Auth-Page/AuthContext.jsx', () => ({ useAuth: () => state.auth }))
vi.mock('../useMyAvatar.js', () => ({ default: () => state.player }))

const SIGNED_IN = { session: { user: { id: 'auth-1' } }, loading: false }
const themeOf = () => document.documentElement.dataset.frame

function Visit({ frame }) {
  useVisitedFrame(frame)
  return null
}

beforeEach(() => {
  localStorage.clear()
  state.auth = SIGNED_IN
  state.player = { equipped: {}, ready: true }
})

afterEach(() => {
  cleanup()
  delete document.documentElement.dataset.frame
})

it('uses the purple theme when no frame is equipped', () => {
  render(<SiteTheme />)
  expect(themeOf()).toBe('plain')
})

it('follows the equipped frame', () => {
  state.player = { equipped: { frame: 'frame/gothic' }, ready: true }
  const { rerender } = render(<SiteTheme />)
  expect(themeOf()).toBe('gothic')

  state.player = { equipped: { frame: 'frame/wood' }, ready: true }
  rerender(<SiteTheme />)
  expect(themeOf()).toBe('wood')
})

it('shows the remembered theme while the player loads', () => {
  localStorage.setItem('studyquest:site-frame', 'gothic')
  state.player = { equipped: {}, ready: false }
  render(<SiteTheme />)
  expect(themeOf()).toBe('gothic')
})

it('clears the theme after signing out', () => {
  const { rerender } = render(<SiteTheme />)
  state.auth = { session: null, loading: false }
  rerender(<SiteTheme />)
  expect(themeOf()).toBeUndefined()
  expect(localStorage.getItem('studyquest:site-frame')).toBeNull()
})

it('shows a visited player theme until you leave', () => {
  const { rerender } = render(<><SiteTheme /><Visit frame="gothic" /></>)
  expect(themeOf()).toBe('gothic')
  rerender(<><SiteTheme /></>)
  expect(themeOf()).toBe('plain')
})
