import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { titleKey } from '../../components/TitledName.jsx'
import { cosmeticTitle, shownTitle, TITLE_COSMETICS } from '../titleCosmetics.js'

describe('title cosmetics', () => {
  it('names each shop title', () => {
    expect(cosmeticTitle('title/lightning')).toBe('Crimson Quick')
    expect(cosmeticTitle('title/shadow')).toBe('Shadow')
    expect(cosmeticTitle('title/bat')).toBe('Dark Vigilante')
    expect(cosmeticTitle('title/wood')).toBe('Timberheart')
    expect(cosmeticTitle('title/omori')).toBe('Daydreamer')
    expect(cosmeticTitle('title/unknown')).toBeNull()
    expect(cosmeticTitle(undefined)).toBeNull()
  })

  it('shows an equipped title instead of the earned one', () => {
    expect(shownTitle('Scholar', { title: 'title/bat', hat: 'head/crown' })).toBe('Dark Vigilante')
    expect(shownTitle('Scholar', { hat: 'head/crown' })).toBe('Scholar')
    expect(shownTitle('Scholar', undefined)).toBe('Scholar')
  })

  it('gives every shop title its own name style', () => {
    const css = readFileSync(fileURLToPath(new globalThis.URL('../../components/TitledName.css', import.meta.url)), 'utf8')
    const keys = Object.values(TITLE_COSMETICS).map(titleKey)
    expect(new Set(keys).size).toBe(keys.length)
    for (const key of keys) expect(css).toContain(`.titled-name--${key} {`)
  })
})
