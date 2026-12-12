import { describe, expect, it } from 'vitest'
import { TEAM } from '../team.js'
import {
  BODIES,
  HAIR_STYLES,
  HAIR_COLORS,
  SKIN_TONES,
  SHIRT_COLORS,
  PANTS_COLORS,
  SHOE_COLORS,
  normalizeAvatar,
} from '../../lib/avatarOptions.js'

describe('Team member data', () => {
  it('uses lowercase identifiers for team members', () => {
    for (const member of TEAM) {
      expect(member.id).toMatch(/^[a-z0-9-]+$/)
    }
  })

  it('provides a nonempty name for every member', () => {
    for (const member of TEAM) {
      expect(typeof member.name).toBe('string')
      expect(member.name.trim().length).toBeGreaterThan(0)
    }
  })

  it('provides a nonempty role for every member', () => {
    for (const member of TEAM) {
      expect(typeof member.role).toBe('string')
      expect(member.role.trim().length).toBeGreaterThan(0)
    }
  })

  it('provides a contribution array for every member', () => {
    for (const member of TEAM) {
      expect(Array.isArray(member.workedOn)).toBe(true)
      expect(member.workedOn.length).toBeGreaterThan(0)
    }
  })

  it('uses nonempty strings for contribution tags', () => {
    for (const member of TEAM) {
      for (const contribution of member.workedOn) {
        expect(typeof contribution).toBe('string')
        expect(contribution.trim().length).toBeGreaterThan(0)
      }
    }
  })
})

describe('Team member avatar configurations', () => {
  const membersWithAvatars = TEAM.filter(
    (member) => member.avatar && Object.keys(member.avatar).length > 0,
  )

  it('uses valid avatar body types', () => {
    const validBodies = BODIES.map((body) => body.id)

    for (const member of membersWithAvatars) {
      expect(validBodies).toContain(member.avatar.body)
    }
  })

  it('uses hairstyles compatible with the selected body', () => {
    for (const member of membersWithAvatars) {
      const validStyles = HAIR_STYLES[member.avatar.body]

      expect(validStyles).toContain(member.avatar.hair)
    }
  })

  it.each([
    ['hairColor', HAIR_COLORS],
    ['skin', SKIN_TONES],
    ['shirt', SHIRT_COLORS],
    ['pants', PANTS_COLORS],
    ['shoes', SHOE_COLORS],
  ])('uses valid %s options when specified', (property, options) => {
    const validOptions = options.map((option) => option.id)

    for (const member of membersWithAvatars) {
      if (member.avatar[property] !== undefined) {
        expect(validOptions).toContain(member.avatar[property])
      }
    }
  })

  it('preserves configured avatar properties during normalization', () => {
    for (const member of membersWithAvatars) {
      const normalized = normalizeAvatar(member.avatar)

      expect(normalized).toMatchObject(member.avatar)
    }
  })
})

describe('Justin Tran team member entry', () => {
  const justin = TEAM.find((member) => member.id === 'justin')

  it('includes Justin Tran in the team data', () => {
    expect(justin).toBeDefined()
    expect(justin.name).toBe('Justin Tran')
  })

  it('includes player progression and profile contributions', () => {
    expect(justin.workedOn).toEqual(
      expect.arrayContaining([
        'XP and leveling system',
        'Virtual currency and rewards',
        'Player profiles',
        'Achievements and titles',
      ]),
    )
  })

  it('uses the selected custom avatar configuration', () => {
    expect(justin.avatar).toEqual({
      body: 'male',
      hair: 'messy-fringe',
      hairColor: 'black',
      skin: 'tan',
      shirt: 'purple',
      pants: 'black',
      shoes: 'white',
    })
  })

  it('equips pixel shades on the team member avatar', () => {
    expect(justin.equipped.face).toBe('face/pixel-shades')
  })
})