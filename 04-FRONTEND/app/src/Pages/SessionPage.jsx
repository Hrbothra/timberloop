/**
 * SessionPage — the core focus experience.
 *
 * A light, warm-yellow "plant bubble" terrarium holds the growing tree, and a
 * green progress ring loops around its rim showing time left. The page shares
 * the app's light visual language (no jarring dark screen), and lets the user
 * pick a background via the appearance store.
 *
 * The session follows the domain lifecycle (idle -> running -> paused/resume ->
 * completed/failed) and the reward/consequence model (rewards.js). The Navbar
 * is shown on this page (per product direction).
 *
 * Layout: the whole page is locked to the viewport height below the Navbar.
 * Desktop shows two columns (tree + timer on the left, tools on the right) so
 * nothing needs page scrolling; narrow screens scroll inside the page area.
 */
import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import Terrarium from '../Components/Terrarium.jsx'
import TreeArt from '../Components/TreeArt.jsx'
import { useSessionStore, SESSION_STATUS, MIN_DURATION_MIN, MAX_DURATION_MIN, JOURNEY_MILESTONES } from '../State/sessionStore.js'
import { useShopStore } from '../State/shopStore.js'
import { useStatsStore } from '../State/statsStore.js'
import { speciesVisual, getSpecies } from '../State/species.js'
import { useAppearanceStore, BACKGROUND_OPTIONS, backgroundColor } from '../State/appearanceStore.js'
import PresenceCam from '../Components/PresenceCam.jsx'
import useFocusIntegrity from '../Hooks/useFocusIntegrity.js'
import { useTaskStore } from '../State/taskStore.js'
import { formatClock } from '../Utils/time.js'

const QUICK_DURATIONS = [5, 10, 15, 20, 25, 30, 45, 60]

const INTENT_OPTIONS = ['Study', 'Deep work', 'Coding', 'Reading', 'Writing', 'Planning']
const INTENT_TIPS = {
  Study: 'Recall beats re-reading: close the book and write what you remember.',
  'Deep work': 'Put the phone in another room and close every extra tab.',
  Coding: 'Write the next test or the smallest failing step before you start.',
  Reading: 'Keep a pen nearby and mark one idea to explain later.',
  Writing: 'Start mid-sentence if the blank page is hard — momentum first.',
  Planning: 'End this session with one concrete next action.',
}

const STAGE_FOR_PROGRESS = (p, failed) =>
  failed ? 'sapling' : p < 0.1 ? 'sapling' : p < 0.3 ? 'bush' : p < 0.5 ? 'shrub' : p < 0.82 ? 'small' : 'mature'

const PANEL = 'rounded-xl border border-line bg-surface/85 text-left shadow-sm'

