import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../State/api.js'

export default function AuthActionPage() {
  const [params] = useSearchParams()
  const kind = params.get('kind')
  const token = params.get('token') || ''
  const started = useRef(false)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (kind !== 'verify' || started.current) return
    started.current = true
    api.verifyEmail(token).then((res) => {
      if (res.ok) setMessage('Your email is verified. You can sign in now.')
      else setError('This verification link is invalid or expired. Request a new one from sign in.')
    })
  }, [kind, token])

  async function submitReset(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    if (password.length < 8 || password.length > 128 || password !== confirmation) {
      setError('Enter matching passwords between 8 and 128 characters.')
      return
    }

    setBusy(true)
    const res = await api.resetPassword(token, password)
    setBusy(false)
    if (res.ok) setMessage('Your password has been reset. Sign in with your new password.')
    else setError('This reset link is invalid or expired. Request another password reset.')
  }

  const isVerify = kind === 'verify'
  const validAction = isVerify || kind === 'reset'

  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-4 py-12">
      <section className="panel w-full max-w-md p-7 sm:p-9" aria-labelledby="auth-action-title">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">Timberloop account</p>
        <h1 id="auth-action-title" className="mt-3 font-display text-3xl font-semibold text-ink">
          {isVerify ? 'Verify your email' : kind === 'reset' ? 'Choose a new password' : 'Invalid account link'}
        </h1>

        {!validAction && <p className="mt-4 text-sm text-muted">Open the full link from your email, or request a new one.</p>}
        {isVerify && !message && !error && <p className="mt-4 text-sm text-muted">Checking your verification link…</p>}
        {kind === 'reset' && !message && (
          <form className="mt-6 space-y-4" onSubmit={submitReset}>
            <label className="block text-sm font-medium text-ink">
              New password
              <input className="input mt-2 w-full" type="password" autoComplete="new-password" minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} required />
            </label>
            <label className="block text-sm font-medium text-ink">
              Confirm password
              <input className="input mt-2 w-full" type="password" autoComplete="new-password" minLength={8} maxLength={128} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required />
            </label>
            <button className="btn btn--primary w-full" type="submit" disabled={busy || !token}>
              {busy ? 'Saving…' : 'Reset password'}
            </button>
          </form>
        )}

        {message && <p className="mt-5 rounded-lg bg-success/10 p-3 text-sm text-ink" role="status">{message}</p>}
        {error && <p className="mt-5 rounded-lg bg-danger/10 p-3 text-sm text-danger" role="alert">{error}</p>}
        <Link className="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 hover:underline" to="/login">Back to sign in</Link>
      </section>
    </main>
  )
}
