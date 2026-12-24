/**
 * MeditationPage — guided breathing, sacred/solfeggio frequency library,
 * and Brain Portal self-reflection check-in.
 *
 * Spotify is intentionally excluded here (kept only inside Focus Session).
 * All Solfeggio and Om Shanti frequencies synthesize locally via Web Audio API.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Activity, Brain, HeartPulse, Music2, Pause, Play, RotateCcw, Sparkles, Square, Wind } from 'lucide-react'
import MusicPlayer from '../Components/MusicPlayer.jsx'
import { BlurText, ClickSpark, MagneticButton, SpotlightCard } from '../Components/reactbits/index.js'
import { playCompletionChime } from '../Utils/chime.js'

const STORAGE_KEY = 'ff-meditation-v1'
const CHECKIN_KEY = 'ff-brain-portal-v1'

export const BREATH_PATTERNS = [
  {
    id: 'box',
    name: 'Box Breathing',
    summary: 'Steady 4-4-4-4 rhythm to reset before deep work.',
    phases: [
      { label: 'Inhale', seconds: 4, scale: 1.28 },
      { label: 'Hold', seconds: 4, scale: 1.28 },
      { label: 'Exhale', seconds: 4, scale: 0.86 },
      { label: 'Hold', seconds: 4, scale: 0.86 },
    ],
  },
  {
    id: '478',
    name: '4-7-8 Relax',
    summary: 'Slow down heart rate and quiet study anxiety.',
    phases: [
      { label: 'Inhale', seconds: 4, scale: 1.3 },
      { label: 'Hold', seconds: 7, scale: 1.3 },
      { label: 'Exhale', seconds: 8, scale: 0.84 },
    ],
  },
  {
    id: 'coherent',
    name: 'Coherent Calm',
    summary: 'Balanced 5-5 inhale and exhale for flow state.',
    phases: [
      { label: 'Inhale', seconds: 5, scale: 1.26 },
      { label: 'Exhale', seconds: 5, scale: 0.88 },
    ],
  },
  {
    id: 'energy',
    name: 'Alert Reset',
    summary: 'Crisp 4-2-4-2 breath when energy dips.',
    phases: [
      { label: 'Inhale', seconds: 4, scale: 1.26 },
      { label: 'Hold', seconds: 2, scale: 1.26 },
      { label: 'Exhale', seconds: 4, scale: 0.86 },
      { label: 'Rest', seconds: 2, scale: 0.86 },
    ],
  },
]

export const SACRED_LIBRARY = [
  { id: 'om-shanti', name: 'Om Shanti Drone', hz: 136.1, tag: 'Sacred', desc: 'Layered 136.1 Hz Earth Om fundamental with slow breath swell.', kind: 'om' },
  { id: 'solf-174', name: '174 Hz · Grounding', hz: 174, tag: 'Solfeggio', desc: 'Low soothing tone to settle physical restlessness.', kind: 'tone' },
  { id: 'solf-396', name: '396 Hz · Release', hz: 396, tag: 'Solfeggio', desc: 'Warm low-mid tone for letting go of tension.', kind: 'tone' },
  { id: 'solf-432', name: '432 Hz · Harmony', hz: 432, tag: 'Solfeggio', desc: 'Gentle natural tuning for reading and stillness.', kind: 'tone' },
  { id: 'solf-528', name: '528 Hz · Renewal', hz: 528, tag: 'Solfeggio', desc: 'Clear heart-center tone paired with soft fifth harmonic.', kind: 'tone' },
  { id: 'solf-639', name: '639 Hz · Balance', hz: 639, tag: 'Solfeggio', desc: 'Bright calm harmonic supporting emotional steadiness.', kind: 'tone' },
  { id: 'solf-741', name: '741 Hz · Clarity', hz: 741, tag: 'Solfeggio', desc: 'Crisp tone for clearing mental clutter.', kind: 'tone' },
  { id: 'solf-852', name: '852 Hz · Stillness', hz: 852, tag: 'Solfeggio', desc: 'Airy high harmonic for quiet evening reflection.', kind: 'tone' },
  { id: 'solf-963', name: '963 Hz · Deep Quiet', hz: 963, tag: 'Solfeggio', desc: 'Soft ethereal drone for closing the day.', kind: 'tone' },
]

const DURATIONS = [2, 5, 10, 15, 20]

function loadHistory() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}')
    return {
      totalMinutes: Number(parsed.totalMinutes) || 0,
      sessions: Number(parsed.sessions) || 0,
    }
  } catch {
    return { totalMinutes: 0, sessions: 0 }
  }
}

function saveHistory(next) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    /* ignore */
  }
}

