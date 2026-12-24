/**
 * SettingsPage.jsx — Application preferences.
 *
 * Comprehensive settings with real store backing. Every toggle and picker
 * does something. Sections: focus, appearance, timer background, data, about.
 *
 * // ui-ux-pro-max skill: settings layout §Layout
 */
import React, { useState, useCallback, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useSessionStore } from '../State/sessionStore.js'
import { useThemeStore, ACCENT_COLORS } from '../State/themeStore.js'
import { useAppearanceStore, BACKGROUND_OPTIONS } from '../State/appearanceStore.js'
import { useExportStore } from '../State/exportStore.js'
import { BLOCK_MODES, SUGGESTED_SITES, useSiteBlockStore } from '../State/siteBlockStore.js'
import ConfirmDialog from '../Components/ui/ConfirmDialog.jsx'
import { useToast } from '../Components/ui/Toast.jsx'
import { api } from '../State/api.js'

const DURATION_OPTIONS = [5, 10, 15, 20, 25, 30, 45, 60]

/* ── Section wrapper ──────────────────────────────────────────────────────── */
function SettingSection({ title, description, children }) {
  return (
    <section className="mb-8">
      <h2 className="font-display text-lg font-bold text-ink mb-1">{title}</h2>
      {description && <p className="text-sm text-muted mb-4">{description}</p>}
      {children}
    </section>
  )
}

/* ── Theme / appearance ───────────────────────────────────────────────────── */
function ThemeSettings() {
  const themeMode = useThemeStore((s) => s.themeMode)
  const setThemeMode = useThemeStore((s) => s.setThemeMode)
  const accentId = useThemeStore((s) => s.accentId)
  const setAccentById = useThemeStore((s) => s.setAccentById)
  const toast = useToast()

  const THEMES = [
    { id: 'system', label: 'System', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg> },
    { id: 'light', label: 'Light', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg> },
    { id: 'dark', label: 'Dark', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg> },
  ]

  return (
    <SettingSection title="Appearance" description="Control the visual theme and accent colors.">
      <div className="panel panel--padded space-y-5">
        {/* Theme mode */}
        <div>
          <p className="text-sm font-semibold text-ink mb-2">Mode</p>
          <div className="flex gap-2">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setThemeMode(t.id)
                  toast.success({ title: 'Theme updated', description: `${t.label} mode applied.` })
                }}
                className={`btn btn--sm flex items-center gap-1.5 ${themeMode === t.id ? 'btn--primary' : 'btn--secondary'}`}
                aria-pressed={themeMode === t.id}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Accent color */}
        <div>
          <p className="text-sm font-semibold text-ink mb-2">Accent color</p>
          <div className="swatch-group" role="radiogroup" aria-label="Accent color">
            {ACCENT_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={accentId === c.id}
                aria-label={c.label}
                onClick={() => setAccentById(c.id)}
                className="swatch"
                style={{ backgroundColor: c.hex }}
                title={c.label}
              >
                {accentId === c.id && (
                  <svg className="absolute inset-0 m-auto" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </SettingSection>
  )
}

/* ── Timer background ─────────────────────────────────────────────────────── */
function TimerBackgroundSettings() {
  const background = useAppearanceStore((s) => s.background)
  const setBackground = useAppearanceStore((s) => s.setBackground)

  return (
    <SettingSection title="Timer background" description="Choose the background color shown during focus sessions.">
      <div className="panel panel--padded">
        <div className="swatch-group" role="radiogroup" aria-label="Timer background color">
          {BACKGROUND_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={background === opt.id}
              aria-label={opt.label}
              onClick={() => setBackground(opt.id)}
              className="swatch"
              style={{ backgroundColor: opt.bg }}
              title={opt.label}
            >
              {background === opt.id && (
                <svg className="absolute inset-0 m-auto" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 13l4 4L19 7" />
                </svg>
              )}
            </button>
          ))}
        </div>
      </div>
    </SettingSection>
  )
}

