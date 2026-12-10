import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import AvatarEditor from '../components/AvatarEditor.jsx'
import { skipAvatarSetup } from '../components/AvatarGate.jsx'
import { PixelLoader, SIGNED_IN_HOME } from '../components/RouteGuards.jsx'
import { getDefaultAvatar, isAvatarSet, normalizeAvatar } from '../lib/avatarOptions.js'
import { ensureUserProfile } from '../lib/userProfile.js'
import { loadMyAvatar, saveMyAvatar } from '../services/avatar.js'
import './ProfilePage.css'

// First-time avatar setup. New players are sent here from /home.
export default function CreateAvatarPage() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const authId = session?.user?.id

  const [avatar, setAvatar] = useState(getDefaultAvatar)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Start from a saved avatar if the player already has one.
  useEffect(() => {
    let active = true
    loadMyAvatar(authId)
      .then((saved) => {
        if (active && isAvatarSet(saved)) setAvatar(normalizeAvatar(saved))
      })
      .catch((err) => console.error('Failed to load avatar:', err))
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [authId])

  async function handleSave() {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      // A brand-new player may not have a users row yet.
      await ensureUserProfile(session)
      await saveMyAvatar(authId, avatar)
      navigate(SIGNED_IN_HOME, { replace: true })
    } catch (err) {
      setError(err.message || 'Your avatar could not be saved.')
      setSaving(false)
    }
  }

  function handleSkip() {
    skipAvatarSetup(authId)
    navigate(SIGNED_IN_HOME, { replace: true })
  }

  if (loading) return <PixelLoader />

  return (
    <div className="profile-page">
      <h1 className="pixel-heading">Make your hero</h1>

      <section className="profile-section px-round px-round--drop">
        <p className="avatar-setup-intro">
          Pick how your player looks. You can change it any time from Edit Profile.
        </p>

        <AvatarEditor value={avatar} onChange={setAvatar} disabled={saving} />

        {error && (
          <p className="profile-form-error px-round" role="alert">
            {error}
          </p>
        )}

        <div className="profile-form-actions">
          <button
            type="button"
            className="pixel-btn pixel-btn--gold"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save and start'}
          </button>
          <button
            type="button"
            className="pixel-btn pixel-btn--ghost"
            onClick={handleSkip}
            disabled={saving}
          >
            Skip for now
          </button>
        </div>
      </section>
    </div>
  )
}