function loadCheckins() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(CHECKIN_KEY) || '[]')
    return Array.isArray(parsed) ? parsed.slice(0, 7) : []
  } catch {
    return []
  }
}

function saveCheckins(list) {
  try {
    window.localStorage.setItem(CHECKIN_KEY, JSON.stringify(list.slice(0, 7)))
  } catch {
    /* ignore */
  }
}

/* ── Offline Sacred & Solfeggio Library ──────────────────────────────────── */
function SacredFrequencyLibrary() {
  const [activeId, setActiveId] = useState(null)
  const [volume, setVolume] = useState(0.28)
  const ctxRef = useRef(null)
  const gainRef = useRef(null)
  const nodesRef = useRef([])

  const stop = useCallback(() => {
    for (const node of nodesRef.current) {
      try { node.stop?.() } catch { /* stopped */ }
      try { node.disconnect?.() } catch { /* disconnected */ }
    }
    nodesRef.current = []
    setActiveId(null)
  }, [])

  const play = useCallback((track) => {
    if (activeId === track.id) {
      stop()
      return
    }
    stop()
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    if (!ctxRef.current) ctxRef.current = new AudioCtx()
    const ctx = ctxRef.current
    if (ctx.state === 'suspended') ctx.resume()

    const master = ctx.createGain()
    master.gain.value = volume
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = track.kind === 'om' ? 680 : 1800
    filter.connect(master)
    master.connect(ctx.destination)
    gainRef.current = master

    const nodes = [filter, master]
    const ratios = track.kind === 'om' ? [1, 1.5, 2] : [1, 1.5]
    const levels = track.kind === 'om' ? [0.45, 0.22, 0.14] : [0.42, 0.1]

    ratios.forEach((ratio, idx) => {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = track.hz * ratio
      g.gain.value = levels[idx]
      osc.connect(g).connect(filter)
      osc.start()
      nodes.push(osc, g)
    })

    if (track.kind === 'om') {
      const lfo = ctx.createOscillator()
      const lfoGain = ctx.createGain()
      lfo.frequency.value = 0.09
      lfoGain.gain.value = 0.08
      lfo.connect(lfoGain).connect(master.gain)
      lfo.start()
      nodes.push(lfo, lfoGain)
    }

    nodesRef.current = nodes
    setActiveId(track.id)
  }, [activeId, stop, volume])

  useEffect(() => {
    if (gainRef.current) gainRef.current.gain.value = volume
  }, [volume])

  useEffect(() => () => {
    for (const node of nodesRef.current) {
      try { node.stop?.() } catch { /* ignore */ }
      try { node.disconnect?.() } catch { /* ignore */ }
    }
    ctxRef.current?.close?.().catch(() => {})
  }, [])

  return (
    <SpotlightCard className="panel panel--padded space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-ink flex items-center gap-2">
            <Music2 size={18} className="text-brand-600" aria-hidden="true" />
            Solfeggio &amp; Om Shanti Library
          </h2>
          <p className="text-xs text-muted">Synthesized offline right in your browser — no streaming or Spotify needed.</p>
        </div>
        {activeId && (
          <button type="button" onClick={stop} className="btn btn--secondary btn--sm inline-flex items-center gap-1.5">
            <Square size={12} aria-hidden="true" /> Stop
          </button>
        )}
      </div>

      <label className="flex items-center gap-3 text-xs text-muted">
        <span className="w-12">Volume</span>
        <input
          type="range"
          min="0"
          max="0.7"
          step="0.02"
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          className="h-1.5 flex-1 cursor-pointer accent-brand-600"
          aria-label="Frequency volume"
        />
        <span className="w-10 text-right tabular-nums">{Math.round((volume / 0.7) * 100)}%</span>
      </label>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {SACRED_LIBRARY.map((track) => {
          const playing = activeId === track.id
          return (
            <button
              key={track.id}
              type="button"
              onClick={() => play(track)}
              aria-pressed={playing}
              className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                playing
                  ? 'border-brand-500 bg-brand-50 shadow-sm dark:bg-brand-900/40'
                  : 'border-line bg-surface2/40 hover:border-brand-300'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">{track.name}</span>
                <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-muted border border-line">
                  {track.tag}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">{track.desc}</p>
              <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 dark:text-brand-300">
                {playing ? <Pause size={12} aria-hidden="true" /> : <Play size={12} aria-hidden="true" />}
                {playing ? 'Playing' : 'Play tone'}
              </span>
            </button>
          )
        })}
      </div>
    </SpotlightCard>
  )
}

