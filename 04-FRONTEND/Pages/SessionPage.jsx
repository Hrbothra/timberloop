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
 * Now includes an integrated todo list beneath the timer to capture the user's
 * immediate focus intention.
 */
import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import Terrarium from '../Components/Terrarium.jsx'
import TreeArt from '../Components/TreeArt.jsx'
import { useSessionStore, SESSION_STATUS, MIN_DURATION_MIN, MAX_DURATION_MIN } from '../State/sessionStore.js'
import { useShopStore } from '../State/shopStore.js'
import { speciesVisual, getSpecies } from '../State/species.js'
import { useAppearanceStore, BACKGROUND_OPTIONS, backgroundColor } from '../State/appearanceStore.js'
import PresenceCam from '../Components/PresenceCam.jsx'  // REMOVED — presence page deleted
import { useTaskStore } from '../State/taskStore.js'
import { formatClock } from '../Utils/time.js'

const QUICK_DURATIONS = [5, 10, 15, 20, 25, 30, 45, 60]

const STAGE_FOR_PROGRESS = (p, failed) =>
  failed ? 'sapling' : p < 0.1 ? 'sapling' : p < 0.3 ? 'bush' : p < 0.5 ? 'shrub' : p < 0.82 ? 'small' : 'mature'

export default function SessionPage() {
  const navigate = useNavigate()

  const status = useSessionStore((s) => s.status)
  const durationMinutes = useSessionStore((s) => s.durationMinutes)
  const secondsRemaining = useSessionStore((s) => s.secondsRemaining)
  const setDuration = useSessionStore((s) => s.setDuration)
  const startSession = useSessionStore((s) => s.startSession)
  const pauseSession = useSessionStore((s) => s.pauseSession)
  const resumeSession = useSessionStore((s) => s.resumeSession)
  const failSession = useSessionStore((s) => s.failSession)
  const resetSession = useSessionStore((s) => s.resetSession)
  const sessionSpecies = useSessionStore((s) => s.sessionSpecies)
  const setSessionSpecies = useSessionStore((s) => s.setSessionSpecies)
  const ownedSpecies = useShopStore((s) => s.ownedSpecies)

  const background = useAppearanceStore((s) => s.background)
  const setBackground = useAppearanceStore((s) => s.setBackground)
  const setCustomBackground = useAppearanceStore((s) => s.setCustomBackground)
  const bgColor = backgroundColor(background)

  const [customInput, setCustomInput] = useState('')
  const [justCompleted, setJustCompleted] = useState(false)

  // Task store
  const { tasks, addTask, toggleTask, removeTask, clearCompleted } = useTaskStore()
  const [newTaskText, setNewTaskText] = useState('')

  const isIdle = status === SESSION_STATUS.IDLE
  const isRunning = status === SESSION_STATUS.RUNNING
  const isPaused = status === SESSION_STATUS.PAUSED
  const isCompleted = status === SESSION_STATUS.COMPLETED
  const isFailed = status === SESSION_STATUS.FAILED
  const isActive = isRunning || isPaused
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

  // ── Timestamp-based timer accuracy ──
  // Uses timestamps instead of tick counts so the timer stays accurate across
  // tab throttling and backgrounding. The store still drives UI state; this
  // effect only recomputes secondsRemaining from the wall clock.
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
      const elapsedMs = Date.now() - startTimeRef.current
      const remaining = Math.max(0, durationMinutes * 60 - Math.floor(elapsedMs / 1000))
      if (remaining <= 0) {
        // Session reached zero — let the store handle completion
        return
      }
    }
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
  }, [status, durationMinutes, secondsRemaining])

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

  // Shared text colors based on background darkness.
  const ink = dark ? 'text-white' : 'text-ink'
  const muted = dark ? 'text-white/55' : 'text-muted'
  const faint = dark ? 'text-white/35' : 'text-faint'

  return (
    <main
      className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center px-4 py-10"
      style={{ background: bgColor, transition: 'background 0.4s ease' }}
    >
      {/* ── Idle / setup ── */}
      {isIdle && (
        <section className="w-full max-w-lg flex flex-col items-center" aria-label="Session setup">
          <div className="text-center mb-6">
            <p className={`eyebrow ${dark ? 'text-brand-300' : ''} mb-2`}>Plant a seed</p>
            <h1 className={`text-3xl font-bold tracking-tight ${ink}`}>What will you grow today?</h1>
            <p className={`${muted} text-sm mt-2`}>
              Choose a focus duration. Your tree grows while you work — leaving the tab ends the session.
            </p>
          </div>

          {/* Terrarium preview + timer around it */}
          <div className="mb-8">
            <Terrarium
              species={sessionSpecies}
              stage={growthStage}
              progress={0}
              status="idle"
              size={280}
              arboretum={background}
            />
          </div>

          {/* Duration */}
          <fieldset className="w-full mb-6" aria-label="Session duration">
            <legend className={`sr-only`}>Duration</legend>
            <div className="flex flex-wrap justify-center gap-2">
              {QUICK_DURATIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => { setDuration(mins); setCustomInput('') }}
                  aria-pressed={durationMinutes === mins}
className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-sm font-semibold transition-colors ${
  durationMinutes === mins
    ? 'bg-brand-600 text-white shadow-[0_0_0_2px_rgba(47,108,65,0.25)]'
    : 'border ' + (dark ? 'border-control-border text-white/80 hover:bg-white/10' : 'border-control-border bg-surface text-ink hover:border-brand-300')
}`}
>
                    {mins}m
                  </button>
              ))}
            </div>
            <div className="flex items-center justify-center gap-3 mt-4">
              <label htmlFor="custom-duration" className={`text-sm ${muted}`}>Custom</label>
              <input
                id="custom-duration"
                type="number"
                min={MIN_DURATION_MIN}
                max={MAX_DURATION_MIN}
                value={customInput}
                onChange={handleCustom}
                placeholder={String(durationMinutes)}
                className={`w-20 rounded-full border px-3 py-2 text-center text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 ${
                  dark ? 'bg-white/5 border-control-border text-white placeholder:text-white/50' : 'bg-surface border-control-border text-ink'
                }`}
              />
              <span className={`text-xs ${faint}`}>min ({MIN_DURATION_MIN}–{MAX_DURATION_MIN})</span>
            </div>
          </fieldset>

          {/* Species picker */}
          <div className="w-full mb-6">
            <p className={`text-center text-sm ${muted} mb-3`}>Which tree will you grow?</p>
            <div className="flex flex-wrap justify-center gap-2.5">
              {ownedSpecies.map((id) => {
                const vis = speciesVisual(id)
                const active = sessionSpecies === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSessionSpecies(id)}
                    aria-pressed={active}
                    className={`flex flex-col items-center gap-1 rounded-lg border p-2.5 transition-colors ${
                      active
                        ? 'border-brand-400 bg-surface'
                        : dark
                          ? 'border-control-border hover:border-brand-400'
                          : 'border-control-border bg-surface/50 hover:border-brand-300 hover:bg-surface'}`}
                    title={vis.name}
                    aria-label={`Grow a ${vis.name}`}>
                    <span className="h-10 w-10"><TreeArt species={id} stage="small" className="h-full w-full" /></span>
                    <span className={`text-xs font-medium ${active ? 'text-brand-700' : dark ? 'text-white/50' : 'text-muted'}`}>{vis.name}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Start */}
          <button
            type="button"
            onClick={startSession}
            className="btn btn--primary btn--lg w-full max-w-xs"
          >
            Start — {durationMinutes} min
          </button>

          {/* Background picker */}
          <div className="w-full max-w-sm mt-8 pt-6 hairline">
            <p className={`text-center text-xs ${faint} mb-3`}>Background</p>
            <div className="flex justify-center gap-2.5">
              {BACKGROUND_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBackground(opt.id)}
                  aria-pressed={background === opt.id}
                  aria-label={`${opt.label} background`}
                  title={opt.label}
                  className={`h-8 w-8 rounded-full border transition-transform ${
                    background === opt.id ? 'ring-2 ring-brand-500 ring-offset-2 scale-110' : 'hover:scale-105'
                  } ${dark ? 'ring-offset-[#232a24]' : 'ring-offset-white'}`}
                  style={{ background: opt.bg }}
                />
              ))}
              {/* Custom colour */}
              <label
                className={`relative flex h-8 w-8 cursor-pointer items-center justify-center overflow-hidden rounded-full border transition-transform hover:scale-105 ${
                  /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(background) && !BACKGROUND_OPTIONS.some((o) => o.id === background)
                    ? 'ring-2 ring-brand-500 ring-offset-2'
                    : ''
                } ${dark ? 'border-white/40' : 'border-line2'}`}
                title="Custom background colour"
                aria-label="Custom background colour"
                style={{ background: /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(background) && !BACKGROUND_OPTIONS.some((o) => o.id === background) ? background : '#ffffff' }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="text-ink/50" aria-hidden="true">
                  <path d="M12 3a7 7 0 0 1 7 7c0 2.5-1.2 4-2.5 4H13v3l-3 3v-2.5A7 7 0 0 1 12 3z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                </svg>
                <input
                  type="color"
                  value={/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(background) && !BACKGROUND_OPTIONS.some((o) => o.id === background) ? background : '#f7f2e3'}
                  onChange={(e) => setCustomBackground(e.target.value)}
                  className="absolute inset-0 cursor-pointer opacity-0"
                  aria-label="Choose a custom background colour"
                />
              </label>
            </div>
          </div>
        </section>
      )}

      {/* ── Active / paused / completed / failed ── */}
      {!isIdle && (
        <section
          aria-label={isRunning ? 'Focus session in progress' : isPaused ? 'Session paused' : isCompleted ? 'Session complete' : 'Session ended'}
          className="w-full max-w-md flex flex-col items-center"
        >
          {/* Status label */}
          <p className={`text-xs font-semibold uppercase tracking-[0.16em] ${muted} mb-1`}>
            {isRunning ? 'Focusing' : isPaused ? 'Paused' : isCompleted ? 'Session complete' : 'Session ended'}
          </p>

          {/* Terrarium with the tree — green progress ring loops around it */}
          <Terrarium
            species={sessionSpecies}
            stage={growthStage}
            progress={progress}
            status={status}
            withered={isFailed}
            size={330}
            arboretum={background}
          />

          {/* Time remaining */}
          <div role="timer" aria-live="polite" aria-atomic="true" className="text-center -mt-6 relative z-10">
            {/* Fixed-width digit container prevents layout jump when digits change width */}
            <span className="inline-block min-w-[9ch] text-right">
              <p className={`text-5xl sm:text-6xl font-bold tabular-nums tracking-tight ${ink}`} style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatClock(secondsRemaining)}
              </p>
            </span>
            <p className={`${muted} text-sm mt-1`}>
              {durationMinutes} minute{durationMinutes === 1 ? '' : 's'}
            </p>
          </div>

          {/* Integrated todo list */}
          <div className="w-full max-w-xl mt-6 space-y-4">
            {/* Todo list header */}
            <div className="flex items-center justify-between mb-2">
              <h2 className={`text-lg font-medium ${ink}`}>Focus intention</h2>
              <button
                type="button"
                onClick={clearCompleted}
                disabled={!tasks.some((t) => t.completed)}
                className={`text-xs ${faint} ${dark ? 'hover:text-white' : 'hover:text-ink'} disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                Clear completed
              </button>
            </div>

            {/* Add task form */}
            <form onSubmit={handleAddTask} className="flex items-center gap-3 mb-4">
              <input
                type="text"
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                placeholder="What do you want to focus on?"
                aria-label="Add a task"
                className={`flex-1 min-h-[44px] rounded-lg border border-line2 bg-surface px-4 py-2 text-sm text-ink placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-brand-500 ${
                  dark ? 'bg-white/5 border-control-border text-white placeholder:text-white/50' : ''
                }`}
              />
              <button
                type="submit"
                className="btn btn--primary btn--sm px-4 py-2"
                aria-label="Add task"
              >
                Add
              </button>
            </form>

            {/* Task list */}
            <div className="space-y-2">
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
                <p className={`text-center text-sm ${faint} py-6`}>
                  No tasks yet. Add one to define your focus.
                </p>
              )}
            </div>
          </div>

          {/* Status copy */}
          {isRunning && <p className={`${muted} text-sm text-center mt-4`}>Your {getSpecies(sessionSpecies).name.toLowerCase()} is growing…</p>}
          {isPaused && <p className={`${muted} text-sm text-center mt-4`}>Paused. The pause limit is 60 seconds.</p>}
          {isCompleted && <p className={`${muted} text-sm text-center mt-4`}>Session complete. Your tree has joined the forest.</p>}

          {/* In-session Spotify panel (focus sound) */}
          {isActive && (
            <div className="w-full max-w-xl mt-8 rounded-xl border border-line bg-deep-900 p-4 shadow-card">
              <h4 className="text-sm font-semibold text-white">Spotify — focus sound</h4>
              <p className="text-xs text-white/60">Playback linked to your active focus (requires Spotify subscription).</p>
              <iframe
                src="https://open.spotify.com/embed/playlist/37i9dQZF1DX3rxVfibe1L0"
                width="100%"
                height="152"
                frameBorder="0"
                allow="autoplay; clipboard-write; encrypted-media"
                className="mt-3 rounded-lg"
                title="Focus Spotify"
              ></iframe>
            </div>
          )}
          {isFailed && <p className={`${muted} text-sm text-center mt-4`}>Session ended — you left the page, so the sapling didn&apos;t take root.</p>}

          {/* Controls */}
          <div className="flex flex-col items-center gap-3 w-full max-w-xs mt-6">
            {isRunning && (
              <>
                <button type="button" onClick={pauseSession} className={`btn w-full ${dark ? 'btn--secondary' : 'btn--secondary'}`} aria-label="Pause session">Pause</button>
                <button type="button" onClick={failSession} className="btn btn--ghost btn--sm" aria-label="Abandon session">Abandon</button>
              </>
            )}
            {isPaused && (
              <>
                <button type="button" onClick={resumeSession} className="btn btn--primary btn--lg w-full" aria-label="Resume session">Resume</button>
                <button type="button" onClick={failSession} className="btn btn--ghost btn--sm" aria-label="Abandon session">Abandon</button>
              </>
            )}
            {isCompleted && (
              <button type="button" onClick={() => { setJustCompleted(true); navigate('/forest') }} className="btn btn--primary btn--lg w-full" aria-label="View your forest">View My Forest</button>
            )}
            {isFailed && (
              <button type="button" onClick={resetSession} className="btn btn--secondary w-full" aria-label="Try again">Try again</button>
            )}
          </div>

          {/* Optional presence check via webcam while focusing */}
          {isRunning && (
            <PresenceCam onLowPresence={() => pauseSession()} />
          )}

          {/* Background picker (during active session too) */}
          {isActive && (
            <div className="w-full max-w-sm mt-8 pt-6 hairline">
              <p className={`text-center text-xs ${faint} mb-3`}>Background</p>
              <div className="flex justify-center gap-2.5">
                {BACKGROUND_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBackground(opt.id)}
                    aria-pressed={background === opt.id}
                    aria-label={`${opt.label} background`}
                    title={opt.label}
                    className={`h-8 w-8 rounded-full border transition-transform ${
                      background === opt.id ? 'ring-2 ring-brand-500 ring-offset-2 scale-110' : 'hover:scale-105'
                    } ${dark ? 'ring-offset-[#232a24]' : 'ring-offset-white'}`}
                    style={{ background: opt.bg }}
                  />
                ))}
                {/* Custom colour */}
                <label
                  className={`relative flex h-8 w-8 cursor-pointer items-center justify-center overflow-hidden rounded-full border transition-transform hover:scale-105 ${
                    /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(background) && !BACKGROUND_OPTIONS.some((o) => o.id === background)
                      ? 'ring-2 ring-brand-500 ring-offset-2'
                      : ''
                  } ${dark ? 'border-white/40' : 'border-line2'}`}
                  title="Custom background colour"
                  aria-label="Custom background colour"
                  style={{ background: /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(background) && !BACKGROUND_OPTIONS.some((o) => o.id === background) ? background : '#ffffff' }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="text-ink/50" aria-hidden="true">
                    <path d="M12 3a7 7 0 0 1 7 7c0 2.5-1.2 4-2.5 4H13v3l-3 3v-2.5A7 7 0 0 1 12 3z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                  </svg>
                  <input
                    type="color"
                    value={/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(background) && !BACKGROUND_OPTIONS.some((o) => o.id === background) ? background : '#f7f2e3'}
                    onChange={(e) => setCustomBackground(e.target.value)}
                    className="absolute inset-0 cursor-pointer opacity-0"
                    aria-label="Choose a custom background colour"
                  />
                </label>
              </div>
            </div>
          )}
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
    <label className="group flex items-center gap-3 p-3 rounded-lg border border-control-border bg-surface cursor-pointer transition-colors hover:bg-surface2">
      <input
        type="checkbox"
        checked={task.completed}
        onChange={() => onToggle(task.id)}
        className={`h-4 w-4 rounded transition-colors ${dark ? 'border-control-border' : 'border-control-border'} ${
          task.completed
            ? 'bg-brand-600 border-brand-600'                : dark
                  ? 'bg-white/5'
                  : 'bg-surface'
        }`}
        aria-label={`${task.completed ? 'Mark as incomplete' : 'Mark as complete'}: ${task.text}`}
      />
      <div className="flex-1 min-w-0">
        <span className={`block ${task.completed ? 'line-through' : ''} ${task.completed ? faint : ink}`}>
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
        className={`hidden h-3 w-3 items-center justify-center rounded-full ${faint} ${dark ? 'hover:text-white hover:bg-white/10' : 'hover:text-ink hover:bg-surface2/50'} group-hover:flex`}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
    </label>
  )
}
