/**
 * MindGamesPage — quick cognitive warm-ups for focus & working memory.
 *
 * Includes three fully playable games with local high-score tracking:
 *   1. Memory Grid (4x4 spatial recall)
 *   2. Stroop Reflex (selective attention / ink color vs word)
 *   3. Digit Span (short-term sequence recall)
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Brain, Grid3X3, Hash, Palette, RotateCcw } from 'lucide-react'
import { BlurText, ClickSpark, MagneticButton, SpotlightCard } from '../Components/reactbits/index.js'

const STORAGE_KEY = 'ff-mind-games-v1'

function loadBest() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}')
    return {
      memoryLevel: Number(parsed.memoryLevel) || 0,
      stroopBest: Number(parsed.stroopBest) || 0,
      spanBest: Number(parsed.spanBest) || 0,
    }
  } catch {
    return { memoryLevel: 0, stroopBest: 0, spanBest: 0 }
  }
}

function saveBest(next) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    /* ignore */
  }
}

/* ── Game 1: Memory Grid (4x4) ───────────────────────────────────────────── */
function MemoryGridGame({ best, onBest }) {
  const [level, setLevel] = useState(1)
  const [phase, setPhase] = useState('idle') // idle | show | input | fail | win
  const [target, setTarget] = useState([])
  const [selected, setSelected] = useState([])
  const timerRef = useRef(null)

  const startRound = useCallback((lvl = level) => {
    window.clearTimeout(timerRef.current)
    const count = Math.min(10, lvl + 2)
    const pool = Array.from({ length: 16 }, (_, i) => i)
    const chosen = []
    while (chosen.length < count && pool.length) {
      const idx = Math.floor(Math.random() * pool.length)
      chosen.push(pool.splice(idx, 1)[0])
    }
    setTarget(chosen)
    setSelected([])
    setPhase('show')
    timerRef.current = window.setTimeout(() => setPhase('input'), Math.max(900, 1800 - lvl * 90))
  }, [level])

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  const pickTile = (idx) => {
    if (phase !== 'input' || selected.includes(idx)) return
    if (!target.includes(idx)) {
      setPhase('fail')
      return
    }
    const next = [...selected, idx]
    setSelected(next)
    if (next.length === target.length) {
      const nextLvl = level + 1
      if (level > best) onBest(level)
      setLevel(nextLvl)
      setPhase('win')
    }
  }

  return (
    <SpotlightCard className="panel panel--padded flex flex-col items-center gap-4">
      <div className="flex w-full items-center justify-between text-sm">
        <span className="font-semibold text-ink">Level {level} · {target.length || level + 2} tiles</span>
        <span className="text-xs text-muted">Best level: {best}</span>
      </div>
      <div className="grid grid-cols-4 gap-2.5" role="group" aria-label="Memory grid board">
        {Array.from({ length: 16 }, (_, idx) => {
          const isLit = (phase === 'show' && target.includes(idx)) || selected.includes(idx)
          const isMissed = phase === 'fail' && target.includes(idx) && !selected.includes(idx)
          return (
            <motion.button
              key={idx}
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => pickTile(idx)}
              aria-label={`Grid tile ${idx + 1}`}
              className={`h-14 w-14 rounded-lg border transition-colors sm:h-16 sm:w-16 ${
                isLit
                  ? 'border-primary-500 bg-primary-600'
                  : isMissed
                    ? 'border-danger/60 bg-danger/25'
                    : 'border-line bg-surface2 hover:border-control-border'
              }`}
            />
          )
        })}
      </div>
      <p className="text-xs text-muted" role="status">
        {phase === 'idle' && 'Memorize the highlighted green tiles, then tap them back.'}
        {phase === 'show' && 'Watch closely…'}
        {phase === 'input' && `Tap all ${target.length} tiles (${selected.length}/${target.length}).`}
        {phase === 'win' && 'Nice recall! Ready for the next level.'}
        {phase === 'fail' && 'Missed a tile. Reset or try again to sharpen focus.'}
      </p>
      <div className="flex gap-2">
        <MagneticButton>
          <ClickSpark>
            <button
              type="button"
              className="btn btn--primary btn--sm tl-btn-polish tl-btn-sheen"
              onClick={() => startRound(phase === 'fail' ? 1 : level)}
            >
              {phase === 'win' ? 'Next level' : phase === 'fail' ? 'Retry from Level 1' : 'Start round'}
            </button>
          </ClickSpark>
        </MagneticButton>
        {phase === 'fail' && (
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => { setLevel(1); setPhase('idle'); setTarget([]); setSelected([]) }}
          >
            <RotateCcw size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    </SpotlightCard>
  )
}

