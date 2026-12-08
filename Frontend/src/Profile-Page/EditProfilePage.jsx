import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  getMyProfile,
  isUsernameAvailable,
  updateProfile,
} from '../services/profiles.js'
import {
  DEFAULT_TITLE,
  refreshMyAchievements,
  getMyEarnedTitles,
  setProfileTitle,
} from '../services/achievements.js'
import './ProfilePage.css'

export default function EditProfilePage() {
  const navigate = useNavigate()

  const [originalUsername, setOriginalUsername] = useState('')
  const [originalBio, setOriginalBio] = useState('')
  const [username, setUsername] = useState('')
  const [bio, setBio] = useState('')

  const [earnedTitles, setEarnedTitles] = useState([])
  const [selectedTitle, setSelectedTitle] = useState('')
  const [originalTitle, setOriginalTitle] = useState('')
  const [titlesLoading, setTitlesLoading] = useState(true)
  const [titlesError, setTitlesError] = useState('')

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

        try {
          // Unlock achievements based on current player statistics.
          await refreshMyAchievements()

          // Retrieve all titles the player has earned.
          const titles = await getMyEarnedTitles()

          if (!active) return

          const currentTitle = titles.find(
            (title) => title.is_selected
          )

          const currentTitleId =
            currentTitle?.achievement_id ?? ''

          setEarnedTitles(titles)
          setSelectedTitle(currentTitleId)
          setOriginalTitle(currentTitleId)
        } catch (err) {
          if (active) {
            setTitlesError(
              err.message || 'Failed to load earned titles.'
            )
          }
        } finally {
          if (active) {
            setTitlesLoading(false)
          }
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

    const titleChanged =
      !titlesLoading &&
      !titlesError &&
      selectedTitle !== originalTitle

    if (
      titleChanged &&
      selectedTitle !== '' &&
      !earnedTitles.some(
        (title) => title.achievement_id === selectedTitle
      )
    ) {
      setError('You have not earned this title.')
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

      // Only update the selected title when it has changed.
      if (titleChanged) {
        await setProfileTitle(
          selectedTitle === '' ? null : selectedTitle
        )

        setOriginalTitle(selectedTitle)
      }

      navigate('/profile', { replace: true })
    } catch (err) {
      const message =
        err.message || 'Failed to update profile.'

      setError(
        profileSaved
          ? `Your username and bio were saved, but your title could not be updated. ${message}`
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

  const titlePreview =
    earnedTitles.find(
      (title) => title.achievement_id === selectedTitle
    )?.title ?? DEFAULT_TITLE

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

          <div className="profile-form-group">
            <label htmlFor="profile-title">
              Player Title
            </label>

            {titlesLoading ? (
              <p role="status">
                Loading earned titles...
              </p>
            ) : titlesError ? (
              <p
                className="profile-form-error"
                role="alert"
              >
                {titlesError}
              </p>
            ) : (
              <>
                <select
                  id="profile-title"
                  className="profile-title-select"
                  value={selectedTitle}
                  onChange={(event) =>
                    setSelectedTitle(event.target.value)
                  }
                  disabled={saving}
                >
                  <option value="">
                    {DEFAULT_TITLE} (Default)
                  </option>

                  {earnedTitles.map((title) => (
                    <option
                      key={title.achievement_id}
                      value={title.achievement_id}
                    >
                      {title.title}
                    </option>
                  ))}
                </select>

                <small>
                  Earn achievements to unlock more titles.
                  You can restore the default title at any time.
                </small>

                <div className="profile-title-preview">
                  <small>Title Preview</small>

                  <span className="profile-title-preview-name">
                    {username.trim() || originalUsername}
                  </span>

                  <span className="profile-title-preview-value">
                    {titlePreview}
                  </span>
                </div>

                <small>
                  {earnedTitles.length}{' '}
                  {earnedTitles.length === 1
                    ? 'title'
                    : 'titles'} earned
                </small>
              </>
            )}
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
              disabled={saving || titlesLoading}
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