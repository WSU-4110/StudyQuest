import { useState } from 'react'
import { Notice } from './AuthCard.jsx'

// Asks for an email address and sends a link there. `send(email)` returns
// the usual Supabase result, { error }.
function EmailLinkForm({ initialEmail = '', buttonLabel, sentMessage, send }) {
  const [email, setEmail] = useState(initialEmail)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [sent, setSent] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setSent(false)

    try {
      const { error: sendError } = await send(email.trim())
      if (sendError) setError(sendError.message)
      else setSent(true)
    } catch {
      setError('Could not send the email. Check your connection and try again.')
    }

    setBusy(false)
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <label className="auth-label">
        Email address
        <input
          className="auth-input px-round"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="hero@example.com"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>

      {error && <Notice kind="error">{error}</Notice>}
      {sent && <Notice kind="ok">{sentMessage}</Notice>}

      <button className="pixel-btn pixel-btn--gold" type="submit" disabled={busy}>
        {busy ? 'Sending...' : buttonLabel}
      </button>
    </form>
  )
}

export default EmailLinkForm
