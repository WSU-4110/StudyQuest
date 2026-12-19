import { useLayoutEffect } from 'react'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { getFrameByAsset } from './profileFrames.js'
import useMyAvatar from './useMyAvatar.js'

const STORAGE_KEY = 'studyquest:site-frame'

let ownFrame = null
let visitedFrame = null

function applyFrame() {
  const frame = visitedFrame ?? ownFrame
  if (frame) document.documentElement.dataset.frame = frame
  else delete document.documentElement.dataset.frame
  if (ownFrame) document.documentElement.dataset.nav = ownFrame
  else delete document.documentElement.dataset.nav
}

function readSavedFrame() {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function saveFrame(frame) {
  try {
    if (frame) localStorage.setItem(STORAGE_KEY, frame)
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    return
  }
}

export function SiteTheme() {
  const { session, loading } = useAuth()
  const { equipped, ready } = useMyAvatar()
  const signedIn = Boolean(session)
  const known = !loading && (!signedIn || ready)
  const current = signedIn ? getFrameByAsset(equipped.frame).key : null

  useLayoutEffect(() => {
    ownFrame = known ? current : readSavedFrame()
    if (known) saveFrame(current)
    applyFrame()
  }, [known, current])

  return null
}

export function useVisitedFrame(frame) {
  useLayoutEffect(() => {
    visitedFrame = frame
    applyFrame()
    return () => {
      visitedFrame = null
      applyFrame()
    }
  }, [frame])
}
