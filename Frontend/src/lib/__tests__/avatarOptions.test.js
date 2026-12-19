import { describe, expect, it } from 'vitest'
import {
  COLOR_ROWS,
  HAIR_STYLES,
  cycleHair,
  getDefaultAvatar,
  getLayerTones,
  hairLabel,
  isAvatarSet,
  normalizeAvatar,
  randomAvatar,
  recolorSvg,
  sameAvatar,
  switchBody,
} from '../avatarOptions.js'

describe('normalizeAvatar', () => {
  it('fills in the female defaults for an empty avatar', () => {
    expect(normalizeAvatar({})).toEqual(getDefaultAvatar('female'))
    expect(normalizeAvatar(null)).toEqual(getDefaultAvatar('female'))
  })

  it('uses the male defaults for a male body', () => {
    expect(normalizeAvatar({ body: 'male' })).toEqual({
      body: 'male', hair: 'short', hairColor: 'brown', skin: 'light',
      shirt: 'teal', pants: 'denim', shoes: 'tan',
    })
  })

  it('replaces unknown values and a hairstyle from the other body', () => {
    const avatar = normalizeAvatar({ body: 'male', hair: 'bob', skin: 'green', shirt: 'red' })
    expect(avatar.hair).toBe('short')
    expect(avatar.skin).toBe('light')
    expect(avatar.shirt).toBe('red')
  })

  it('keeps a colour picked by hand as a lowercase code', () => {
    const avatar = normalizeAvatar({ hairColor: '#12AB9F', skin: '#8fd3ff', shoes: '#12ab9' })
    expect(avatar.hairColor).toBe('#12ab9f')
    expect(avatar.skin).toBe('#8fd3ff')
    expect(avatar.shoes).toBe('cream')
  })
})

describe('isAvatarSet', () => {
  it('is false until a body has been saved', () => {
    expect(isAvatarSet({})).toBe(false)
    expect(isAvatarSet(null)).toBe(false)
    expect(isAvatarSet({ body: 'robot' })).toBe(false)
    expect(isAvatarSet({ body: 'male' })).toBe(true)
  })
})

describe('sameAvatar', () => {
  it('compares after filling in defaults', () => {
    expect(sameAvatar({}, getDefaultAvatar('female'))).toBe(true)
    expect(sameAvatar({ shirt: 'red' }, {})).toBe(false)
  })
})

describe('cycleHair', () => {
  it('steps through the body list and wraps at both ends', () => {
    const female = HAIR_STYLES.female
    expect(cycleHair({ hair: female[0] }, 1).hair).toBe(female[1])
    expect(cycleHair({ hair: female[0] }, -1).hair).toBe(female.at(-1))
    expect(cycleHair({ hair: female.at(-1) }, 1).hair).toBe(female[0])
  })

  it('has eleven styles for each body', () => {
    expect(HAIR_STYLES.female).toHaveLength(11)
    expect(HAIR_STYLES.male).toHaveLength(11)
  })

  it('has art for every style, with and without a hat', () => {
    const art = import.meta.glob('../../assets/avatar/hair/**/*.svg')
    for (const style of [...HAIR_STYLES.female, ...HAIR_STYLES.male]) {
      expect(art).toHaveProperty([`../../assets/avatar/hair/${style}.svg`])
      expect(art).toHaveProperty([`../../assets/avatar/hair/under-hat/${style}.svg`])
    }
  })
})

describe('switchBody', () => {
  it('keeps colours and takes the hairstyle in the same position', () => {
    const female = { body: 'female', hair: HAIR_STYLES.female[3], skin: 'deep', shirt: 'red' }
    const male = switchBody(female, 'male')
    expect(male.body).toBe('male')
    expect(male.hair).toBe(HAIR_STYLES.male[3])
    expect(male.skin).toBe('deep')
    expect(male.shirt).toBe('red')
  })

  it("takes the other body's last style for the last style", () => {
    const male = { body: 'male', hair: HAIR_STYLES.male.at(-1) }
    expect(switchBody(male, 'female').hair).toBe(HAIR_STYLES.female.at(-1))
  })
})

describe('randomAvatar', () => {
  it('keeps the body and returns valid choices', () => {
    const values = [0, 0.99, 0.5, 0.2, 0.7, 0.4]
    let i = 0
    const avatar = randomAvatar({ body: 'male' }, () => values[i++ % values.length])
    expect(avatar.body).toBe('male')
    expect(HAIR_STYLES.male).toContain(avatar.hair)
    for (const row of COLOR_ROWS) {
      expect(row.options.map((o) => o.id)).toContain(avatar[row.key])
    }
  })

  it('never goes out of range when random returns 1', () => {
    const avatar = randomAvatar({}, () => 1)
    expect(normalizeAvatar(avatar)).toEqual(avatar)
  })
})

describe('getLayerTones', () => {
  it('uses darker eyes and mouth on the darkest skins', () => {
    expect(getLayerTones({ skin: 'light' }).eyes.lash).toBe('#3a2a30')
    expect(getLayerTones({ skin: 'brown' }).eyes.lash).toBe('#170c0f')
    expect(getLayerTones({ skin: 'deep' }).skin.mouth).toBe('#170c0f')
  })

  it('picks the shirt shade for the body', () => {
    expect(getLayerTones({ body: 'female', shirt: 'teal' }).shirt.shade).toBe('#237769')
    expect(getLayerTones({ body: 'male', shirt: 'teal' }).shirt.shade).toBe('#0e4b46')
  })

  it('puts the shoe colour on the boots', () => {
    expect(getLayerTones({ shoes: 'red' }).pants.boots).toBe('#c4414b')
  })

  it('shades a colour picked by hand', () => {
    const tones = getLayerTones({
      body: 'male', hairColor: '#40c060', skin: '#8fd3ff', shirt: '#ff8000', pants: '#123456', shoes: '#abcdef',
    })
    expect(tones.hair).toEqual({ outline: '#254633', base: '#40c060', shade: '#2e8a45', highlight: '#79d390' })
    expect(tones.shirt).toEqual({ base: '#ff8000', shade: '#994d00' })
    expect(tones.pants).toEqual({ base: '#123456', boots: '#abcdef' })
    expect(tones.skin.base).toBe('#8fd3ff')
    expect(tones.skin.mouth).toBe('#3a2a30')
  })

  it('keeps the eyes and mouth visible on any skin colour', () => {
    expect(getLayerTones({ skin: '#804020' }).eyes.lash).toBe('#170c0f')
    expect(getLayerTones({ skin: '#000000' }).eyes.lash).toBe('#f3e6d8')
  })
})

describe('recolorSvg', () => {
  const svg =
    '<g data-tone="outline" fill="#3a2a30"/><g data-tone="base" fill="#7a4a2c"/><g data-tone="pin" fill="#f2f3f8"/>'

  it('swaps listed tones and leaves the rest', () => {
    const result = recolorSvg(svg, { base: '#123456' })
    expect(result).toContain('data-tone="base" fill="#123456"')
    expect(result).toContain('data-tone="outline" fill="#3a2a30"')
    expect(result).toContain('data-tone="pin" fill="#f2f3f8"')
  })

  it('returns the art unchanged without tones', () => {
    expect(recolorSvg(svg)).toBe(svg)
  })
})

describe('hairLabel', () => {
  it('turns an id into a readable name', () => {
    expect(hairLabel('long-side-part')).toBe('Long side part')
    expect(hairLabel('bob')).toBe('Bob')
  })
})
