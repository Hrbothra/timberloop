import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '../Components/ui/PageHeader.jsx'
import { useAppStore } from '../State/useAppStore.js'
import { useSessionStore } from '../State/sessionStore.js'

const STUDY_METHODS = [
  {
    id: 'pomodoro',
    title: 'Pomodoro Technique',
    recommendedMinutes: 25,
    tag: '25m / 5m',
    summary: '25-minute focused work blocks separated by 5-minute breaks. After 4 cycles, take a longer 15-minute reset.',
    steps: [
      'Pick a single task to work on.',
      'Set a timer for 25 minutes and work without distraction.',
      'Take a 5-minute break away from screens.',
      'After 4 cycles, take a 15-minute long break.',
    ],
    bestFor: 'Starting tasks, overcoming procrastination, maintaining steady energy.',
  },
  {
    id: 'flowmodoro',
    title: 'Flowmodoro',
    recommendedMinutes: 50,
    tag: '50m / 10m',
    summary: 'An extended block for deep work: focus for 50 minutes with a 10-minute recovery, preserving uninterrupted momentum.',
    steps: [
      'Choose one complex problem, chapter, or build task.',
      'Commit to 50 minutes of uninterrupted work.',
      'Rest for 10 minutes before starting the next block.',
      'Drop back to 25m blocks when mental fatigue sets in.',
    ],
    bestFor: 'Coding, essay writing, system design, and deep analytical work.',
  },
  {
    id: 'eat-the-frog',
    title: 'Eat the Frog',
    recommendedMinutes: 45,
    tag: '45m first',
    summary: 'Tackle your highest-leverage, most avoided task first thing in the day before reactive work takes over.',
    steps: [
      'Identify the single task you are most likely to procrastinate on.',
      'Make it your very first Timberloop block of the day.',
      'Work only on it before opening email or chat.',
      'Use the momentum to clear lighter tasks afterward.',
    ],
    bestFor: 'High-priority milestones and breaking avoidance habits.',
  },
  {
    id: 'timeboxing',
    title: 'Timeboxing',
    recommendedMinutes: 30,
    tag: 'Fixed box',
    summary: 'Assign a strict boundary to a deliverable so perfectionism does not expand a small task into an entire afternoon.',
    steps: [
      'Define the exact deliverable for the next 30 minutes.',
      'Start the timer and treat the end time as a hard stop.',
      'Review progress when the bell rings and decide whether to ship or schedule one more box.',
    ],
    bestFor: 'Preventing scope creep, administrative tasks, and realistic daily planning.',
  },
  {
    id: 'active-recall',
    title: 'Active Recall & Spacing',
    recommendedMinutes: 25,
    tag: 'Test first',
    summary: 'Close your notes and retrieve concepts from memory instead of passive re-reading, spacing reviews across days.',
    steps: [
      'Read or study a section briefly, then close the source.',
      'Write or speak everything you can recall from scratch.',
      'Check gaps against your notes and mark weak spots.',
      'Re-test after 1 day, 3 days, and 7 days.',
    ],
    bestFor: 'Exam preparation, language learning, and long-term retention.',
  },
  {
    id: 'feynman',
    title: 'Feynman Technique',
    recommendedMinutes: 30,
    tag: 'Teach simply',
    summary: 'Explain an idea in plain, jargon-free language. Wherever your explanation gets vague reveals exactly what to re-study.',
    steps: [
      'Write the concept at the top of a blank page.',
      'Explain it as if teaching someone new to the subject.',
      'Highlight where you hesitate or rely on buzzwords.',
      'Return to the material to close those specific gaps.',
    ],
    bestFor: 'Mastering difficult technical concepts and spotting shallow understanding.',
  },
  {
    id: 'pareto',
    title: '80/20 Prioritization',
    recommendedMinutes: 45,
    tag: 'High leverage',
    summary: 'Identify the vital 20% of tasks that drive 80% of your outcome and protect your peak hours for them.',
    steps: [
      'List all open tasks or roadmap nodes for the week.',
      'Circle the 1–2 items that unlock everything else.',
      'Dedicate your first focus blocks strictly to those items.',
      'Defer or batch low-leverage busywork.',
    ],
    bestFor: 'Heavy workloads, project deadlines, and avoiding fake productivity.',
  },
  {
    id: 'rule-of-3',
    title: 'Rule of 3',
    recommendedMinutes: 25,
    tag: '3 outcomes',
    summary: 'Define exactly three meaningful outcomes for today. Everything else waits until those three are complete.',
    steps: [
      'Pick three concrete outcomes before starting your first session.',
      'Queue them in your Timberloop Focus Intention list.',
      'Work through them sequentially, one block at a time.',
    ],
    bestFor: 'Reducing overwhelm and building consistent daily closure.',
  },
]