/* ── Game 2: Stroop Focus Reflex ─────────────────────────────────────────── */
const STROOP_COLORS = [
  { id: 'green', label: 'Green', hex: '#2F6B45' },
  { id: 'amber', label: 'Amber', hex: '#C2741F' },
  { id: 'teal', label: 'Teal', hex: '#2D7A78' },
  { id: 'plum', label: 'Plum', hex: '#7A4E86' },
]

function makeStroopTrial() {
  const word = STROOP_COLORS[Math.floor(Math.random() * STROOP_COLORS.length)]
  const ink = STROOP_COLORS[Math.floor(Math.random() * STROOP_COLORS.length)]
  return { word: word.label, inkId: ink.id, inkHex: ink.hex, startedAt: Date.now() }
}

function StroopGame({ best, onBest }) {
  const [active, setActive] = useState(false)
  const [trial, setTrial] = useState(() => makeStroopTrial())
  const [round, setRound] = useState(0)
  const [score, setScore] = useState(0)
  const [times, setTimes] = useState([])
  const TOTAL_ROUNDS = 12

  const start = () => {
    setActive(true)
    setRound(1)
    setScore(0)
    setTimes([])
    setTrial(makeStroopTrial())
  }

  const answer = (colorId) => {
    if (!active) return
    const elapsed = Math.max(0, Date.now() - trial.startedAt)
    const correct = colorId === trial.inkId
    const nextScore = correct ? score + 1 : score
    const nextTimes = [...times, elapsed]
    setScore(nextScore)
    setTimes(nextTimes)
    if (round >= TOTAL_ROUNDS) {
      setActive(false)
      if (nextScore > best) onBest(nextScore)
    } else {
      setRound((r) => r + 1)
      setTrial(makeStroopTrial())
    }
  }

  const avgMs = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0

  return (
    <div className="panel panel--padded flex flex-col items-center gap-5">
      <div className="flex w-full items-center justify-between text-sm">
        <span className="font-semibold text-ink">
          {active ? `Round ${round}/${TOTAL_ROUNDS}` : `Score: ${score}/${TOTAL_ROUNDS}`}
        </span>
        <span className="text-xs text-muted">Best score: {best}/{TOTAL_ROUNDS}</span>
      </div>
      <div className="grid h-28 w-full place-items-center rounded-xl2 border border-line bg-surface2">
        {active ? (
          <motion.span
            key={round}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="font-display text-5xl font-extrabold uppercase tracking-wide"
            style={{ color: trial.inkHex }}
          >
            {trial.word}
          </motion.span>
        ) : (
          <p className="px-4 text-center text-sm text-muted">
            {times.length
              ? `Done! ${score}/${TOTAL_ROUNDS} correct · Avg reaction ${avgMs} ms.`
              : 'Tap the INK color, not the word itself.'}
          </p>
        )}
      </div>
      <div className="grid w-full max-w-md grid-cols-2 gap-2.5 sm:grid-cols-4">
        {STROOP_COLORS.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={!active}
            onClick={() => answer(c.id)}
            className="btn btn--secondary btn--sm font-semibold disabled:opacity-50"
            style={{ borderColor: c.hex, color: c.hex }}
          >
            {c.label}
          </button>
        ))}
      </div>
      {!active && (
        <button type="button" onClick={start} className="btn btn--primary btn--sm">
          {times.length ? 'Play again' : 'Start 12-round sprint'}
        </button>
      )}
    </div>
  )
}

