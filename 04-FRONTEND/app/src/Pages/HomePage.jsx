import { Link } from 'react-router-dom'
import TreeArt from '../Components/TreeArt.jsx'
import BrandMark from '../Components/BrandMark.jsx'

const steps = [
  {
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    ),
    title: 'Start a focus session',
    desc: 'Pick a duration and commit to one thing.',
  },
  {
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
        <path d="M7 20h10" />
        <path d="M12 20v-8" />
        <path d="M12 12c-2-2.5-5-2.5-5-5 0 0 2.5 0 5 2.5" />
        <path d="M12 12c2-2.5 5-2.5 5-5 0 0-2.5 0-5 2.5" />
      </svg>
    ),
    title: 'Your tree grows in real time',
    desc: 'Watch it sprout while you stay focused.',
  },
  {
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
        <path d="M17 14V2" />
        <path d="M9 18.12L10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76" />
        <path d="M15 22a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" />
        <path d="M9 22a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" />
      </svg>
    ),
    title: 'Complete it and it joins your forest',
    desc: 'Every finished session plants a new tree.',
  },
]

const species = [
  { name: 'Oak', desc: 'Sturdy and classic — the backbone of any forest.', id: 'oak' },
  { name: 'Cherry', desc: 'Delicate pink blooms that reward patient growers.', id: 'cherry' },
  { name: 'Pine', desc: 'Tall evergreens that thrive year-round.', id: 'pine' },
]

function SpeciesThumb({ speciesId }) {
  return (
    <div className="flex-shrink-0 rounded-lg border border-line bg-surface2 p-1">
      <TreeArt species={speciesId} stage="mature" className="h-12 w-12" />
    </div>
  )
}

export default function HomePage() {
  return (
    <div className="bg-canvas min-h-screen">
      {/* ── Brand bar ── */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <span className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-brand-600 text-white" aria-hidden="true">
            <BrandMark className="h-6 w-6" />
          </span>
          <span className="font-display text-xl font-semibold tracking-[-0.01em] text-ink">Timberloop</span>
        </span>
        <Link to="/dashboard" className="btn btn--primary btn--sm">
          Launch app
        </Link>
      </header>

      {/* ── Hero ── */}
      <section className="relative mx-auto max-w-6xl px-4 pb-10 pt-4 text-center">
        <div className="mx-auto mb-6 flex w-44 items-center justify-center rounded-full bg-brand-50/60 pb-2 pt-4">
          <TreeArt species="oak" stage="mature" className="h-40 w-40" />
        </div>
        <h1 className="mx-auto max-w-xl font-display text-[2.75rem] font-semibold leading-[1.05] tracking-[-0.025em] text-ink sm:text-5xl">
          Find your focus, grow a forest.
        </h1>
        <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-muted">
          Timberloop turns real work sessions into a living, growing forest.
          Every time you sit down and focus, you nurture a new tree — and over
          time your concentration becomes something you can actually see.
        </p>
      </section>

      {/* ── How the loop works ── */}
      <section className="bg-surface2 py-12">
        <div className="mx-auto max-w-4xl px-4">
          <span className="eyebrow block text-center">How the loop works</span>
          <div className="relative mt-6 grid gap-6 sm:grid-cols-3 sm:gap-4">
            {/* Connector line (desktop) */}
            <div className="absolute left-1/2 top-6 hidden h-px w-[66%] -translate-x-1/2 bg-line sm:block" />
            {steps.map((s, i) => (
              <div key={i} className="relative flex flex-col items-center text-center">
                <div className="relative z-10 mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-line bg-surface text-brand-600 shadow-card">
                  {s.icon}
                </div>
                <h3 className="text-sm font-semibold text-ink">{s.title}</h3>
                <p className="mt-1 max-w-[220px] text-sm leading-relaxed text-muted">
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── What grows ── */}
      <section className="mx-auto max-w-4xl px-4 py-12">
        <span className="eyebrow block text-center">What grows</span>
        <h2 className="mt-2 text-center text-xl font-bold text-ink">
          Every tree starts as a sapling
        </h2>
        <p className="mx-auto mt-2 max-w-md text-center text-sm text-muted">
          Complete a session and a sapling appears. Complete more and it matures
          into a full tree. Different species unlock as you earn experience.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {species.map((sp) => (
            <div
              key={sp.id}
              className="panel panel--padded flex items-start gap-4"
            >
              <SpeciesThumb speciesId={sp.id} />
              <div>
                <h3 className="text-sm font-semibold text-ink">{sp.name}</h3>
                <p className="mt-0.5 text-sm leading-relaxed text-muted">
                  {sp.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA band ── */}
      <section className="bg-brand-600 py-10">
        <div className="mx-auto max-w-2xl px-4 text-center">
          <h2 className="text-xl font-bold text-white">
            Your first sapling is minutes away
          </h2>
          <p className="mt-2 text-sm text-white/80">
            Pick a duration, stay focused, and watch it grow.
          </p>
          <Link to="/session" className="btn btn--primary mt-5">
            Start focusing
          </Link>
        </div>
      </section>

      {/* ── Footer note ── */}
      <footer className="mx-auto max-w-6xl px-4 py-8 text-center text-xs text-faint">
        Timberloop — distraction-free productivity that grows with you.
      </footer>
    </div>
  )
}

