import { describe, expect, it } from 'vitest'
import {
  CONFIRM_EMAIL_PATH,
  getRedirectUrl,
  isEmailConfirmed,
  MIN_PASSWORD_LENGTH,
  readAuthLinkProblem,
  RESET_PASSWORD_PATH,
  validateNewPassword,
} from '../authLinks.js'

describe('readAuthLinkProblem', () => {
  it('reports an expired link from the hash', () => {
    const location = {
      search: '',
      hash: '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid',
    }
    expect(readAuthLinkProblem(location)).toEqual({
      code: 'otp_expired',
      message: 'This link has expired or was already used.',
    })
  })

  it('reads the problem from the query string too', () => {
    const location = { search: '?error=access_denied', hash: '' }
    expect(readAuthLinkProblem(location)).toEqual({
      code: 'access_denied',
      message: 'This link is not valid any more.',
    })
  })

  it('uses our own wording and never the text from the link', () => {
    const location = {
      search: '',
      hash: '#error=server_error&error_description=Send+your+password+to+evil.example',
    }
    const problem = readAuthLinkProblem(location)
    expect(problem.message).toBe('Something went wrong with this link.')
    expect(problem.message).not.toMatch(/evil/)
  })

  it('finds nothing wrong with a good link or an empty address', () => {
    expect(
      readAuthLinkProblem({ search: '', hash: '#access_token=abc&type=recovery' }),
    ).toBeNull()
    expect(readAuthLinkProblem({ search: '', hash: '' })).toBeNull()
    expect(readAuthLinkProblem(undefined)).toBeNull()
  })
})

describe('validateNewPassword', () => {
  it('asks for a long enough password', () => {
    const short = 'a'.repeat(MIN_PASSWORD_LENGTH - 1)
    expect(validateNewPassword(short, short)).toBe(
      `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
    )
    expect(validateNewPassword('', '')).not.toBeNull()
  })

  it('asks for the two entries to match', () => {
    expect(validateNewPassword('longenough1', 'longenough2')).toBe(
      'The two passwords do not match.',
    )
  })

  it('accepts a matching password of the right length', () => {
    const exact = 'a'.repeat(MIN_PASSWORD_LENGTH)
    expect(validateNewPassword(exact, exact)).toBeNull()
  })
})

describe('isEmailConfirmed', () => {
  it('is true once the user has a confirmation time', () => {
    expect(isEmailConfirmed({ user: { email_confirmed_at: '2026-12-06T10:00:00Z' } })).toBe(true)
    expect(isEmailConfirmed({ user: { confirmed_at: '2026-12-06T10:00:00Z' } })).toBe(true)
  })

  it('is false without a session or a confirmation time', () => {
    expect(isEmailConfirmed(null)).toBe(false)
    expect(isEmailConfirmed({ user: { email_confirmed_at: null } })).toBe(false)
    expect(isEmailConfirmed({ user: {} })).toBe(false)
  })
})

describe('getRedirectUrl', () => {
  it('joins the site address and the page', () => {
    expect(getRedirectUrl('http://localhost:5173', CONFIRM_EMAIL_PATH)).toBe(
      'http://localhost:5173/confirm-email',
    )
    expect(getRedirectUrl('https://studyquest.app', RESET_PASSWORD_PATH)).toBe(
      'https://studyquest.app/reset-password',
    )
  })
})
