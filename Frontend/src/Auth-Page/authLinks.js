// Helpers for the pages that emails from Supabase send people to: confirming
// an email address and choosing a new password.

export const CONFIRM_EMAIL_PATH = '/confirm-email'
export const RESET_PASSWORD_PATH = '/reset-password'
export const MIN_PASSWORD_LENGTH = 8

export const NOT_CONFIGURED_MESSAGE =
  'Supabase is not configured. Copy Frontend/.env.example to Frontend/.env and add your keys.'

// Our own wording for each problem. Text from the address bar is never shown,
// because anyone can put anything in a link.
const PROBLEM_MESSAGES = {
  otp_expired: 'This link has expired or was already used.',
  access_denied: 'This link is not valid any more.',
}
const GENERIC_PROBLEM = 'Something went wrong with this link.'

// Supabase reports a bad link in the address bar, after a # or a ?.
// Returns null when the address has no problem in it.
export function readAuthLinkProblem(location) {
  const params = new URLSearchParams(location?.search ?? '')
  const hash = new URLSearchParams((location?.hash ?? '').replace(/^#/, ''))
  const read = (name) => hash.get(name) ?? params.get(name)

  const error = read('error')
  const errorCode = read('error_code')
  if (!error && !errorCode) return null

  const code = errorCode ?? error
  return { code, message: PROBLEM_MESSAGES[code] ?? GENERIC_PROBLEM }
}

// Returns a message to show, or null when the new password is fine.
export function validateNewPassword(password, confirmation) {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`
  }
  if (password !== confirmation) {
    return 'The two passwords do not match.'
  }
  return null
}

export function isEmailConfirmed(session) {
  const user = session?.user
  return Boolean(user?.email_confirmed_at ?? user?.confirmed_at)
}

// Where an email link should send people back to.
export function getRedirectUrl(origin, path) {
  return `${origin}${path}`
}
