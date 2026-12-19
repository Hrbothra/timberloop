/**
 * AuthPage — Login / Register.
 *
 * A real account layer with no mock or demo users. Every account is created
 * here (register), starts with zeroed progression, and is verified on sign-in.
 * Switching between the two modes is a deliberate, labelled toggle — the
 * primary action changes to match ("Create account" vs "Sign in").
 *
 * Presentation: an editorial split layout. The left panel states what the
 * product is and shows the forest motif; the right panel is the form. Logic
 * below is unchanged from the previous implementation.
 */
import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Link } from 'react-router-dom'
import TreeArt from '../Components/TreeArt.jsx'
import BrandMark from '../Components/BrandMark.jsx'
import { useAccountsStore } from '../State/accountsStore.js'
import { useUserStore } from '../State/userStore.js'
import { useForestStore } from '../State/forestStore.js'
import { useShopStore } from '../State/shopStore.js'
import { useStatsStore } from '../State/statsStore.js'
import { useSessionStore } from '../State/sessionStore.js'
import { api } from '../State/api.js'

function zeroProgression() {
  // A brand-new account starts clean: no trees, no XP, no cosmetics, no history.
  useForestStore.setState({ trees: [], wither: 0 })
  useShopStore.setState({ ownedSpecies: ['oak'], xp: 0, cosmetics: 0, purchasedAt: {} })
  useStatsStore.setState({ sessions: [], failures: [] })
  useSessionStore.setState({ status: 'idle', _intervalId: null, _startedAt: null })
}

// Establish the backend session so API calls (chat, sessions, forest, shop)
// are authenticated via the HttpOnly cookie. Fire-and-forget: local auth is the
// product of record for the prototype; the backend session is established on
// top so real backend features work when it is reachable. Failures here do not
// block sign-in — they surface as honest "backend offline" states later.
async function establishBackendSession({ email, password, displayName, isRegister }) {
  try {
    if (isRegister) {
      await api.register({ email, password, displayName })
    } else {
      await api.login({ email, password })
    }
  } catch {
    /* backend unreachable — local auth still succeeds */
  }
}

