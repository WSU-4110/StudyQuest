import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AvatarEditor from '../Avatar-Page/AvatarEditor.jsx'
import useAvatarEditor from '../Avatar-Page/useAvatarEditor.js'
import {
  getMyProfile,
  isUsernameAvailable,
  updateProfile,
} from '../services/profiles.js'
import './ProfilePage.css'

export default function EditProfilePage() {
  const navigate = useNavigate()
  const avatarEditor = useAvatarEditor()

  const [originalUsername, setOriginalUsername] = useState('')
  const [originalBio, setOriginalBio] = useState('')
  const [username, setUsername] = useState('')
  const [bio, setBio] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let active = true

    async function loadProfile() {
      try {
        const profile = await getMyProfile()

        if (!active) return

        setOriginalUsername(profile.username)
        setOriginalBio(profile.bio || '')
        setUsername(profile.username)
        setBio(profile.bio || '')
        setLoading(false)
      } catch (err) {
        if (active) {
          setLoadError(
            err.message || 'Failed to load profile.'
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadProfile()

    return () => {
      active = false
    }
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()

    if (saving) return

    setError('')

    const trimmedUsername = username.trim()
    const trimmedBio = bio.trim()

    if (!/^[A-Za-z0-9_]{1,18}$/.test(trimmedUsername)) {
      setError(
        'Username must contain 1-18 letters, numbers, or underscores.'
      )
      return
    }

    if (trimmedBio.length > 250) {
      setError('Bio cannot exceed 250 characters.')
      return
    }

    setSaving(true)

    let profileSaved = false

    try {
      // Only check availability if the username has changed.
      if (
        trimmedUsername.toLowerCase() !==
        originalUsername.toLowerCase()
      ) {
        const available = await isUsernameAvailable(
          trimmedUsername
        )

        if (!available) {
          throw new Error(
            'That username is already taken. Please choose another one.'
          )
        }
      }

      // Only update profile information when it has changed.
      if (
        trimmedUsername !== originalUsername ||
        trimmedBio !== originalBio
      ) {
        await updateProfile(trimmedUsername, trimmedBio)

        setOriginalUsername(trimmedUsername)
        setOriginalBio(trimmedBio)

        profileSaved = true
      }

      if (avatarEditor.dirty) {
        await avatarEditor.save()
      }

      navigate('/profile', { replace: true })
    } catch (err) {
      const message =
        err.message || 'Failed to update profile.'

      setError(
        profileSaved
          ? `Some of your changes were saved, but not all. ${message}`
          : message
      )
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="profile-page">
        <p>Loading profile...</p>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="profile-page">
        <h1>Profile unavailable</h1>
        <p role="alert">{loadError}</p>
        <Link to="/profile">Return to profile</Link>
      </div>
    )
  }

  return (
    <div className="profile-page profile-edit-page">
      <h1>Edit Profile</h1>

      <section className="profile-section px-round px-round--drop">
        <form
          className="profile-edit-form"
          onSubmit={handleSubmit}
        >
          <div className="profile-edit-details">
            <div className="profile-form-group">
              <label htmlFor="profile-username">
                Username
              </label>

              <input
                id="profile-username"
                className="px-round"
                type="text"
                value={username}
                onChange={(event) =>
                  setUsername(event.target.value)
                }
                maxLength={18}
                required
                disabled={saving}
                aria-describedby="profile-username-hint"
              />

              <small id="profile-username-hint">
                Letters, numbers and underscores. Up to 18.
              </small>
            </div>

            <div className="profile-form-group">
              <div className="profile-form-label-row">
                <label htmlFor="profile-bio">
                  Bio
                </label>
                <small id="profile-bio-count">{bio.length}/250</small>
              </div>

              <textarea
                id="profile-bio"
                className="px-round"
                value={bio}
                onChange={(event) =>
                  setBio(event.target.value)
                }
                maxLength={250}
                rows={3}
                placeholder="Tell other players about yourself..."
                disabled={saving}
                aria-describedby="profile-bio-count"
              />
            </div>

            <div className="profile-form-group">
              <span className="profile-form-label">Avatar</span>
              <AvatarEditor editor={avatarEditor} compact />
            </div>

            {error && (
              <p className="profile-form-error px-round" role="alert">
                {error}
              </p>
            )}

            <div className="profile-form-actions">
              <button
                type="submit"
                className="pixel-btn pixel-btn--gold"
                disabled={saving || avatarEditor.busy}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>

              <Link
                to="/profile"
                className="pixel-btn pixel-btn--ghost"
              >
                Cancel
              </Link>
            </div>
          </div>
        </form>
      </section>
    </div>
  )
}