import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PixelLoader, SIGNED_IN_HOME } from '../components/RouteGuards.jsx'
import { supabase } from '../lib/supabaseClient.js'
import { AuthCard, Notice } from './AuthCard.jsx'
import {
  getRedirectUrl,
  MIN_PASSWORD_LENGTH,
  NOT_CONFIGURED_MESSAGE,
  readAuthLinkProblem,
  RESET_PASSWORD_PATH,
  validateNewPassword,
} from './authLinks.js'
import { useAuth } from './AuthContext.jsx'
import EmailLinkForm from './EmailLinkForm.jsx'

function sendResetLink(email) {
  if (!supabase) return Promise.resolve({ error: { message: NOT_CONFIGURED_MESSAGE } })
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: getRedirectUrl(window.location.origin, RESET_PASSWORD_PATH),
  })
}

// The reset link signs the player in, so this card runs while they are signed in.
function NewPasswordCard({ onDone }) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(event) {
    event.preventDefault()
    setError(null)

    const problem = validateNewPassword(password, confirmation)
    if (problem) {
      setError(problem)
      return
    }
    if (!supabase) {
      setError(NOT_CONFIGURED_MESSAGE)
      return
    }

    setBusy(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) setError(updateError.message)
      else onDone()
    } catch {
      setError('Could not save your password. Check your connection and try again.')
    }
    setBusy(false)
  }

  const fieldType = showPasswords ? 'text' : 'password'

  return (
    <AuthCard title="Pick a new password">
      <p className="auth-text">Pick a password you have not used before.</p>

      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="auth-label">
          New password
          <input
            className="auth-input px-round"
            type={fieldType}
            name="new-password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <span className="auth-hint">At least {MIN_PASSWORD_LENGTH} characters.</span>
        </label>

        <label className="auth-label">
          Confirm new password
          <input
            className="auth-input px-round"
            type={fieldType}
            name="confirm-password"
            autoComplete="new-password"
            required
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </label>

        <label className="auth-check">
          <input
            type="checkbox"
            checked={showPasswords}
            onChange={(event) => setShowPasswords(event.target.checked)}
          />
          Show passwords
        </label>

        {error && <Notice kind="error">{error}</Notice>}

        <button className="pixel-btn pixel-btn--gold" type="submit" disabled={busy}>
          {busy ? 'Saving...' : 'Save new password'}
        </button>
      </form>
    </AuthCard>
  )
}

function PasswordUpdatedCard() {
  return (
    <AuthCard title="Password updated!">
      <p className="auth-text">
        Your new password is saved and you are signed in. Next time, log in with it.
      </p>
      <div className="auth-actions">
        <Link className="pixel-btn pixel-btn--gold" to={SIGNED_IN_HOME}>
          Go to my quests
        </Link>
      </div>
    </AuthCard>
  )
}

// Shown when the link did not sign the player in: it expired, was used
// already, or this page was opened without one.
function ResetLinkCard({ problem }) {
  return (
    <AuthCard title={problem ? 'Link expired' : 'Reset your password'}>
      <p className="auth-text">
        {problem ? `${problem.message} ` : ''}
        Enter your email and we will send a link to choose a new password.
      </p>

      <EmailLinkForm
        buttonLabel="Send reset link"
        sentMessage="Reset link sent. Check your inbox."
        send={sendResetLink}
      />

      <div className="auth-actions">
        <Link className="pixel-btn pixel-btn--ghost" to="/login">
          Back to log in
        </Link>
      </div>
    </AuthCard>
  )
}

// Where the link in the password reset email lands.
function ResetPasswordPage() {
  const { session, loading } = useAuth()
  const [done, setDone] = useState(false)
  // Read once: the address bar changes after Supabase has handled the link.
  const [problem] = useState(() => readAuthLinkProblem(window.location))

  if (loading) return <PixelLoader label="Checking your link" />
  if (done) return <PasswordUpdatedCard />
  if (!session) return <ResetLinkCard problem={problem} />
  return <NewPasswordCard onDone={() => setDone(true)} />
}

export default ResetPasswordPage
