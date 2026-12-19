/**
 * SettingsPage.jsx — Application preferences.
 *
 * Comprehensive settings with real store backing. Every toggle and picker
 * does something. Sections: focus, appearance, timer background, data, about.
 *
 * // ui-ux-pro-max skill: settings layout §Layout
 */
import React, { useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useSessionStore } from '../State/sessionStore.js'
import { useThemeStore, ACCENT_COLORS } from '../State/themeStore.js'
import { useAppearanceStore, BACKGROUND_OPTIONS } from '../State/appearanceStore.js'
import { useExportStore } from '../State/exportStore.js'
import ConfirmDialog from '../Components/ui/ConfirmDialog.jsx'
import { useToast } from '../Components/ui/Toast.jsx'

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
  const setDuration = useSessionStore((s) => s.setDuration)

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

/* ── About ────────────────────────────────────────────────────────────────── */
function AboutSection() {
  return (
    <SettingSection title="About the app">
      <div className="panel panel--padded">
        <p className="text-sm text-muted">Timberloop 0.1 — design preview</p>
        <div className="mt-3 flex flex-wrap gap-4 text-sm">
          <Link to="/about" className="text-brand-600 font-semibold hover:underline">About</Link>
          <Link to="/privacy" className="text-brand-600 font-semibold hover:underline">Privacy</Link>
          <Link to="/faqs" className="text-brand-600 font-semibold hover:underline">FAQs</Link>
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
