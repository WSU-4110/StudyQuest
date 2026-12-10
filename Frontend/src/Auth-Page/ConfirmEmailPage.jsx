import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { PixelLoader, SIGNED_IN_HOME } from '../components/RouteGuards.jsx'
import { supabase } from '../lib/supabaseClient.js'
import { AuthCard } from './AuthCard.jsx'
import {
  CONFIRM_EMAIL_PATH,
  getRedirectUrl,
  isEmailConfirmed,
  NOT_CONFIGURED_MESSAGE,
  readAuthLinkProblem,
} from './authLinks.js'
import { useAuth } from './AuthContext.jsx'
import EmailLinkForm from './EmailLinkForm.jsx'

function resendConfirmation(email) {
  if (!supabase) return Promise.resolve({ error: { message: NOT_CONFIGURED_MESSAGE } })
  return supabase.auth.resend({
    type: 'signup',
    email,
    options: { emailRedirectTo: getRedirectUrl(window.location.origin, CONFIRM_EMAIL_PATH) },
  })
}

function EmailConfirmedCard() {
  return (
    <AuthCard title="Email confirmed!">
      <p className="auth-text">
        Your account is ready and you are signed in. Time to start your first quest.
      </p>
      <div className="auth-actions">
        <Link className="pixel-btn pixel-btn--gold" to={SIGNED_IN_HOME}>
          Start my quest
        </Link>
      </div>
    </AuthCard>
  )
}

// Shown right after sign-up, when a link has expired, or to anyone who opens
// this page without a link.
function CheckInboxCard({ problem, email }) {
  return (
    <AuthCard title={problem ? 'Link expired' : 'Almost there!'}>
      {problem ? (
        <p className="auth-text">
          {problem.message} Enter your email and we will send a fresh link.
        </p>
      ) : (
        <p className="auth-text">
          {email ? (
            <>
              We sent a confirmation link to <strong>{email}</strong>.
            </>
          ) : (
            'We sent you a confirmation link.'
          )}{' '}
          Open it to finish creating your account. Didn&apos;t get it? Send another below.
        </p>
      )}

      <EmailLinkForm
        initialEmail={email}
        buttonLabel="Send a new link"
        sentMessage="Link sent. Check your inbox."
        send={resendConfirmation}
      />

      <div className="auth-actions">
        <Link className="pixel-btn pixel-btn--ghost" to="/login">
          Back to log in
        </Link>
      </div>
    </AuthCard>
  )
}

// Where the link in the confirmation email lands.
function ConfirmEmailPage() {
  const { session, loading } = useAuth()
  const { state } = useLocation()
  // Read once: the address bar changes after Supabase has handled the link.
  const [problem] = useState(() => readAuthLinkProblem(window.location))

  if (loading) return <PixelLoader label="Checking your link" />
  if (isEmailConfirmed(session)) return <EmailConfirmedCard />
  return <CheckInboxCard problem={problem} email={state?.email ?? ''} />
}

export default ConfirmEmailPage