export default function AuthPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from?.pathname || '/dashboard'

  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [verificationPending, setVerificationPending] = useState(false)
  const [busy, setBusy] = useState(false)
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)

  const register = useAccountsStore((s) => s.register)
  const verify = useAccountsStore((s) => s.verify)
  const signIn = useUserStore((s) => s.signIn)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setNotice('')
    setVerificationPending(false)

    const isRegister = mode === 'register'
    if (isRegister && (!displayName.trim() || !email || !password)) {
      setError('Please fill in all fields to create an account.')
      return
    }
    if (!email || !password) {
      setError('Please enter your email and password.')
      return
    }
    // Match the server's password policy (8+), not the old "6 characters" copy.
    if (isRegister && password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setBusy(true)
    try {
      if (isRegister) {
        // Backend first: if reachable, the server-side account is authoritative.
        let backendOk = false
        try {
          const res = await api.register({ email, password, displayName })
          if (res.ok && res.data?.verificationRequired) {
            setVerificationPending(true)
            setNotice('If the address can be registered, we will email a verification link.')
            return
          }
          if (res.ok) backendOk = true
        } catch { backendOk = false }

        // Local registry keeps offline capability. If the backend is up, mirror
        // the account so the local layer and backend stay consistent.
        const localRes = await register({ email, password, displayName })
        if (!localRes.ok && backendOk) {
          // Backend accepted but local says duplicate — mirror a local record
          // for offline continuity.
          useAccountsStore.setState((s) => ({
            accounts: {
              ...s.accounts,
              [String(email).trim().toLowerCase()]: {
                displayName: displayName.trim() || String(email).split('@')[0],
                accountExists: true,
                createdAt: new Date().toISOString(),
              },
            },
          }))
          setError('')
        } else if (!localRes.ok) {
          setError(localRes.error)
          return
        }
        // New account starts zeroed, then signs in.
        zeroProgression()
        const acc = useAccountsStore.getState().accounts[String(email).trim().toLowerCase()]
        signIn({ email: String(email).trim().toLowerCase(), displayName: acc?.displayName || displayName, createdAt: acc?.createdAt || new Date().toISOString() }, remember)
        if (!backendOk) {
          await establishBackendSession({ email, password, displayName, isRegister: true })
        }
      } else {
        // Login: backend is the source of truth when reachable.
        let backendUser = null
        try {
          const res = await api.login({ email, password })
          if (res.ok) backendUser = res.data?.user || null
        } catch { backendUser = null }

        if (backendUser) {
          // Backend authenticated — the server is authoritative.
          signIn({ email: backendUser.email, displayName: backendUser.username || email.split('@')[0], createdAt: backendUser.createdAt, role: backendUser.role }, remember)
          navigate(from, { replace: true })
          return
        }

        // Backend unreachable (or rejected credentials the local layer knows):
        // fall back to the offline local registry.
        const res = await verify({ email, password })
        if (!res.ok) { setError('Sign-in failed. Check your email and password.'); return }
        signIn({ email: res.email, displayName: res.displayName, createdAt: res.createdAt }, remember)
        await establishBackendSession({ email, password, isRegister: false })
      }
      navigate(from, { replace: true })
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function requestPasswordReset() {
    setError('')
    setNotice('')
    if (!email.trim()) {
      setError('Enter your email address first.')
      return
    }

    setBusy(true)
    const res = await api.forgotPassword(email.trim())
    setBusy(false)
    setNotice(res.ok
      ? 'If an account is eligible, we will email a password reset link.'
      : 'Password recovery is temporarily unavailable. Try again later.')
  }

  async function resendVerification() {
    setBusy(true)
    const res = await api.resendVerification(email.trim())
    setBusy(false)
    setNotice(res.ok
      ? 'If the address needs verification, we will send another link.'
      : 'Verification email is temporarily unavailable. Try again later.')
  }

  return (
    <main className="min-h-screen bg-canvas">
      <div className="mx-auto grid min-h-screen max-w-6xl lg:grid-cols-[1.05fr_1fr]">
        {/* ── Editorial panel ── */}
        <section className="relative hidden flex-col justify-between overflow-hidden border-r border-line px-10 py-10 lg:flex xl:px-14">
          <Link to="/home" className="flex items-center gap-2.5" aria-label="Timberloop home">
            <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-brand-600 text-white" aria-hidden="true">
              <BrandMark className="h-[24px] w-[24px]" />
            </span>
            <span className="font-display text-[20px] font-semibold tracking-[-0.015em] text-ink">Timberloop</span>
          </Link>

          <div className="max-w-lg">
            <p className="eyebrow">A quieter way to focus</p>
            <h1 className="mt-3 font-display text-[3rem] font-semibold leading-[1.02] tracking-[-0.025em] text-ink xl:text-[3.4rem]">
              Grow a forest, one focused session at a time.
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-muted">
              Every session you finish plants a tree that stays. Over weeks, your
              concentration becomes something you can actually walk through.
            </p>

            <div className="mt-8 flex items-end gap-6">
              <TreeArt species="oak" stage="mature" className="h-40 w-40 shrink-0" />
              <div className="space-y-3 pb-2 text-sm">
                <p className="flex items-center gap-2 text-muted">
                  <span className="h-1 w-1 rounded-full bg-brand-600" aria-hidden="true" />
                  5 minutes to 2 hours per session
                </p>
                <p className="flex items-center gap-2 text-muted">
                  <span className="h-1 w-1 rounded-full bg-accent-500" aria-hidden="true" />
                  Five growth stages per tree
                </p>
                <p className="flex items-center gap-2 text-muted">
                  <span className="h-1 w-1 rounded-full bg-brand-600" aria-hidden="true" />
                  One living record of your effort
                </p>
              </div>
            </div>
          </div>

          <p className="text-xs text-faint">
            Timberloop — distraction-free productivity that grows with you.
          </p>
        </section>

        {/* ── Form panel ── */}
        <section className="flex items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-md">
            {/* Compact brand for small screens */}
            <div className="mb-8 flex flex-col items-center text-center lg:hidden">
              <Link to="/home" className="mb-3 grid h-12 w-12 place-items-center rounded-xl bg-brand-600 text-white" aria-label="Timberloop home">
                <BrandMark className="h-8 w-8" />
              </Link>
              <h1 className="font-display text-2xl font-semibold text-ink">Timberloop</h1>
              <p className="mt-1 text-sm text-muted">Your forest grows while you work.</p>
            </div>

            <div className="mb-6 hidden lg:block">
              <h2 className="font-display text-2xl font-semibold tracking-[-0.01em] text-ink">
                {mode === 'login' ? 'Welcome back' : 'Start your forest'}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {mode === 'login'
                  ? 'Sign in to see your trees and progress.'
                  : 'New users start fresh — an empty forest ready to grow.'}
              </p>
            </div>

            {/* Mode toggle */}
            <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg border border-line bg-surface p-1">
              {(['login', 'register']).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => { setMode(m); setError(''); setNotice(''); setVerificationPending(false); }}
                  aria-pressed={mode === m}
                  className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
                    mode === m
                      ? 'bg-brand-600 text-white'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {m === 'login' ? 'Sign in' : 'Create account'}
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-line bg-surface p-6 shadow-card sm:p-7">
              <h2 className="text-base font-semibold text-ink lg:sr-only">
                {mode === 'login' ? 'Welcome back' : 'Start your forest'}
              </h2>
              <p className="mt-1 text-sm text-muted lg:sr-only">
                {mode === 'login'
                  ? 'Sign in to see your trees and progress.'
                  : 'New users start fresh — no trees, no XP, an empty forest ready to grow.'}
              </p>

              <form onSubmit={handleSubmit} className="flex flex-col gap-4 lg:mt-0 mt-5" noValidate>
                {mode === 'register' && (
                  <label className="block">
                    <span className="field-label">Display name</span>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="How should we know you?"
                      autoComplete="name"
                      maxLength={40}
                      className="field"
                    />
                  </label>
                )}

                <label className="block">
                  <span className="field-label">Email</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    inputMode="email"
                    className="field"
                  />
                </label>

                <label className="block">
                  <span className="field-label">Password</span>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'}
                      minLength={mode === 'register' ? 8 : undefined}
                      autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                      className="field pr-12"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="btn-icon absolute right-1.5 top-1/2 h-11 w-11 -translate-y-1/2 p-0"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        {showPassword ? (
                          <>
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
                            <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.4" />
                            <path d="M18.8 9.4c-1.7-2-4.7-2.4-7.4-1.1M15.3 16.6c1.7 2 4.7 2.4 7.4 1.1" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
                          </>
                        ) : (
                          <>
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
                            <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.4" />
                            <line x1="1" y1="1" x2="23" y2="23" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                          </>
                        )}
                      </svg>
                    </button>
                  </div>
                </label>

                {mode === 'login' && (
                  <button type="button" className="self-start text-sm font-semibold text-brand-700 hover:underline" onClick={requestPasswordReset} disabled={busy}>
                    Forgot password?
                  </button>
                )}

                {error && (
                  <p className="rounded-md bg-danger/10 px-3 py-2 text-sm font-medium text-danger" role="alert">
                    {error}
                  </p>
                )}
                {notice && (
                  <p className="rounded-md bg-success/10 px-3 py-2 text-sm font-medium text-ink" role="status">
                    {notice}
                    {verificationPending && (
                      <button type="button" onClick={resendVerification} disabled={busy} className="ml-2 font-semibold text-brand-700 underline">
                        Resend link
                      </button>
                    )}
                  </p>
                )}

                <label className="flex items-center gap-2 text-sm text-muted">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="h-4 w-4 rounded border-control-border bg-surface text-brand-600 focus:ring-2 focus:ring-brand-500/20"
                  />
                  <span>Remember me</span>
                </label>

                <button type="submit" disabled={busy} className="btn btn--primary btn--lg w-full">
                  {busy
                    ? 'Please wait…'
                    : mode === 'login'
                      ? 'Sign in'
                      : 'Create account & start focusing'}
                </button>
              </form>
            </div>

            <p className="mt-6 text-center text-xs text-muted">
              {mode === 'login' ? (
                <>
                  New to Timberloop?{' '}
                  <button type="button" onClick={() => { setMode('register'); setError(''); setNotice(''); }} className="font-semibold text-brand-700 underline-offset-2 hover:underline">
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button type="button" onClick={() => { setMode('login'); setError(''); setNotice(''); }} className="font-semibold text-brand-700 underline-offset-2 hover:underline">
                    Sign in
                  </button>
                </>
              )}
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}