/* ── Brain Portal: Self-Reflection & Readiness Check-In ──────────────────── */
function BrainPortalSection() {
  const [energy, setEnergy] = useState(3)
  const [clarity, setClarity] = useState(3)
  const [stress, setStress] = useState(2)
  const [sleep, setSleep] = useState(3)
  const [checkins, setCheckins] = useState(() => loadCheckins())

  const readiness = Math.round(((energy + clarity + sleep + (6 - stress)) / 20) * 100)

  const recommendation = readiness >= 75
    ? 'Great mental clarity — tackle a 45–50 min deep work block with soft brown noise or Alpha 10 Hz waves.'
    : readiness >= 50
      ? 'Steady baseline — try Box Breathing for 2 minutes, then run a focused 25 min session.'
      : 'Low battery right now — start with 4-7-8 Relax breathing, Om Shanti Drone (136.1 Hz), and a short 10–15 min warm-up.'

  const recordCheckin = () => {
    const entry = {
      at: new Date().toISOString(),
      readiness,
      energy,
      clarity,
      stress,
      sleep,
    }
    const next = [entry, ...checkins].slice(0, 7)
    setCheckins(next)
    saveCheckins(next)
  }

  return (
    <SpotlightCard className="panel panel--padded space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-ink flex items-center gap-2">
            <Brain size={18} className="text-brand-600" aria-hidden="true" />
            Brain Portal &amp; Readiness Check-In
          </h2>
          <p className="text-xs text-muted">
            Quick self-reflection tool for focus readiness and calm pacing. Not medical advice or diagnosis.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-300 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800 dark:bg-brand-900/50 dark:text-brand-200">
          <HeartPulse size={14} aria-hidden="true" />
          Readiness: {readiness}%
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Mental energy', value: energy, set: setEnergy },
          { label: 'Focus clarity', value: clarity, set: setClarity },
          { label: 'Stress level', value: stress, set: setStress },
          { label: 'Sleep quality', value: sleep, set: setSleep },
        ].map((item) => (
          <label key={item.label} className="rounded-xl border border-line bg-surface2/40 p-3 text-xs text-ink">
            <span className="flex items-center justify-between font-semibold">
              {item.label}
              <span className="tabular-nums text-brand-700 dark:text-brand-300">{item.value}/5</span>
            </span>
            <input
              type="range"
              min="1"
              max="5"
              step="1"
              value={item.value}
              onChange={(e) => item.set(Number(e.target.value))}
              className="mt-2 h-1.5 w-full cursor-pointer accent-brand-600"
            />
          </label>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface2/60 p-3 text-xs">
        <p className="flex items-center gap-2 text-ink">
          <Activity size={15} className="shrink-0 text-brand-600" aria-hidden="true" />
          <span>{recommendation}</span>
        </p>
        <button type="button" onClick={recordCheckin} className="btn btn--primary btn--sm shrink-0">
          Log check-in
        </button>
      </div>

      {checkins.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Recent check-ins (stored locally)</p>
          <div className="flex flex-wrap gap-2">
            {checkins.map((c, idx) => (
              <span key={`${c.at}-${idx}`} className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] text-ink tabular-nums">
                {new Date(c.at).toLocaleDateString()} · <strong>{c.readiness}%</strong>
              </span>
            ))}
          </div>
        </div>
      )}
    </SpotlightCard>
  )
}

