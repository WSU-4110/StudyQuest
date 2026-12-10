import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getClickSound,
  getResultSound,
  isSoundPage,
  playSound,
  preloadSounds,
  setMuted,
  SOUND_URLS,
} from '../sound.js'

// Stands in for a clicked element: closest() finds the element itself.
function clicked({ sound, disabled = false } = {}) {
  const element = { dataset: sound ? { sound } : {}, disabled }
  return { closest: () => element }
}

describe('sound files', () => {
  it('has a file for every sound the app plays', () => {
    expect(Object.keys(SOUND_URLS).sort()).toEqual([
      'carousel-next',
      'carousel-prev',
      'click',
      'continue-quest',
      'correct',
      'error',
      'game-over',
      'level-up',
      'menu-close',
      'menu-open',
      'open-set',
      'victory',
      'wrong',
    ])
  })
})

describe('isSoundPage', () => {
  it('covers the signed-in home page and game screens', () => {
    expect(isSoundPage('/home')).toBe(true)
    expect(isSoundPage('/studysets/12/play/speed-round')).toBe(true)
  })

  it('covers the avatar editor pages', () => {
    expect(isSoundPage('/create-avatar')).toBe(true)
    expect(isSoundPage('/profile/edit')).toBe(true)
    expect(isSoundPage('/profile')).toBe(false)
  })

  it('leaves other pages silent', () => {
    expect(isSoundPage('/')).toBe(false)
    expect(isSoundPage('/studysets')).toBe(false)
    expect(isSoundPage('/studysets/12')).toBe(false)
    expect(isSoundPage('/studysets/12/quiz')).toBe(false)
  })
})

describe('getClickSound', () => {
  it('clicks by default and uses data-sound when given', () => {
    expect(getClickSound(clicked())).toBe('click')
    expect(getClickSound(clicked({ sound: 'open-set' }))).toBe('open-set')
  })

  it('is silent for muted, disabled and non-clickable elements', () => {
    expect(getClickSound(clicked({ sound: 'none' }))).toBeNull()
    expect(getClickSound(clicked({ disabled: true }))).toBeNull()
    expect(getClickSound({ closest: () => null })).toBeNull()
  })
})

describe('getResultSound', () => {
  it('plays game over for a lost round', () => {
    expect(getResultSound({ outcome: 'defeat', correct: 3 })).toBe('game-over')
    expect(getResultSound({ outcome: 'out-of-lives', correct: 0 })).toBe('game-over')
  })

  it('plays victory for a finished round with right answers', () => {
    expect(getResultSound({ outcome: 'victory', won: true, correct: 5 })).toBe('victory')
    expect(getResultSound({ correct: 2 })).toBe('victory')
  })

  it('does not celebrate fleeing or an empty round', () => {
    expect(getResultSound({ won: false, correct: 2 })).toBe('menu-close')
    expect(getResultSound({ correct: 0 })).toBe('menu-close')
  })
})

describe('playSound', () => {
  const start = vi.fn()
  const download = vi.fn(async () => ({ arrayBuffer: async () => new ArrayBuffer(0) }))

  class FakeContext {
    state = 'running'
    destination = {}
    decodeAudioData = async () => ({})
    createBufferSource() {
      return { connect() {}, start }
    }
  }

  async function ready() {
    vi.stubGlobal('AudioContext', FakeContext)
    vi.stubGlobal('fetch', download)
    await preloadSounds()
  }

  afterEach(() => {
    setMuted(false)
    start.mockClear()
    vi.unstubAllGlobals()
  })

  it('starts a preloaded sound at once, without downloading it again', async () => {
    await ready()
    download.mockClear()
    playSound('click')
    playSound('click')
    expect(start).toHaveBeenCalledTimes(2)
    expect(download).not.toHaveBeenCalled()
  })

  it('ignores an unknown sound', async () => {
    await ready()
    playSound('no-such-sound')
    expect(start).not.toHaveBeenCalled()
  })

  it('stays quiet while muted', async () => {
    await ready()
    setMuted(true)
    playSound('click')
    expect(start).not.toHaveBeenCalled()
  })
})
