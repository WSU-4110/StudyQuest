import { describe, it, expect } from 'vitest'
import { normalizeText } from '../gameEngine.js'

describe('vitest setup', () => {
  it('runs a test against project code', () => {
    expect(normalizeText('  Hello   World ')).toBe('hello world')
  })
})