/* ── Game 3: Digit Span Recall ───────────────────────────────────────────── */
function DigitSpanGame({ best, onBest }) {
  const [span, setSpan] = useState(4)
  const [phase, setPhase] = useState('idle') // idle | show | input | fail | win
  const [sequence, setSequence] = useState('')
  const [guess, setGuess] = useState('')
  const timerRef = useRef(null)

  const start = (len = span) => {
    window.clearTimeout(timerRef.current)
    const seq = Array.from({ length: len }, () => Math.floor(Math.random() * 10)).join('')
    setSequence(seq)
    setGuess('')
    setPhase('show')
    timerRef.current = window.setTimeout(() => setPhase('input'), Math.max(1200, len * 480))
  }

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  const submit = (e) => {
    e.preventDefault()
    if (guess.trim() === sequence) {
      if (span > best) onBest(span)
      setSpan((s) => s + 1)
      setPhase('win')
    } else {
      setPhase('fail')
    }
  }

  return (
    <SpotlightCard className="panel panel--padded flex flex-col items-center gap-4">
      <div className="flex w-full items-center justify-between text-sm">
        <span className="font-semibold text-ink">Current span: {span} digits</span>
        <span className="text-xs text-muted">Longest span: {best}</span>
      </div>
      <div className="grid h-24 w-full place-items-center rounded-xl2 border border-line bg-surface2">
        {phase === 'show' ? (
          <span className="font-display text-4xl font-bold tracking-[0.25em] text-ink tabular-nums">
            {sequence}
          </span>
        ) : phase === 'fail' ? (
          <span className="text-xs text-muted">
            Sequence was <strong className="font-mono text-ink">{sequence}</strong>.
          </span>
        ) : (
          <span className="text-xs text-muted">
            {phase === 'input' ? 'Type the sequence you just saw.' : phase === 'win' ? 'Exact match!' : 'Press start to test working memory.'}
          </span>
        )}
      </div>
      {phase === 'input' ? (
        <form onSubmit={submit} className="flex gap-2">
          <input
            type="text"
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            inputMode="numeric"
            autoFocus
            placeholder="Enter digits"
            aria-label="Digit sequence guess"
            className="field w-44 text-center tracking-widest"
          />
          <button type="submit" className="btn btn--primary btn--sm">Check</button>
        </form>
      ) : (
        <button
          type="button"
          className="btn btn--primary btn--sm"
          onClick={() => {
            if (phase === 'fail') {
              setSpan(4)
              start(4)
            } else {
              start(span)
            }
          }}
        >
          {phase === 'win' ? `Try ${span} digits` : phase === 'fail' ? 'Restart at 4 digits' : 'Start sequence'}
        </button>
      )}
    </SpotlightCard>
  )
}

const GAMES = [
  { id: 'memory', label: 'Memory Grid', icon: Grid3X3 },
  { id: 'stroop', label: 'Stroop Reflex', icon: Palette },
  { id: 'span', label: 'Digit Span', icon: Hash },
]

export default function MindGamesPage() {
  const [active, setActive] = useState('memory')
  const [best, setBest] = useState(() => loadBest())

  const updateBest = (key, val) => {
    setBest((prev) => {
      const next = { ...prev, [key]: Math.max(prev[key] || 0, val) }
      saveBest(next)
      return next
    })
  }

  return (
    <div className="page">
      <header className="mb-8 pt-2">
        <p className="eyebrow flex items-center gap-1.5">
          <Brain size={14} aria-hidden="true" />
          Cognitive Warm-Up
        </p>
        <h1 className="mt-3 font-display text-4xl font-bold text-ink sm:text-5xl">
          <BlurText text="Mind Games" />
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Short two-minute warm-ups to sharpen spatial memory, selective attention, and working-memory span before deep focus.
        </p>
      </header>

      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Mind games">
        {GAMES.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active === id}
            onClick={() => setActive(id)}
            className={`btn btn--sm inline-flex items-center gap-2 ${active === id ? 'btn--primary' : 'btn--secondary'}`}
          >
            <Icon size={15} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {active === 'memory' && (
        <MemoryGridGame best={best.memoryLevel} onBest={(v) => updateBest('memoryLevel', v)} />
      )}
      {active === 'stroop' && (
        <StroopGame best={best.stroopBest} onBest={(v) => updateBest('stroopBest', v)} />
      )}
      {active === 'span' && (
        <DigitSpanGame best={best.spanBest} onBest={(v) => updateBest('spanBest', v)} />
      )}
    </div>
  )
}
