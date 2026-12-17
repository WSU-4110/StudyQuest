import { useEffect, useState } from 'react'
import { getProfilePictures } from '../services/profiles.js'

export default function useProfilePictures(userdataIds) {
  const key = JSON.stringify([...new Set(userdataIds)].sort())
  const [pictures, setPictures] = useState({})

  useEffect(() => {
    const ids = JSON.parse(key)
    if (ids.length === 0) return

    let active = true

    async function load() {
      try {
        const byId = await getProfilePictures(ids)
        if (active) setPictures((prev) => ({ ...prev, ...byId }))
      } catch (error) {
        console.error('Failed to load profile pictures:', error)
      }
    }

    load()
    window.addEventListener('studyquest:avatar-updated', load)

    return () => {
      active = false
      window.removeEventListener('studyquest:avatar-updated', load)
    }
  }, [key])

  return pictures
}