/* ── Focus duration ───────────────────────────────────────────────────────── */
function FocusDurationSettings() {
  const durationMinutes = useSessionStore((s) => s.durationMinutes)
  const shortBreakMinutes = useSessionStore((s) => s.shortBreakMinutes)
  const longBreakMinutes = useSessionStore((s) => s.longBreakMinutes)
  const setDuration = useSessionStore((s) => s.setDuration)
  const setBreakDuration = useSessionStore((s) => s.setBreakDuration)

  return (
    <SettingSection title="Default focus duration" description="The default shown when you open the timer. You can adjust it there too.">
      <div className="panel panel--padded">
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">Default focus duration</legend>
          {DURATION_OPTIONS.map((min) => (
            <button
              key={min}
              type="button"
              aria-pressed={durationMinutes === min}
              onClick={() => setDuration(min)}
              className={durationMinutes === min ? 'btn btn--primary btn--sm' : 'btn btn--secondary btn--sm'}
            >
              {min}m
            </button>
          ))}
        </fieldset>
        <div className="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-ink">
            Short break
            <span className="mt-1 flex items-center gap-2">
              <input className="field w-20" type="number" min="1" max="60" value={shortBreakMinutes} onChange={(event) => setBreakDuration('short', event.target.value)} aria-label="Short break length in minutes" />
              <span className="text-xs font-normal text-muted">minutes</span>
            </span>
          </label>
          <label className="text-sm font-medium text-ink">
            Long break
            <span className="mt-1 flex items-center gap-2">
              <input className="field w-20" type="number" min="1" max="60" value={longBreakMinutes} onChange={(event) => setBreakDuration('long', event.target.value)} aria-label="Long break length in minutes" />
              <span className="text-xs font-normal text-muted">minutes</span>
            </span>
          </label>
        </div>
        <p className="mt-2 text-xs text-muted">Choose a short or long break after a completed focus session. Breaks can be skipped at any time.</p>
      </div>
    </SettingSection>
  )
}