export default function MeditationPage() {
  const [patternId, setPatternId] = useState('box')
  const [minutes, setMinutes] = useState(5)
  const [running, setRunning] = useState(false)
  const [elapsedSec, setElapsedSec] = useState(0)
  const [phaseIdx, setPhaseIdx] = useState(0)
  const [phaseSec, setPhaseSec] = useState(0)
  const [cycles, setCycles] = useState(0)
  const [completed, setCompleted] = useState(false)
  const [chimeOn, setChimeOn] = useState(true)
  const [history, setHistory] = useState(() => loadHistory())

  const pattern = useMemo(
    () => BREATH_PATTERNS.find((p) => p.id === patternId) || BREATH_PATTERNS[0],
    [patternId],
  )
  const totalSec = minutes * 60
  const phase = pattern.phases[phaseIdx] || pattern.phases[0]
  const remaining = Math.max(0, totalSec - elapsedSec)
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0')
  const ss = String(remaining % 60).padStart(2, '0')

  const phaseRef = useRef({ phaseIdx: 0, phaseSec: 0 })
  phaseRef.current = { phaseIdx, phaseSec }

  useEffect(() => {
    if (!running) return undefined
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1
        if (next >= totalSec) {
          setRunning(false)
          setCompleted(true)
          if (chimeOn) playCompletionChime()
          setHistory((h) => {
            const updated = {
              totalMinutes: h.totalMinutes + minutes,
              sessions: h.sessions + 1,
            }
            saveHistory(updated)
            return updated
          })
          return totalSec
        }
        return next
      })

      const currentPhase = pattern.phases[phaseRef.current.phaseIdx] || pattern.phases[0]
      const nextPhaseSec = phaseRef.current.phaseSec + 1
      if (nextPhaseSec >= currentPhase.seconds) {
        const nextIdx = (phaseRef.current.phaseIdx + 1) % pattern.phases.length
        setPhaseIdx(nextIdx)
        setPhaseSec(0)
        if (nextIdx === 0) setCycles((c) => c + 1)
      } else {
        setPhaseSec(nextPhaseSec)
      }
    }, 1000)
    return () => window.clearInterval(id)
  }, [running, totalSec, pattern, minutes, chimeOn])

  const reset = () => {
    setRunning(false)
    setElapsedSec(0)
    setPhaseIdx(0)
    setPhaseSec(0)
    setCycles(0)
    setCompleted(false)
  }

  const switchPattern = (id) => {
    setPatternId(id)
    reset()
  }

  const switchMinutes = (m) => {
    setMinutes(m)
    reset()
  }

  const orbScale = running ? phase.scale : 1

  return (
    <div className="page space-y-6">
      <header className="pt-2">
        <p className="eyebrow flex items-center gap-1.5">
          <Wind size={14} aria-hidden="true" />
          Calm &amp; Reset
        </p>
        <h1 className="mt-3 font-display text-4xl font-bold text-ink sm:text-5xl">
          <BlurText text="Meditation Space" />
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Guided breathing, Solfeggio &amp; Om Shanti frequencies, ambient soundscapes, and a Brain Portal check-in. Spotify stays exclusively inside Focus Sessions.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.95fr]">
        {/* Breathing sanctuary */}
        <SpotlightCard className="panel panel--padded flex flex-col items-center justify-between gap-6">
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Breathing pattern">
              {BREATH_PATTERNS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => switchPattern(p.id)}
                  aria-pressed={patternId === p.id}
                  className={`btn btn--sm ${patternId === p.id ? 'btn--primary' : 'btn--secondary'}`}
                >
                  {p.name}
                </button>
              ))}
            </div>
            <span className="rounded-full border border-line bg-surface2 px-3 py-1 text-xs font-medium text-ink">
              {history.totalMinutes} mindful min · {history.sessions} sessions
            </span>
          </div>

          <p className="text-center text-xs text-muted">{pattern.summary}</p>

          {/* Animated breathing orb */}
          <div className="relative my-4 grid h-64 w-64 place-items-center">
            <motion.div
              animate={{ scale: orbScale * 1.15, opacity: running ? 0.3 : 0.16 }}
              transition={{ duration: running ? phase.seconds : 0.6, ease: 'easeInOut' }}
              className="absolute h-48 w-48 rounded-full"
              style={{ background: 'radial-gradient(circle, var(--c-teal-mid) 0%, transparent 72%)' }}
              aria-hidden="true"
            />
            <motion.div
              animate={{ scale: orbScale }}
              transition={{ duration: running ? phase.seconds : 0.6, ease: 'easeInOut' }}
              className="grid h-44 w-44 place-items-center rounded-full border-2 border-primary-300/60 shadow-lg"
              style={{
                background: 'linear-gradient(145deg, var(--c-primary-600), var(--c-teal-deep))',
              }}
            >
              <div className="text-center text-white">
                <p className="text-xs font-semibold uppercase tracking-widest opacity-85">
                  {completed ? 'Complete' : running ? phase.label : 'Ready'}
                </p>
                <p className="mt-1 font-display text-4xl font-bold tabular-nums">{mm}:{ss}</p>
                <p className="mt-1 text-[11px] opacity-80">
                  {running ? `${phase.seconds - phaseSec}s` : `Cycle ${cycles}`}
                </p>
              </div>
            </motion.div>
          </div>

          {completed && (
            <p className="flex items-center gap-1.5 rounded-lg border border-primary-400/50 bg-primary-50 px-3 py-2 text-xs font-medium text-primary-900 dark:bg-primary-900/40 dark:text-primary-100" role="status">
              <Sparkles size={14} aria-hidden="true" />
              Session complete — {minutes} mindful minutes added locally.
            </p>
          )}

          {/* Duration + controls */}
          <div className="flex w-full flex-col items-center gap-4 border-t border-line pt-4">
            <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Meditation duration">
              {DURATIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => switchMinutes(m)}
                  aria-pressed={minutes === m}
                  className={`btn btn--sm ${minutes === m ? 'btn--primary' : 'btn--secondary'}`}
                >
                  {m}m
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <MagneticButton>
                <ClickSpark>
                  <button
                    type="button"
                    onClick={() => {
                      if (completed) reset()
                      setRunning((r) => !r)
                    }}
                    className="btn btn--primary tl-btn-polish tl-btn-sheen inline-flex items-center gap-2"
                  >
                    {running ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                    {running ? 'Pause' : completed ? 'Start again' : 'Begin breathing'}
                  </button>
                </ClickSpark>
              </MagneticButton>
              <button type="button" onClick={reset} className="btn btn--secondary inline-flex items-center gap-2">
                <RotateCcw size={15} aria-hidden="true" />
                Reset
              </button>
              <label className="flex items-center gap-2 text-xs text-muted">
                <input type="checkbox" checked={chimeOn} onChange={(e) => setChimeOn(e.target.checked)} />
                Completion chime
              </label>
            </div>
          </div>
        </SpotlightCard>

        {/* Ambient soundscapes — Spotify explicitly disabled here */}
        <div className="space-y-4">
          <MusicPlayer showSpotify={false} />
        </div>
      </div>

      {/* Solfeggio & Om Shanti Frequency Library */}
      <SacredFrequencyLibrary />

      {/* Brain Portal & Readiness Check-In */}
      <BrainPortalSection />
    </div>
  )
}
