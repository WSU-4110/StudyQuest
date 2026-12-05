import { describe, it, expect } from 'vitest'
import { getLevelProgress } from '../levelProgress.js'

describe('getLevelProgress', () => {
  it('returns the XP earned inside the current level', () => {
    expect(getLevelProgress(1250, 500)).toEqual({ current: 250, needed: 500, percent: 50 })
  })

  it('starts the bar at 0 exactly on a level boundary', () => {
    expect(getLevelProgress(1000, 500).current).toBe(0)
  })

  it('treats missing or negative XP as 0', () => {
    expect(getLevelProgress(undefined, 500).current).toBe(0)
    expect(getLevelProgress(-20, 500).current).toBe(0)
  })
})
