import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import {
  getClickSound,
  isSoundPage,
  playSound,
  preloadSounds,
  unlockSounds,
} from '../lib/sound.js'

// Plays click sounds on the pages that have them. Sounds that depend on what
// happened (right or wrong answer, round over) are played where it happens.
function UiSounds() {
  const { pathname } = useLocation()
  const active = isSoundPage(pathname)

  useEffect(() => {
    if (!active) return undefined

    preloadSounds()

    function handleClick(event) {
      const name = getClickSound(event.target)
      if (name) playSound(name)
    }

    // Wake the audio output on the press, so it is ready by the click.
    document.addEventListener('pointerdown', unlockSounds, true)
    // Capture phase, so data-sound is read before React updates the button.
    document.addEventListener('click', handleClick, true)
    return () => {
      document.removeEventListener('pointerdown', unlockSounds, true)
      document.removeEventListener('click', handleClick, true)
    }
  }, [active])

  return null
}

export default UiSounds
