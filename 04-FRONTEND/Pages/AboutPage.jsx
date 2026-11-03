import TreeArt from '../Components/TreeArt.jsx'

export default function AboutPage() {
  return (
    <div className="page page--narrow">
      <div className="flex flex-col items-center text-center">
        <div className="mb-4 rounded-full bg-brand-50/60 p-2">
          <TreeArt species="oak" stage="mature" className="h-20 w-20" />
        </div>
        <span className="eyebrow block">About</span>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">
          Why Timberloop exists
        </h1>
      </div>

      <div className="mt-6 space-y-5 text-sm leading-relaxed text-muted">
        <p>
          Most productivity tools reduce your day to numbers — streaks,
          percentages, bar charts. They measure output but say nothing about
          the experience of doing the work. Timberloop tries a different
          approach: make focus feel like growing something.
        </p>

        <p>
          Every session you complete plants a real tree in your forest. Not a
          gamified icon, not a notification badge — a sapling that matures
          over time into an oak, cherry, or pine. The forest becomes a
          visual record of sustained effort, something you can look back at
          after a week, a month, a year.
        </p>

        <div className="panel panel--padded">
          <h2 className="text-sm font-semibold text-ink">Gentle accountability</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Timberloop doesn't punish you for missed days. There are no
            streaks to break, no guilt-driven reminders. If you take a week
            off, your forest is exactly where you left it — waiting, not
            wilting. The only thing that moves forward is time spent focused,
            and that's the only thing that should matter.
          </p>
        </div>

        <p>
          The design philosophy is simple: remove everything that gets between
          you and the work. No accounts required. No data sent anywhere. No
          algorithms deciding what you should feel about your own productivity.
          Just a timer, a growing tree, and your attention.
        </p>

        <p>
          Timberloop is a work in progress. The core loop — focus, grow, see
          your forest — is real and functional today. Competitive features,
          more species, and deeper customisation are on the roadmap but
          intentionally shipped slowly, only when the experience feels right.
        </p>

        <p className="text-faint">
          Built with care. Still growing.
        </p>
      </div>
    </div>
  )
}