export default function SessionPage() {
  const navigate = useNavigate()

  const status = useSessionStore((s) => s.status)
  const durationMinutes = useSessionStore((s) => s.durationMinutes)
  const shortBreakMinutes = useSessionStore((s) => s.shortBreakMinutes)
  const longBreakMinutes = useSessionStore((s) => s.longBreakMinutes)
  const secondsRemaining = useSessionStore((s) => s.secondsRemaining)
  const setSecondsRemaining = useSessionStore((s) => s.setSecondsRemaining)
  const setDuration = useSessionStore((s) => s.setDuration)
  const startSession = useSessionStore((s) => s.startSession)
  const pauseSession = useSessionStore((s) => s.pauseSession)
  const resumeSession = useSessionStore((s) => s.resumeSession)
  const failSession = useSessionStore((s) => s.failSession)
  const resetSession = useSessionStore((s) => s.resetSession)
  const startBreak = useSessionStore((s) => s.startBreak)
  const skipBreak = useSessionStore((s) => s.skipBreak)
  const sessionSpecies = useSessionStore((s) => s.sessionSpecies)
  const setSessionSpecies = useSessionStore((s) => s.setSessionSpecies)
  const intent = useSessionStore((s) => s.intent)
  const setIntent = useSessionStore((s) => s.setIntent)
  const lastReward = useSessionStore((s) => s._lastReward)
  const completedCount = useStatsStore((s) => s.sessions.length)
  const ownedSpecies = useShopStore((s) => s.ownedSpecies)

  const background = useAppearanceStore((s) => s.background)
  const setBackground = useAppearanceStore((s) => s.setBackground)
  const setCustomBackground = useAppearanceStore((s) => s.setCustomBackground)
  const bgColor = backgroundColor(background)

  const [customInput, setCustomInput] = useState('')
  const [justCompleted, setJustCompleted] = useState(false)
  const [zenMode, setZenMode] = useState(false)
  const [presenceWarning, setPresenceWarning] = useState('')

  // Task store
  const { tasks, addTask, toggleTask, removeTask, clearCompleted } = useTaskStore()
  const [newTaskText, setNewTaskText] = useState('')

  const isIdle = status === SESSION_STATUS.IDLE
  const isRunning = status === SESSION_STATUS.RUNNING
  const isPaused = status === SESSION_STATUS.PAUSED
  const isBreak = status === SESSION_STATUS.BREAK_SHORT || status === SESSION_STATUS.BREAK_LONG
  const isCompleted = status === SESSION_STATUS.COMPLETED
  const isFailed = status === SESSION_STATUS.FAILED
  const isActive = isRunning || isPaused || isBreak
  const { snapshot: integrity, events: integrityEvents } = useFocusIntegrity(isActive)
  // Dark text vs light text: derive from the actual background luminance so a
  // custom dark colour stays readable (charcoal preset + any dark custom hex).
  const dark = (() => {
    const hex = bgColor.replace('#', '')
    const n = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex
    const rgb = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16))
    const lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
    return lum < 140
  })()

  const startTimeRef = useRef(null)
  const pausedAtRef = useRef(null)

  useEffect(() => {
    if (status === SESSION_STATUS.IDLE && justCompleted) setJustCompleted(false)
  }, [status, justCompleted])

  // Clear a stale webcam notice when a new focus session starts or resets.
  useEffect(() => {
    if (status === SESSION_STATUS.IDLE || status === SESSION_STATUS.RUNNING) setPresenceWarning('')
  }, [status])

  const handlePresenceWarning = (reason) => {
    setPresenceWarning(reason === 'multiple'
      ? 'Another face is visible. Please make sure you are focusing alone.'
      : reason === 'noface'
        ? 'We can’t see your face right now. Return when you’re ready.'
        : 'Quick reminder: bring your attention back when you’re ready.')
  }

  // ── Timestamp-based timer accuracy ──
  // The store's own setInterval runs at 1s and drifts once the tab is
  // throttled or backgrounded (browsers slow background timers to 1s or
  // less). This effect anchors to the wall clock and rewrites the store's
  // secondsRemaining, so the displayed countdown stays accurate and the
  // store's own tick still settles the session when it hits zero.
  useEffect(() => {
    if (status !== SESSION_STATUS.RUNNING) {
      startTimeRef.current = null
      pausedAtRef.current = null
      return
    }
    if (!startTimeRef.current) {
      startTimeRef.current = Date.now() - (durationMinutes * 60 - secondsRemaining) * 1000
    }
    const tick = () => {
      const remaining = Math.max(0, durationMinutes * 60 - Math.floor((Date.now() - startTimeRef.current) / 1000))
      setSecondsRemaining(remaining)
      if (remaining <= 0) {
        // Session reached zero — let the store handle completion.
        return
      }
    }
    tick()
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
  }, [status, durationMinutes, secondsRemaining, setSecondsRemaining])

  // ── Accidental-exit confirmation ──
  useEffect(() => {
    const handler = (e) => {
      if (isActive) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    if (isActive) {
      window.addEventListener('beforeunload', handler)
    }
    return () => window.removeEventListener('beforeunload', handler)
  }, [isActive])

  // ── Tab-hide pause ──
  // Switching away from the tab should not silently consume focus time. The
  // session pauses on hide and resumes on refocus (subject to the pause
  // policy in the store); the integrity panel records both events.
  useEffect(() => {
    if (!isActive) return
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (status === SESSION_STATUS.RUNNING) pauseSession()
      } else if (document.visibilityState === 'visible') {
        if (status === SESSION_STATUS.PAUSED) resumeSession()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [isActive, status, pauseSession, resumeSession])

  const handleCustom = (e) => {
    const val = e.target.value
    setCustomInput(val)
    const n = parseInt(val, 10)
    if (!isNaN(n)) setDuration(n)
  }

  const handleAddTask = (e) => {
    e.preventDefault()
    if (!newTaskText.trim()) return
    addTask(newTaskText)
    setNewTaskText('')
  }

  const progress = Math.max(0, Math.min(1, 1 - secondsRemaining / Math.max(1, durationMinutes * 60)))
  const growthStage = STAGE_FOR_PROGRESS(progress, isFailed)

  // The session page follows the chosen background colour, not the app theme.
  // Override the surface/text tokens for this subtree so contrast stays correct
  // even when the charcoal background is used in light theme (or cream in dark).
  const sessionTokens = dark
    ? {
        '--c-ink-rgb': '232 239 232',
        '--c-muted-rgb': '180 199 182',
        '--c-faint-rgb': '160 182 163',
        '--c-eyebrow-rgb': '147 198 139',
        '--c-surface-rgb': '24 36 25',
        '--c-surface2-rgb': '28 44 30',
        '--c-line-rgb': '42 61 44',
        '--c-line2-rgb': '52 70 54',
        '--c-control-border-rgb': '120 145 124',
        '--c-success-rgb': '127 200 145',
        '--c-danger-rgb': '255 115 115',
      }
    : {
        '--c-ink-rgb': '28 43 34',
        '--c-muted-rgb': '55 74 62',
        '--c-faint-rgb': '63 83 70',
        '--c-eyebrow-rgb': '47 108 65',
        '--c-surface-rgb': '255 255 255',
        '--c-surface2-rgb': '246 249 242',
        '--c-line-rgb': '221 230 218',
        '--c-line2-rgb': '231 238 227',
        '--c-control-border-rgb': '120 138 119',
        '--c-success-rgb': '33 110 55',
        '--c-danger-rgb': '198 40 40',
      }
  const ink = 'text-ink'
  const muted = 'text-muted'
  const faint = 'text-faint'

  const isCustomBackground =
    /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(background) &&
    !BACKGROUND_OPTIONS.some((o) => o.id === background)

  const backgroundSwatches = (small = false) => (
    <div className="flex flex-wrap items-center gap-2">
      {BACKGROUND_OPTIONS.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => setBackground(opt.id)}
          aria-pressed={background === opt.id}
          aria-label={`${opt.label} background`}
          title={opt.label}
          className={`${small ? 'h-8 w-8' : 'h-9 w-9'} shrink-0 rounded-full border transition-transform ${
            background === opt.id ? 'ring-2 ring-brand-500 ring-offset-2 scale-110' : 'hover:scale-105'
          } ${dark ? 'ring-offset-[#232a24]' : 'ring-offset-white'}`}
          style={{ background: opt.bg }}
        />
      ))}
      {/* Custom colour */}
      <label
        className={`relative flex ${small ? 'h-8 w-8' : 'h-9 w-9'} shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border transition-transform hover:scale-105 ${
          isCustomBackground ? 'ring-2 ring-brand-500 ring-offset-2' : ''
        } border-control-border`}
        title="Custom background colour"
        aria-label="Custom background colour"
        style={{ background: isCustomBackground ? background : '#ffffff' }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="text-[#5f7264]" aria-hidden="true">
          <path d="M12 3a7 7 0 0 1 7 7c0 2.5-1.2 4-2.5 4H13v3l-3 3v-2.5A7 7 0 0 1 12 3z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
        <input
          type="color"
          value={isCustomBackground ? background : '#f7f2e3'}
          onChange={(e) => setCustomBackground(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
          aria-label="Choose a custom background colour"
        />
      </label>
    </div>
  )

  return (
    <main
      className={`session-surface min-h-[calc(100dvh-4rem)] px-3 py-3 sm:h-[calc(100dvh-4rem)] sm:overflow-hidden sm:px-4${dark ? ' session-surface--dark' : ''}`}
      style={{ background: bgColor, transition: 'background 0.4s ease', ...sessionTokens }}
    >
      {/* ── Idle / setup ── */}
      {isIdle && (
        <section
          className="mx-auto grid min-h-full w-full max-w-7xl grid-cols-1 gap-5 overflow-y-auto sm:h-full lg:grid-cols-[minmax(0,0.9fr)_minmax(22rem,1.1fr)] lg:overflow-hidden"
          aria-label="Session setup"
        >
          {/* Left: tree preview + start */}
          <div className="flex min-h-0 flex-col items-center justify-center gap-2 text-center">
            <p className={`eyebrow ${dark ? 'text-brand-300' : ''} mb-0.5`}>Plant a seed</p>
            <h1 className={`font-display text-2xl font-semibold tracking-[-0.02em] sm:text-3xl ${ink}`}>
              What will you grow today?
            </h1>
            <p className={`${muted} hidden max-w-md text-xs sm:block`}>
              Choose a focus duration. Your tree grows while you work.
            </p>

            <div className="flex h-[min(42vh,320px)] w-[min(42vh,320px)] max-w-full shrink-0 items-center justify-center">
              <Terrarium
                species={sessionSpecies}
                stage={growthStage}
                progress={0}
                status="idle"
                size={320}
                arboretum={background}
                className="terrarium-fill"
              />
            </div>

            <button
              type="button"
              onClick={() => { startSession(); window.scrollTo({ top: 0, left: 0 }) }}
              className="btn btn--primary btn--lg w-full max-w-xs"
            >
              Start — {durationMinutes} min
            </button>
            <p className={`text-xs ${faint}`}>
              {(() => {
                const next = JOURNEY_MILESTONES.find((m) => m.at > completedCount) || null
                return next
                  ? `Journey: ${completedCount} session${completedCount === 1 ? '' : 's'} · ${next.at - completedCount} more to ${next.name} (${next.reward})`
                  : `Journey: ${completedCount} sessions · all milestones reached`
              })()}
            </p>
          </div>

          {/* Right: compact setup card */}
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto lg:pr-1">
            <div className={`${PANEL} space-y-5 p-5 sm:p-6`}>
              {/* Focus intent */}
              <fieldset aria-label="Focus intent">
                <legend className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">Focus intent</legend>
                <div className="flex flex-wrap gap-2">
                  {INTENT_OPTIONS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setIntent(item)}
                      aria-pressed={intent === item}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        intent === item
                          ? 'bg-brand-600 text-white shadow-sm'
                          : 'bg-surface2/70 text-muted hover:bg-surface2 hover:text-ink'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                <p className={`mt-2.5 text-xs ${muted}`}>{INTENT_TIPS[intent] || INTENT_TIPS['Deep work']}</p>
              </fieldset>

              {/* Duration */}
              <div role="group" className="border-t border-line/70 pt-5" aria-label="Session duration">
                <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">Duration</p>
                <div className="grid grid-cols-4 gap-2">
                  {QUICK_DURATIONS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => { setDuration(mins); setCustomInput('') }}
                      aria-pressed={durationMinutes === mins}
                      className={`rounded-lg px-2 py-2 text-xs font-semibold transition-colors ${
                        durationMinutes === mins
                          ? 'bg-brand-600 text-white shadow-sm'
                          : 'bg-surface2/70 text-muted hover:bg-surface2 hover:text-ink'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-2.5">
                  <label htmlFor="custom-duration" className={`text-xs ${muted}`}>Custom</label>
                  <input
                    id="custom-duration"
                    type="number"
                    min={MIN_DURATION_MIN}
                    max={MAX_DURATION_MIN}
                    value={customInput}
                    onChange={handleCustom}
                    placeholder={String(durationMinutes)}
                    className={`w-16 rounded-lg border border-line bg-surface2/60 px-2 py-1.5 text-center text-xs ${ink} placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-brand-500`}
                  />
                  <span className={`text-xs ${faint}`}>min · {MIN_DURATION_MIN}–{MAX_DURATION_MIN}</span>
                </div>
              </div>

              {/* Species selector */}
              <div className="border-t border-line/70 pt-5">
                <label htmlFor="session-species" className="mb-2.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">
                  Tree to grow
                </label>
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface2/70 p-1.5">
                    <TreeArt species={sessionSpecies} stage="mature" className="h-full w-full" />
                  </span>
                  <div className="relative min-w-0 flex-1">
                    <select
                      id="session-species"
                      value={sessionSpecies}
                      onChange={(e) => setSessionSpecies(e.target.value)}
                      className={`w-full appearance-none rounded-lg border border-line bg-surface2/60 py-2 pl-3 pr-9 text-sm font-medium ${ink} focus:outline-none focus:ring-2 focus:ring-brand-500`}
                    >
                      {ownedSpecies.map((id) => {
                        const vis = speciesVisual(id)
                        return <option key={id} value={id}>{vis.name}</option>
                      })}
                    </select>
                    <svg
                      width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"
                      className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 ${muted}`}
                    >
                      <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Background */}
              <div className="flex items-center justify-between gap-4 border-t border-line/70 pt-5">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">Background</span>
                {backgroundSwatches(true)}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── Active / paused / completed / failed ── */}
      {!isIdle && (
        <section
          aria-label={isRunning ? 'Focus session in progress' : isPaused ? 'Session paused' : isBreak ? 'Focus break in progress' : isCompleted ? 'Session complete' : 'Session ended'}
          className="mx-auto grid min-h-full w-full max-w-7xl grid-cols-1 gap-5 overflow-y-auto sm:h-full lg:grid-cols-[minmax(0,0.9fr)_minmax(22rem,1.1fr)] lg:overflow-hidden"
        >
          {/* Left: tree + timer + controls */}
          <div className="my-auto flex max-h-full min-h-0 flex-col items-center justify-start gap-2 overflow-y-auto py-3 text-center">
            {isActive && (
              <div className="flex w-full shrink-0 justify-end gap-2">
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  aria-label={zenMode ? 'Studio view' : 'Zen view'}
                  aria-pressed={zenMode}
                  onClick={() => setZenMode((enabled) => !enabled)}
                >
                  {zenMode ? 'Studio view' : 'Zen view'}
                </button>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  aria-label="Pop-out mini window"
                  onClick={() => window.open('/session/mini', 'timberloop-mini-session', 'popup,width=420,height=320')}
                >
                  Pop-out mini window
                </button>
              </div>
            )}

            {/* Status label */}
            <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${muted}`}>
              {isRunning ? 'Focusing' : isPaused ? 'Paused' : isBreak ? (status === SESSION_STATUS.BREAK_LONG ? 'Long break' : 'Short break') : isCompleted ? 'Session complete' : 'Session ended'}
            </p>
            {!isFailed && (
              <h2 className={`font-display text-xl font-semibold tracking-[-0.01em] ${ink} sm:text-2xl`}>
                {isBreak ? 'Take a moment to reset.' : isActive ? (isPaused ? 'Paused — come back and finish' : 'Stay focused!') : 'Beautiful work.'}
              </h2>
            )}
            {!isFailed && (
              <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-control-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink">
                <span className="h-1.5 w-1.5 rounded-full bg-accent-500" aria-hidden="true" />
                {isBreak ? 'Rest and recharge' : isCompleted ? (lastReward?.intent || intent) : intent}
              </span>
            )}

            {/* Terrarium with the tree — green progress ring loops around it */}
            <div className="flex h-[min(36vh,300px)] w-[min(36vh,300px)] max-w-full shrink-0 items-center justify-center">
              <Terrarium
                species={sessionSpecies}
                stage={growthStage}
                progress={progress}
                status={status}
                withered={isFailed}
                size={320}
                arboretum={background}
                className="terrarium-fill"
              />
            </div>

            {/* Time remaining */}
            <div role="timer" aria-live="polite" aria-atomic="true" className="relative z-10 -mt-4 text-center">
              {/* Fixed-width digit container prevents layout jump when digits change width */}
              <span className="inline-block min-w-[9ch] text-right">
                <p className={`text-4xl font-bold tabular-nums tracking-tight sm:text-5xl ${ink}`} style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatClock(secondsRemaining)}
                </p>
              </span>
              <p className={`${muted} text-xs`}>
                {isBreak
                  ? `${status === SESSION_STATUS.BREAK_LONG ? longBreakMinutes : shortBreakMinutes} minute break`
                  : `${durationMinutes} minute${durationMinutes === 1 ? '' : 's'}`}
              </p>
            </div>

            {/* Status copy */}
            {isRunning && <p className={`${muted} text-xs`}>Your {getSpecies(sessionSpecies).name.toLowerCase()} is growing…</p>}
            {isBreak && <p className={`${muted} text-xs`}>Step away from the screen, stretch, and come back refreshed.</p>}
            {isRunning && presenceWarning && (
              <p role="status" className="max-w-sm rounded-lg border border-warning/25 bg-warning/10 px-3 py-2 text-xs text-ink">
                {presenceWarning}
              </p>
            )}
            {isPaused && <p className={`${muted} text-xs`}>Paused. The pause limit is 60 seconds.</p>}
            {isCompleted && <p className={`${muted} text-xs`}>Session complete. Your tree has joined the forest.</p>}
            {isFailed && (
              <p className={`${muted} text-xs`}>
                Session ended before completion, so the sapling didn&apos;t take root.
              </p>
            )}

            {/* Controls */}
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
              {isRunning && (
                <>
                  <button type="button" onClick={pauseSession} className="btn btn--secondary min-w-[9rem]" aria-label="Pause session">Pause</button>
                  <button type="button" onClick={failSession} className="btn btn--ghost btn--sm" aria-label="Abandon session">Abandon</button>
                </>
              )}
              {isPaused && (
                <>
                  <button type="button" onClick={resumeSession} className="btn btn--primary min-w-[9rem]" aria-label="Resume session">Resume</button>
                  <button type="button" onClick={failSession} className="btn btn--ghost btn--sm" aria-label="Abandon session">Abandon</button>
                </>
              )}
              {isBreak && <button type="button" onClick={skipBreak} className="btn btn--primary min-w-[9rem]">Finish break</button>}
              {isCompleted && (
                <>
                  <button type="button" onClick={() => startBreak('short')} className="btn btn--secondary" aria-label={`Start short break, ${shortBreakMinutes} minutes`}>Short break · {shortBreakMinutes}m</button>
                  <button type="button" onClick={() => startBreak('long')} className="btn btn--secondary" aria-label={`Start long break, ${longBreakMinutes} minutes`}>Long break · {longBreakMinutes}m</button>
                  <button type="button" onClick={() => { setJustCompleted(true); navigate('/forest') }} className="btn btn--primary btn--lg" aria-label="View your forest">View My Forest</button>
                </>
              )}
              {isFailed && (
                <button type="button" onClick={resetSession} className="btn btn--secondary min-w-[9rem]" aria-label="Try again">Try again</button>
              )}
            </div>
          </div>

          {/* Right: tools (scrolls on its own if content is long) */}
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto lg:pr-1">
            {isCompleted && lastReward && (
              <div className={`${PANEL} p-3`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-ink">Journey reward</h3>
                  <span className="chip chip--success">+{lastReward.xp} XP · +{lastReward.cosmetics} seeds</span>
                </div>
                <p className="mt-1.5 text-xs text-muted">
                  Focus: <span className="font-medium text-ink">{lastReward.intent || intent}</span> · {lastReward.minutes} min ·{' '}
                  {lastReward.treePlanted ? `${getSpecies(lastReward.species).name} planted` : 'no tree this time'}
                </p>
                {lastReward.journey && (
                  <div className="mt-2 border-t border-line pt-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
                      <span>{lastReward.journey.count} session{lastReward.journey.count === 1 ? '' : 's'} completed</span>
                      <span>
                        {lastReward.journey.next
                          ? `${lastReward.journey.next.at - lastReward.journey.count} to ${lastReward.journey.next.name}`
                          : 'All journey tiers reached'}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-line2">
                      <div
                        className="h-full rounded-full bg-brand-600 transition-all"
                        style={{
                          width: `${Math.min(100, lastReward.journey.next ? Math.round((lastReward.journey.count / lastReward.journey.next.at) * 100) : 100)}%`,
                        }}
                      />
                    </div>
                    {lastReward.journey.milestone && (
                      <p className={`mt-1.5 text-xs font-semibold ${dark ? 'text-brand-300' : 'text-brand-700'}`}>
                        Milestone unlocked: {lastReward.journey.milestone.name} — {lastReward.journey.milestone.reward}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Focus intention / todo list */}
            <div className={`${PANEL} p-3`}>
              <div className="mb-1.5 flex items-center justify-between">
                <h2 className={`text-sm font-semibold ${ink}`}>Focus intention</h2>
                <button
                  type="button"
                  onClick={clearCompleted}
                  disabled={!tasks.some((t) => t.completed)}
                  className={`text-[11px] ${faint} hover:text-ink disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  Clear completed
                </button>
              </div>

              <form onSubmit={handleAddTask} className="mb-2 flex items-center gap-2">
                <input
                  type="text"
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  placeholder="What do you want to focus on?"
                  aria-label="Add a task"
                  className="min-h-[38px] flex-1 rounded-lg border border-control-border bg-surface px-3 py-1.5 text-sm text-ink placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                <button
                  type="submit"
                  className="btn btn--primary btn--sm shrink-0"
                  aria-label="Add task"
                >
                  Add
                </button>
              </form>

              <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                {tasks.map((task) => (
                  <TodoItem
                    key={task.id}
                    task={task}
                    onToggle={toggleTask}
                    onRemove={removeTask}
                    ink={ink}
                    faint={faint}
                    dark={dark}
                  />
                ))}
                {tasks.length === 0 && (
                  <p className={`py-3 text-center text-xs ${faint}`}>
                    No tasks yet. Add one to define your focus.
                  </p>
                )}
              </div>
            </div>

            {isActive && (
              <section aria-label="Focus integrity" className={`${PANEL} p-3`}>
                <h2 className={`text-sm font-semibold ${ink}`}>Browser focus signals</h2>
                <p className={`mt-0.5 text-[11px] ${muted}`}>
                  These browser signals can indicate an interruption, but cannot determine what you are doing.
                </p>
                <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                  <div><dt className={faint}>Tab</dt><dd className={ink}>{integrity.visibility}</dd></div>
                  <div><dt className={faint}>Window</dt><dd className={ink}>{integrity.windowFocus}</dd></div>
                  <div><dt className={faint}>Fullscreen</dt><dd className={ink}>{integrity.fullscreen}</dd></div>
                </dl>
                {integrityEvents.length > 0 && (
                  <ul aria-live="polite" className={`mt-2 max-h-20 space-y-1 overflow-y-auto border-t border-line pt-2 text-[11px] ${muted}`}>
                    {integrityEvents.map((event) => (
                      <li key={event.id}>
                        {event.type.replaceAll('_', ' ').toLowerCase()} · {new Date(event.timestamp).toLocaleTimeString()}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {isActive && (
              <>
                <PresenceCam enabled={isRunning} onWarning={handlePresenceWarning} />
                <div className="min-w-0 rounded-xl border border-line bg-deep-900 p-3 shadow-card">
                  <h4 className="text-sm font-semibold text-white">Spotify — focus sound</h4>
                  <p className="text-[11px] text-white/60">Playback linked to your active focus (requires Spotify subscription).</p>
                  <iframe
                    src="https://open.spotify.com/embed/playlist/37i9dQZF1DX3rxVfibe1L0"
                    width="100%"
                    height="96"
                    frameBorder="0"
                    allow="autoplay; clipboard-write; encrypted-media"
                    className="mt-2 rounded-lg"
                    title="Focus Spotify"
                  ></iframe>
                </div>
              </>
            )}

            {isActive && (
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-xs ${faint}`}>Background</span>
                {backgroundSwatches(true)}
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  )
}

/**
 * TodoItem component
 */
function TodoItem({ task, onToggle, onRemove, ink, faint, dark }) {
  return (
    <label className="group flex cursor-pointer items-center gap-2.5 rounded-lg border border-control-border bg-surface p-2 transition-colors hover:bg-surface2">
      <input
        type="checkbox"
        checked={task.completed}
        onChange={() => onToggle(task.id)}
        className={`h-4 w-4 rounded border-control-border transition-colors ${
          task.completed
            ? 'border-brand-600 bg-brand-600'
            : dark
              ? 'bg-white/5'
              : 'bg-surface'
        }`}
        aria-label={`${task.completed ? 'Mark as incomplete' : 'Mark as complete'}: ${task.text}`}
      />
      <div className="min-w-0 flex-1">
        <span className={`block text-sm ${task.completed ? 'line-through' : ''} ${task.completed ? faint : ink}`}>
          {task.text}
        </span>
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onRemove(task.id)
        }}
        aria-label="Remove task"
        className={`hidden h-3 w-3 items-center justify-center rounded-full ${faint} hover:bg-surface2/50 hover:text-ink group-hover:flex`}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
    </label>
  )
}
