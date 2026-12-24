/**
 * AuthPage — Login / Register.
 *
 * A real account layer with no mock or demo users. Every account is created
 * here (register), starts with zeroed progression, and is verified on sign-in.
 * Switching between the two modes is a deliberate, labelled toggle — the
 * primary action changes to match ("Create account" vs "Sign in").
 *
 * Presentation: deep-forest stage on the left, warm paper form on the right.
 * Account logic below is unchanged.
 */
import { useRef, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Eye, EyeOff, Lock, Mail, ShieldCheck, User } from 'lucide-react'
import TreeArt from '../Components/TreeArt.jsx'
import BrandMark from '../Components/BrandMark.jsx'
import TurnstileWidget, { TURNSTILE_SITE_KEY } from '../Components/TurnstileWidget.jsx'
import AnimateTabs from '../Components/ui/animate-tabs.jsx'
import { Button } from '../Components/ui/button.jsx'
import { Checkbox } from '../Components/ui/checkbox.jsx'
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

const MODE_OPTIONS = [
  { value: 'login', label: 'Sign in' },
  { value: 'register', label: 'Create account' },
]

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
  const [turnstileToken, setTurnstileToken] = useState('')
  const [mfaRequired, setMfaRequired] = useState(false)
  const [mfaCode, setMfaCode] = useState('')
  const [useRecovery, setUseRecovery] = useState(false)
  const turnstileRef = useRef(null)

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
        if (TURNSTILE_SITE_KEY && !turnstileToken) {
          setError('Please complete the human verification check.')
          return
        }
        // Backend first: if reachable, the server-side account is authoritative.
        let backendOk = false
        try {
          const res = await api.register({ email, password, displayName, turnstileToken })
          turnstileRef.current?.reset()
          if (res.ok && res.data?.verificationRequired) {
            setVerificationPending(true)
            setNotice('If the address can be registered, we will email a verification link.')
            return
          }
          if (res.ok) backendOk = true
          else if (res.status === 403) {
            setError(res.message || 'Human verification failed. Please retry.')
            return
          }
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
        if (TURNSTILE_SITE_KEY && !turnstileToken && !mfaRequired) {
          setError('Please complete the human verification check.')
          return
        }
        // Login: backend is the source of truth when reachable.
        let backendUser = null
        let mfaError = ''
        try {
          const loginBody = { email, password, turnstileToken }
          if (mfaRequired) {
            if (useRecovery) loginBody.recoveryCode = mfaCode.trim()
            else loginBody.totpCode = mfaCode.trim()
          }
          const res = await api.login(loginBody)
          turnstileRef.current?.reset()
          if (res.ok && res.data?.mfaRequired) {
            setMfaRequired(true)
            setNotice('Enter the 6-digit code from your authenticator app (or use a recovery code).')
            return
          }
          if (res.ok) backendUser = res.data?.user || null
          else if (res.status === 403 || mfaRequired) {
            mfaError = res.message || 'Verification failed. Please check your code and try again.'
          }
        } catch { backendUser = null }

        if (mfaError) {
          setError(mfaError)
          return
        }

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

  function switchMode(next) {
    setMode(next)
    setError('')
    setNotice('')
    setVerificationPending(false)
    setMfaRequired(false)
    setMfaCode('')
    setUseRecovery(false)
    turnstileRef.current?.reset()
  }

  return (
    <div className="tl-auth">
      {/* ── Deep-forest stage ── */}
      <section className="tl-auth__stage" aria-label="About Timberloop">
        <svg className="tl-auth__contours" viewBox="0 0 600 600" fill="none" aria-hidden="true">
          <g stroke="currentColor" strokeWidth="1.2">
            <circle cx="420" cy="210" r="90" />
            <circle cx="420" cy="210" r="150" />
            <circle cx="420" cy="210" r="215" />
            <circle cx="420" cy="210" r="285" />
            <circle cx="420" cy="210" r="360" />
          </g>
        </svg>

        <Link to="/home" className="tl-auth__brand" aria-label="Timberloop home">
          <span className="tl-auth__mark" aria-hidden="true">
            <BrandMark className="h-[24px] w-[24px]" />
          </span>
          <span className="tl-auth__word">Timberloop</span>
        </Link>

        <div className="tl-auth__stage-inner">
          <h1 className="tl-auth__title">
            Grow a forest, <span className="tl-auth__accent">one focused session</span> at a time.
          </h1>
          <p className="tl-auth__lead">
            Every session you finish plants a tree that stays. Over weeks, your
            concentration becomes something you can actually walk through.
          </p>

          <div className="tl-auth__specimen">
            <div className="tl-auth__ring">
              <TreeArt species="oak" stage="mature" className="h-36 w-36" />
            </div>
            <ul className="tl-auth__facts">
              <li>5 minutes to 2 hours per session</li>
              <li>Five growth stages per tree</li>
              <li>One living record of your effort</li>
            </ul>
          </div>
        </div>

        <p className="tl-auth__foot">
          Timberloop — distraction-free productivity that grows with you.
        </p>
      </section>

      {/* ── Paper form panel ── */}
      <section className="tl-auth__panel" aria-label={mode === 'login' ? 'Sign in' : 'Create account'}>
        <Link to="/home" className="tl-auth__home">
          Back to home
          <ArrowUpRight size={13} aria-hidden="true" />
        </Link>

        <div className="tl-auth__panel-inner">
          <AnimateTabs
            ariaLabel="Account mode"
            idPrefix="auth-mode"
            className="tl-auth__toggle"
            options={MODE_OPTIONS}
            value={mode}
            onChange={switchMode}
          />

          <div className="tl-auth__heading">
            <h2 className="tl-auth__h2">
              {mode === 'login' ? 'Welcome back' : 'Start your forest'}
            </h2>
            <p className="tl-auth__sub">
              {mode === 'login'
                ? 'Sign in to see your trees and progress.'
                : 'New users start fresh — an empty forest ready to grow.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="tl-auth__form" noValidate>
            {mode === 'register' && (
              <label className="block">
                <span className="field-label">Display name</span>
                <div className="tl-field-icon">
                  <User size={16} aria-hidden="true" />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="How should we know you?"
                    autoComplete="name"
                    maxLength={40}
                    className="field"
                  />
                </div>
              </label>
            )}

            <label className="block">
              <span className="field-label">Email</span>
              <div className="tl-field-icon">
                <Mail size={16} aria-hidden="true" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  inputMode="email"
                  className="field"
                />
              </div>
            </label>

            <label className="block">
              <span className="field-label">Password</span>
              <div className="tl-field-icon tl-field-icon--password">
                <Lock size={16} aria-hidden="true" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'}
                  minLength={mode === 'register' ? 8 : undefined}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  className="field"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="tl-password-toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <Eye size={17} aria-hidden="true" />
                  ) : (
                    <EyeOff size={17} aria-hidden="true" />
                  )}
                </button>
              </div>
            </label>

            {mode === 'login' && mfaRequired && (
              <div className="space-y-2 rounded-lg border border-line bg-surface2/60 p-3">
                <label className="block">
                  <span className="field-label flex items-center gap-1.5">
                    <ShieldCheck size={14} aria-hidden="true" />
                    {useRecovery ? 'Recovery code' : 'Authenticator code (6 digits)'}
                  </span>
                  <input
                    type="text"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder={useRecovery ? 'XXXXX-XXXXX' : '123456'}
                    autoComplete="one-time-code"
                    inputMode={useRecovery ? 'text' : 'numeric'}
                    maxLength={useRecovery ? 16 : 6}
                    className="field mt-1 tracking-widest"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => { setUseRecovery((v) => !v); setMfaCode('') }}
                  className="tl-auth__link text-xs"
                >
                  {useRecovery ? 'Use 6-digit authenticator code instead' : 'Use a recovery code instead'}
                </button>
              </div>
            )}

            <TurnstileWidget
              ref={turnstileRef}
              action={mode === 'register' ? 'signup' : 'login'}
              onToken={setTurnstileToken}
              onError={setError}
            />

            {error && (
              <p className="tl-auth__alert tl-auth__alert--error" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="tl-auth__alert tl-auth__alert--notice" role="status">
                {notice}
                {verificationPending && (
                  <button
                    type="button"
                    onClick={resendVerification}
                    disabled={busy}
                    className="tl-auth__link ml-2"
                  >
                    Resend link
                  </button>
                )}
              </p>
            )}

            <div className="tl-auth__row">
              <label className="tl-check-row">
                <Checkbox
                  checked={remember}
                  onCheckedChange={(checked) => setRemember(checked === true)}
                />
                <span>Remember me</span>
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  className="tl-auth__link"
                  onClick={requestPasswordReset}
                  disabled={busy}
                >
                  Forgot password?
                </button>
              )}
            </div>

            <Button type="submit" size="lg" disabled={busy} className="w-full">
              {busy
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account & start focusing'}
            </Button>
          </form>

          <p className="tl-auth__switch">
            {mode === 'login' ? (
              <>
                New to Timberloop?{' '}
                <button type="button" onClick={() => switchMode('register')} className="tl-auth__link">
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button type="button" onClick={() => switchMode('login')} className="tl-auth__link">
                  Sign in
                </button>
              </>
            )}
          </p>
          <p className="tl-auth__secure">
            Your forest is tied to your account. Progress syncs when the server is reachable.
          </p>
        </div>
      </section>
    </div>
  )
}