function WebsiteGuardSettings() {
  const [input, setInput] = useState('')
  const enabled = useSiteBlockStore((s) => s.enabled)
  const mode = useSiteBlockStore((s) => s.mode)
  const onlyDuringSessions = useSiteBlockStore((s) => s.onlyDuringSessions)
  const blockedSites = useSiteBlockStore((s) => s.blockedSites)
  const allowedSites = useSiteBlockStore((s) => s.allowedSites)
  const setEnabled = useSiteBlockStore((s) => s.setEnabled)
  const setMode = useSiteBlockStore((s) => s.setMode)
  const setOnlyDuringSessions = useSiteBlockStore((s) => s.setOnlyDuringSessions)
  const addSite = useSiteBlockStore((s) => s.addSite)
  const removeSite = useSiteBlockStore((s) => s.removeSite)
  const toast = useToast()
  const sites = mode === 'block' ? blockedSites : allowedSites

  useEffect(() => {
    const timer = setTimeout(() => {
      useSiteBlockStore.getState().saveToServer().catch(() => {})
    }, 500)
    return () => clearTimeout(timer)
  }, [enabled, mode, onlyDuringSessions, blockedSites, allowedSites])

  const submit = (event) => {
    event.preventDefault()
    const added = addSite(input)
    if (!added) {
      toast.error({ title: 'Website not added', description: 'Enter a valid domain that is not already in this list.' })
      return
    }
    setInput('')
  }

  return (
    <SettingSection title="Website rules" description="Choose blocked websites or allow only a work list during focus sessions.">
      <div className="panel panel--padded space-y-4">
        <label className="flex items-center justify-between gap-4 text-sm font-medium text-ink">
          Enable website guard
          <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Website rule mode">
          {BLOCK_MODES.map((item) => <button key={item.id} type="button" className={`btn btn--sm ${mode === item.id ? 'btn--primary' : 'btn--secondary'}`} aria-pressed={mode === item.id} onClick={() => setMode(item.id)}>{item.label}</button>)}
        </div>
        <p className="text-xs text-muted">{BLOCK_MODES.find((item) => item.id === mode)?.hint}</p>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={onlyDuringSessions} onChange={(event) => setOnlyDuringSessions(event.target.checked)} />
          Enforce only during focus sessions
        </label>
        <form className="flex gap-2" onSubmit={submit}>
          <input className="field min-w-0 flex-1" value={input} onChange={(event) => setInput(event.target.value)} placeholder="example.com" aria-label="Website domain" />
          <button type="submit" className="btn btn--primary btn--sm">Add domain</button>
        </form>
        <div className="flex flex-wrap gap-2">
          {sites.map((site) => <span key={site} className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs text-ink">{site}<button type="button" className="ml-1 text-muted hover:text-danger" aria-label={`Remove ${site}`} onClick={() => removeSite(site)}>×</button></span>)}
          {sites.length === 0 && <p className="text-xs text-muted">No domains added yet.</p>}
        </div>
        {mode === 'block' && <div className="flex flex-wrap gap-2">{SUGGESTED_SITES.filter((site) => !blockedSites.includes(site)).map((site) => <button key={site} type="button" className="btn btn--secondary btn--sm" onClick={() => addSite(site)}>+ {site}</button>)}</div>}
        <div className="rounded-md2 border border-line bg-surface2 p-3 text-xs text-muted">
          Save your blocked or allowed domains here. For browser tab enforcement, install the included Timberloop Focus Guard extension from <code>04-FRONTEND/app/extension</code> using your browser’s “Load unpacked” option. Keep Timberloop open so session-only rules stay current.
        </div>
      </div>
    </SettingSection>
  )
}

/* ── Data management ──────────────────────────────────────────────────────── */
function DataSettings() {
  const [confirmClearOpen, setConfirmClearOpen] = useState(false)
  const [importError, setImportError] = useState(null)
  const toast = useToast()
  const fileInputRef = React.useRef(null)

  const handleExportJSON = useCallback(() => {
    const res = useExportStore.getState().exportJSON()
    toast.success({
      title: 'Exported',
      description: `Backup saved as ${res.filename}.`,
    })
  }, [toast])

  const handleExportCSV = useCallback(() => {
    const res = useExportStore.getState().exportCSV()
    if (res.rows === 0) {
      toast.info({ title: 'No data', description: 'No sessions to export yet.' })
      return
    }
    toast.success({
      title: 'Exported',
      description: `Exported ${res.rows} sessions as CSV.`,
    })
  }, [toast])

  const handleImportFile = useCallback((e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const res = useExportStore.getState().importJSON(String(reader.result))
      if (res.ok) {
        toast.success({
          title: 'Import scheduled',
          description: 'Your data will be restored after the page reloads.',
        })
        setImportError(null)
      } else {
        setImportError(res.error || 'Import failed.')
        toast.error({ title: 'Import failed', description: res.error || 'Unknown error.' })
      }
    }
    reader.onerror = () => {
      setImportError('Could not read the selected file.')
      toast.error({ title: 'Import failed', description: 'Could not read the selected file.' })
    }
    reader.readAsText(file)
    // Reset the input so the same file can be chosen again.
    e.target.value = ''
  }, [toast])

  const handleClearAll = useCallback(() => {
    useExportStore.getState().clearAllData(true)
    setConfirmClearOpen(false)
  }, [])

  return (
    <SettingSection title="Your data" description="Export your progress for backup, import a backup, or clear it to start fresh.">
      <div className="panel panel--padded space-y-4">
        <p className="text-sm text-muted">
          All tree plantings, session history, XP, achievements, and preferences live in your
          browser's local storage. Export them for safekeeping before clearing.
        </p>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleExportJSON} className="btn btn--primary btn--sm">
            Export JSON
          </button>
          <button type="button" onClick={handleExportCSV} className="btn btn--secondary btn--sm">
            Export CSV
          </button>

          {/* Import */}
          <label className="btn btn--secondary btn--sm cursor-pointer">
            Import backup
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={handleImportFile}
            />
          </label>

          <button type="button" onClick={() => setConfirmClearOpen(true)} className="btn btn--danger btn--sm ml-auto">
            Clear all data
          </button>
        </div>

        {importError && (
          <div className="rounded-md2 border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">
            {importError}
          </div>
        )}

        <ConfirmDialog
          open={confirmClearOpen}
          title="Clear all data?"
          description="This will permanently delete your forest, trees, sessions, XP, achievements, and preferences. This cannot be undone. Export a backup first if you might want it back."
          confirmLabel="Clear everything"
          cancelLabel="Keep my data"
          variant="danger"
          onConfirm={handleClearAll}
          onCancel={() => setConfirmClearOpen(false)}
        />
      </div>
    </SettingSection>
  )
}

