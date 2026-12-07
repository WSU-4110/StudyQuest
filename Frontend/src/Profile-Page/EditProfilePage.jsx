import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  getMyProfile,
  isUsernameAvailable,
  updateProfile,
} from '../services/profiles.js'
import './ProfilePage.css'

export default function EditProfilePage() {
  const navigate = useNavigate()

  const [originalUsername, setOriginalUsername] = useState('')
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

        if (active) {
          setOriginalUsername(profile.username)
          setUsername(profile.username)
          setBio(profile.bio || '')
        }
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

      await updateProfile(trimmedUsername, trimmedBio)

      navigate('/profile', { replace: true })
    } catch (err) {
      setError(
        err.message || 'Failed to update profile.'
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
    <div className="profile-page">
      <h1>Edit Profile</h1>

      <section className="profile-section">
        <form
          className="profile-edit-form"
          onSubmit={handleSubmit}
        >
          <div className="profile-form-group">
            <label htmlFor="profile-username">
              Username
            </label>

            <input
              id="profile-username"
              type="text"
              value={username}
              onChange={(event) =>
                setUsername(event.target.value)
              }
              maxLength={18}
              required
              disabled={saving}
            />

            <small>
              Letters, numbers, and underscores only.
              Maximum 18 characters.
            </small>
          </div>

          <div className="profile-form-group">
            <label htmlFor="profile-bio">
              Bio
            </label>

            <textarea
              id="profile-bio"
              value={bio}
              onChange={(event) =>
                setBio(event.target.value)
              }
              maxLength={250}
              rows={5}
              placeholder="Tell other players about yourself..."
              disabled={saving}
            />

            <small>{bio.length}/250 characters</small>
          </div>

          {error && (
            <p className="profile-form-error" role="alert">
              {error}
            </p>
          )}

          <div className="profile-form-actions">
            <button
              type="submit"
              className="pixel-btn pixel-btn--gold"
              disabled={saving}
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
        </form>
      </section>
    </div>
  )
}