import { Link } from 'react-router-dom'

const plannedItems = [
  {
    label: 'Position',
    desc: 'A rank derived from total focused minutes each month — no hidden multipliers.',
  },
  {
    label: 'Monthly structure',
    desc: 'Each calendar month is its own ladder. Everyone starts fresh on the 1st.',
  },
  {
    label: 'Trophies',
    desc: 'Top finishers earn cosmetic trophies displayed on their forest profile.',
  },
]

export default function RankedPage() {
  return (
    <div className="page">
      <span className="eyebrow block">Competitive</span>
      <h1 className="mt-2 font-display text-4xl font-semibold tracking-[-0.02em] text-ink">
        Ranked Mode
      </h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
        Ranked focus is in design — the scoring model isn't finalised yet, so
        there is no live ladder.
      </p>

      {/* ── Unavailable panel ── */}
      <div className="panel panel--padded mt-6 max-w-xl">
        <div className="flex items-start gap-4">
          {/* Trophy icon */}
          <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-lg bg-surface2 text-accent-500">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="28"
              height="28"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
            >
              <path d="M8 21h8" />
              <path d="M12 17v4" />
              <path d="M7 4h10" />
              <path d="M7 4a3 3 0 0 0-3 3v1a4 4 0 0 0 4 4h.5" />
              <path d="M17 4a3 3 0 0 1 3 3v1a4 4 0 0 1-4 4h-.5" />
              <path d="M7 8H5.5A2.5 2.5 0 0 1 3 5.5" />
              <path d="M17 8h1.5A2.5 2.5 0 0 0 21 5.5" />
              <path d="M7 4c0 2 2.5 3.5 5 3.5s5-1.5 5-3.5" />
            </svg>
          </div>
          <div>
            <h2 className="text-base font-semibold text-ink">
              The monthly focus ladder isn't live yet
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Ranked will let you compete on focused time, earn trophies, and
              climb a monthly leaderboard — but we're still working out the
              scoring and anti-gaming measures before opening it up.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <Link to="/session" className="btn btn--primary btn--sm">
            Start focusing
          </Link>
          <Link to="/forest" className="btn btn--secondary btn--sm">
            View your forest
          </Link>
        </div>
      </div>

      {/* ── What to expect ── */}
      <div className="mt-8 max-w-xl">
        <h2 className="text-base font-semibold text-ink">What to expect</h2>
        <ul className="mt-3 space-y-3">
          {plannedItems.map((item) => (
            <li key={item.label} className="flex items-start gap-3">
              <span className="mt-0.5 inline-block flex-shrink-0 rounded bg-surface2 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-accent-500">
                Planned
              </span>
              <div>
                <span className="text-sm font-medium text-ink">
                  {item.label}
                </span>
                <p className="mt-0.5 text-sm text-muted">{item.desc}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