/* ── Security: Two-Factor Auth (TOTP) & Phone OTP ────────────────────────── */
function SecuritySettings() {
  const [status, setStatus] = useState(null)
  const [setupData, setSetupData] = useState(null)
  const [totpCode, setTotpCode] = useState('')
  const [disablePassword, setDisablePassword] = useState('')
  const [disableCode, setDisableCode] = useState('')
  const [phoneInput, setPhoneInput] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [devPreviewCode, setDevPreviewCode] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  const loadStatus = useCallback(async () => {
    const res = await api.mfaStatus()
    if (res.ok) {
      setStatus(res.data)
      if (res.data?.phoneNumber) setPhoneInput(res.data.phoneNumber)
    }
  }, [])

  useEffect(() => {
    loadStatus().catch(() => {})
  }, [loadStatus])

  const start2faSetup = async () => {
    setBusy(true)
    const res = await api.setup2fa()
    setBusy(false)
    if (!res.ok) {
      toast.error({ title: '2FA setup failed', description: res.message || 'Sign in to the backend server first.' })
      return
    }
    setSetupData(res.data)
    setTotpCode('')
  }

  const confirm2fa = async (e) => {
    e.preventDefault()
    setBusy(true)
    const res = await api.enable2fa(totpCode.trim())
    setBusy(false)
    if (!res.ok) {
      toast.error({ title: 'Invalid code', description: res.message || 'Check the 6-digit code in your authenticator app.' })
      return
    }
    setSetupData(null)
    setTotpCode('')
    toast.success({ title: '2FA enabled', description: 'Your account is now protected with TOTP two-factor authentication.' })
    await loadStatus()
  }

  const handleDisable2fa = async (e) => {
    e.preventDefault()
    setBusy(true)
    const res = await api.disable2fa({ password: disablePassword, code: disableCode.trim() })
    setBusy(false)
    if (!res.ok) {
      toast.error({ title: 'Could not disable 2FA', description: res.message || 'Check your password and code.' })
      return
    }
    setDisablePassword('')
    setDisableCode('')
    toast.success({ title: '2FA disabled', description: 'Two-factor authentication has been turned off.' })
    await loadStatus()
  }

  const handleSendOtp = async (e) => {
    e.preventDefault()
    setBusy(true)
    setDevPreviewCode('')
    const res = await api.sendPhoneOtp(phoneInput.trim())
    setBusy(false)
    if (!res.ok) {
      toast.error({ title: 'Could not send OTP', description: res.message || 'Check the phone format (+15551234567).' })
      return
    }
    setOtpSent(true)
    if (res.data?.devCode) setDevPreviewCode(res.data.devCode)
    toast.success({
      title: res.data?.mode === 'dev_preview' ? 'OTP generated (dev preview)' : 'OTP sent',
      description: res.data?.mode === 'dev_preview'
        ? 'No SMS provider configured locally — use the preview code shown below.'
        : 'Enter the 6-digit code sent to your phone.',
    })
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    setBusy(true)
    const res = await api.verifyPhoneOtp(otpCode.trim())
    setBusy(false)
    if (!res.ok) {
      toast.error({ title: 'Verification failed', description: res.message || 'Check the 6-digit OTP code.' })
      return
    }
    setOtpSent(false)
    setOtpCode('')
    setDevPreviewCode('')
    toast.success({ title: 'Phone verified', description: `${res.data?.phoneNumber} is now verified.` })
    await loadStatus()
  }

  const handleRemovePhone = async () => {
    setBusy(true)
    const res = await api.removePhone()
    setBusy(false)
    if (res.ok) {
      setPhoneInput('')
      setOtpSent(false)
      setDevPreviewCode('')
      toast.success({ title: 'Phone removed', description: 'Your verified phone number was removed.' })
      await loadStatus()
    }
  }

  return (
    <SettingSection
      title="Account security (2FA & Phone OTP)"
      description="Protect your account with an authenticator app (RFC 6238 TOTP) and optional phone OTP verification."
    >
      <div className="space-y-4">
        {/* TOTP 2FA */}
        <div className="panel panel--padded space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-ink">Two-factor authentication (TOTP)</p>
              <p className="text-xs text-muted">
                {status?.enabled
                  ? `Enabled · ${status.recoveryCodesRemaining ?? 0} recovery codes remaining`
                  : 'Off · Add an authenticator app like Google Authenticator, Authy, or 1Password'}
              </p>
            </div>
            {!status?.enabled && !setupData && (
              <button type="button" onClick={start2faSetup} disabled={busy} className="btn btn--primary btn--sm">
                Enable 2FA
              </button>
            )}
          </div>

          {setupData && (
            <div className="space-y-3 rounded-lg border border-line bg-surface2/50 p-3 text-xs">
              <p className="font-semibold text-ink">Step 1: Add this setup key to your authenticator app</p>
              <div className="flex flex-wrap items-center gap-2">
                <code className="rounded bg-surface px-2 py-1 font-mono text-ink select-all">{setupData.secret}</code>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => navigator.clipboard?.writeText(setupData.secret)}
                >
                  Copy key
                </button>
              </div>
              <p className="text-muted break-all">URI: <code className="font-mono">{setupData.otpauthUri}</code></p>

              <p className="font-semibold text-ink pt-1">Step 2: Save your 8 single-use recovery codes</p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {setupData.recoveryCodes.map((rc) => (
                  <code key={rc} className="rounded border border-line bg-surface px-2 py-1 text-center font-mono text-ink">
                    {rc}
                  </code>
                ))}
              </div>

              <form onSubmit={confirm2fa} className="flex flex-wrap items-center gap-2 pt-2">
                <input
                  type="text"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  inputMode="numeric"
                  maxLength={6}
                  className="field w-44 tracking-widest"
                  aria-label="6-digit authenticator code"
                />
                <button type="submit" disabled={busy} className="btn btn--primary btn--sm">Verify & enable</button>
                <button type="button" onClick={() => setSetupData(null)} className="btn btn--ghost btn--sm">Cancel</button>
              </form>
            </div>
          )}

          {status?.enabled && (
            <form onSubmit={handleDisable2fa} className="flex flex-wrap items-end gap-2 border-t border-line pt-3">
              <label className="text-xs text-muted">
                Current password
                <input
                  type="password"
                  value={disablePassword}
                  onChange={(e) => setDisablePassword(e.target.value)}
                  className="field mt-1 w-44"
                />
              </label>
              <label className="text-xs text-muted">
                6-digit TOTP code
                <input
                  type="text"
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value)}
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  className="field mt-1 w-32"
                />
              </label>
              <button type="submit" disabled={busy} className="btn btn--danger btn--sm">Disable 2FA</button>
            </form>
          )}
        </div>

        {/* Phone OTP */}
        <div className="panel panel--padded space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-ink">Phone OTP verification</p>
              <p className="text-xs text-muted">
                {status?.phoneVerified
                  ? `Verified: ${status.phoneNumber}`
                  : 'Verify a phone number in E.164 format (e.g. +15551234567).'}
                {status?.smsMode === 'dev_preview' && ' · Dev preview mode (no SMS provider configured)'}
              </p>
            </div>
            {status?.phoneVerified && (
              <button type="button" onClick={handleRemovePhone} disabled={busy} className="btn btn--secondary btn--sm">
                Remove phone
              </button>
            )}
          </div>

          <form onSubmit={handleSendOtp} className="flex flex-wrap items-center gap-2">
            <input
              type="tel"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="+15551234567"
              aria-label="Phone number"
              className="field min-w-[200px] flex-1"
            />
            <button type="submit" disabled={busy} className="btn btn--secondary btn--sm">
              {otpSent ? 'Resend OTP' : 'Send OTP'}
            </button>
          </form>

          {devPreviewCode && (
            <p className="rounded-md2 border border-line bg-surface2 px-3 py-2 text-xs text-ink" role="status">
              <strong>Dev preview code (no real SMS sent):</strong>{' '}
              <code className="font-mono tracking-widest">{devPreviewCode}</code>
            </p>
          )}

          {otpSent && (
            <form onSubmit={handleVerifyOtp} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="6-digit OTP"
                inputMode="numeric"
                maxLength={6}
                aria-label="6-digit phone OTP code"
                className="field w-36 tracking-widest"
              />
              <button type="submit" disabled={busy} className="btn btn--primary btn--sm">Verify phone</button>
            </form>
          )}
        </div>
      </div>
    </SettingSection>
  )
}

