// Chip-style UI sounds. The files are in assets/sounds/ui; a sound's name is
// its file name without the extension.
const files = import.meta.glob('../assets/sounds/ui/*.wav', {
  eager: true,
  query: '?url',
  import: 'default',
})

export const SOUND_URLS = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [
    path.slice(path.lastIndexOf('/') + 1, -'.wav'.length),
    url,
  ]),
)

const MUTE_KEY = 'studyquest:muted'

function readMuted() {
  try {
    return globalThis.localStorage?.getItem(MUTE_KEY) === 'true'
  } catch {
    return false
  }
}

let muted = readMuted()

export function isMuted() {
  return muted
}

export function setMuted(value) {
  muted = value
  try {
    globalThis.localStorage?.setItem(MUTE_KEY, String(value))
  } catch {
    // Storage can be blocked. The choice then lasts until the page reloads.
  }
}

// Playback uses Web Audio: sounds are decoded ahead of time and the output
// stays open, so they start with no wait. An <audio> element per click lags.
let context = null
const buffers = new Map()
const loading = new Map()

function getContext() {
  const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext
  if (!AudioContext) return null
  context ??= new AudioContext({ latencyHint: 'interactive' })
  return context
}

function load(name) {
  if (!loading.has(name)) {
    loading.set(
      name,
      fetch(SOUND_URLS[name])
        .then((response) => response.arrayBuffer())
        .then((data) => context.decodeAudioData(data))
        .then((buffer) => {
          buffers.set(name, buffer)
          return buffer
        })
        .catch((error) => {
          loading.delete(name) // try again next time
          throw error
        }),
    )
  }
  return loading.get(name)
}

function start(buffer) {
  const source = context.createBufferSource()
  source.buffer = buffer
  source.connect(context.destination)
  source.start()
}

// Gets every sound ready before it is first needed.
export function preloadSounds() {
  if (!getContext()) return Promise.resolve([])
  return Promise.allSettled(Object.keys(SOUND_URLS).map(load))
}

// Browsers keep audio paused until the page has been clicked or a key pressed.
export function unlockSounds() {
  if (getContext() && context.state !== 'running') {
    context.resume().catch(() => {})
  }
}

export function playSound(name, { delayMs = 0 } = {}) {
  if (delayMs > 0) {
    setTimeout(() => playSound(name), delayMs)
    return
  }

  if (!SOUND_URLS[name] || muted || !getContext()) return

  // Before the first click, drop the sound. Otherwise it would play late.
  if (context.state !== 'running') {
    if (globalThis.navigator?.userActivation?.hasBeenActive === false) return
    unlockSounds()
  }

  const buffer = buffers.get(name)
  if (buffer) start(buffer)
  else load(name).then(start).catch(() => {})
}

// The signed-in home page, the game screens and the avatar editor pages.
export function isSoundPage(pathname) {
  return /^\/(home|create-avatar|profile\/edit)\/?$|^\/studysets\/[^/]+\/play\/[^/]+\/?$/.test(
    pathname,
  )
}

// Buttons and links click by default. data-sound="name" picks another sound
// and data-sound="none" silences an element.
export function getClickSound(target) {
  const element = target?.closest?.('[data-sound], button, a[href]')
  if (!element || element.disabled) return null
  const name = element.dataset.sound ?? 'click'
  return name === 'none' ? null : name
}

// What to play when a game round ends. Fleeing or quitting without a right
// answer is not a win.
export function getResultSound(result) {
  if (result.outcome === 'defeat' || result.outcome === 'out-of-lives') {
    return 'game-over'
  }
  if (result.won === false || !result.correct) return 'menu-close'
  return 'victory'
}