export default function StudyMethodsPage() {
  const navigate = useNavigate()
  const preferredMethodId = useAppStore((s) => s.preferredMethodId)
  const setPreferredMethodId = useAppStore((s) => s.setPreferredMethodId)
  const setActiveFocusTarget = useAppStore((s) => s.setActiveFocusTarget)
  const setDuration = useSessionStore((s) => s.setDuration)

  const [selectedId, setSelectedId] = useState(preferredMethodId || 'pomodoro')
  const selected = STUDY_METHODS.find((m) => m.id === selectedId) || STUDY_METHODS[0]

  const handleLaunchMethod = (method) => {
    setPreferredMethodId(method.id)
    setDuration(method.recommendedMinutes)
    setActiveFocusTarget({
      type: 'method',
      id: method.id,
      title: `${method.title} (${method.recommendedMinutes}m)`,
    })
    navigate(`/session?duration=${method.recommendedMinutes}`)
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Playbook"
        title="Study & Focus Methods"
        subtitle="Evidence-grounded frameworks you can apply immediately. Pick a method to inspect its steps or launch a pre-configured focus block."
      />

      {/* Selected method action bar */}
      <section className="panel panel--hero panel--padded mb-8" aria-label="Selected study method">
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="eyebrow">Selected framework</span>
              <span className="chip chip--accent font-mono">{selected.tag}</span>
            </div>
            <h2 className="mt-1.5 font-display text-2xl font-semibold text-ink">{selected.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{selected.summary}</p>
            <p className="mt-2 text-xs font-medium text-primary-700 dark:text-primary-300">
              Best for: {selected.bestFor}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleLaunchMethod(selected)}
              className="btn btn--primary"
            >
              Start {selected.recommendedMinutes}m {selected.title} →
            </button>
          </div>
        </div>
      </section>

      {/* Method grid */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="All methods">
        {STUDY_METHODS.map((method) => {
          const active = method.id === selected.id
          return (
            <article
              key={method.id}
              className={`panel flex flex-col justify-between p-5 transition-colors ${
                active
                  ? 'border-primary-600 ring-2 ring-primary-500/20'
                  : 'hover:border-primary-300'
              }`}
            >
              <div>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="chip chip--muted font-mono">{method.tag}</span>
                  {active && <span className="chip chip--success">Active</span>}
                </div>

                <h3 className="font-display text-lg font-semibold text-ink">{method.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{method.summary}</p>

                <h4 className="mt-4 text-[11px] font-bold uppercase tracking-wider text-faint">Steps</h4>
                <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted">
                  {method.steps.map((step, idx) => (
                    <li key={step} className="flex gap-2">
                      <span className="font-mono font-semibold text-primary-600 dark:text-primary-300">{idx + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-line pt-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(method.id)
                    setPreferredMethodId(method.id)
                  }}
                  className={`btn btn--sm flex-1 ${active ? 'btn--secondary' : 'btn--ghost'}`}
                >
                  {active ? 'Selected' : 'Select'}
                </button>
                <button
                  type="button"
                  onClick={() => handleLaunchMethod(method)}
                  className="btn btn--primary btn--sm flex-1"
                >
                  Run {method.recommendedMinutes}m
                </button>
              </div>
            </article>
          )
        })}
      </section>
    </div>
  )
}
