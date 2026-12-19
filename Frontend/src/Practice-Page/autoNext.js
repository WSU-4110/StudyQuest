import { useEffect, useRef, useState } from 'react'

export const AUTO_NEXT_DELAY = { right: 2000, wrong: 4000 }
const SETTING_KEY = 'studyquest:auto-next'

export function autoNextDelay(feedback) {
  return feedback?.correct ? AUTO_NEXT_DELAY.right : AUTO_NEXT_DELAY.wrong
}

function readSetting() {
  try {
    return localStorage.getItem(SETTING_KEY) !== 'off'
  } catch {
    return true
  }
}

export function useAutoNextSetting() {
  const [on, setOn] = useState(readSetting)

  function toggle() {
    const next = !on
    setOn(next)
    try {
      localStorage.setItem(SETTING_KEY, next ? 'on' : 'off')
    } catch {
      return
    }
  }

  return [on, toggle]
}

export function useAutoNext(feedback, enabled, onNext) {
  const latest = useRef(onNext)
  const delay = autoNextDelay(feedback)

  useEffect(() => {
    latest.current = onNext
  })

  useEffect(() => {
    if (!feedback || !enabled) return undefined
    const timer = setTimeout(() => latest.current(), delay)
    return () => clearTimeout(timer)
  }, [feedback, enabled, delay])
}