/* ── About ────────────────────────────────────────────────────────────────── */
function AboutSection() {
  return (
    <SettingSection title="About the app">
      <div className="panel panel--padded">
        <p className="text-sm text-muted">Timberloop 0.1 — design preview</p>
        <div className="mt-3 flex flex-wrap gap-4 text-sm">
          <Link to="/about" className="text-brand-600 font-semibold hover:underline dark:text-brand-300">About</Link>
          <Link to="/privacy" className="text-brand-600 font-semibold hover:underline dark:text-brand-300">Privacy</Link>
          <Link to="/faqs" className="text-brand-600 font-semibold hover:underline dark:text-brand-300">FAQs</Link>
        </div>
      </div>
    </SettingSection>
  )
}

/* ── Main ─────────────────────────────────────────────────────────────────── */
export default function SettingsPage() {
  return (
    <div className="page">
      <header className="mb-8 pt-2">
        <p className="eyebrow">Preferences</p>
        <h1 className="mt-3 font-display text-4xl font-bold text-ink sm:text-5xl">Settings</h1>
      </header>

      <FocusDurationSettings />
      <div className="hairline mb-8" />

      <WebsiteGuardSettings />
      <div className="hairline mb-8" />

      <SecuritySettings />
      <div className="hairline mb-8" />

      <ThemeSettings />
      <div className="hairline mb-8" />

      <TimerBackgroundSettings />
      <div className="hairline mb-8" />

      <DataSettings />
      <div className="hairline mb-8" />

      <AboutSection />
    </div>
  )
}
