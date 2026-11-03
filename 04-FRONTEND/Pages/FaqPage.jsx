import PageHeader from '../Components/ui/PageHeader.jsx'

export default function FaqPage() {
  return (
    <div className="page page--narrow">
      <PageHeader eyebrow="Help" title="Frequently asked questions" compact />

      {/* ── Getting started ── */}
      <div className="panel panel--padded mt-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Getting started
        </h2>

        <details className="group mt-3 border-b border-line py-3 last:border-b-0" open>
          <summary className="cursor-pointer text-sm font-medium text-ink marker:text-faint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
            What is Timberloop?
          </summary>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Timberloop is a focus tool that turns your concentration sessions
            into a growing forest. Every completed session plants a tree, and
            over time you build a living landscape that reflects your work
            habits.
          </p>
        </details>

        <details className="group border-b border-line py-3 last:border-b-0">
          <summary className="cursor-pointer text-sm font-medium text-ink marker:text-faint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
            How does a focus session work?
          </summary>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Pick a duration and start. Stay on the page while your tree grows.
            If you leave the page or switch tabs, the session ends — there are
            no penalties, but the tree won't plant itself.
          </p>
        </details>

        <details className="group border-b border-line py-3 last:border-b-0">
          <summary className="cursor-pointer text-sm font-medium text-ink marker:text-faint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
            What happens when I complete a session?
          </summary>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            A new sapling appears in your forest and you earn XP. The tree
            starts small and matures as you complete more sessions — the same
            species, building toward a full-grown tree.
          </p>
        </details>

        <details className="group border-b border-line py-3 last:border-b-0">
          <summary className="cursor-pointer text-sm font-medium text-ink marker:text-faint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
            What if I leave before the timer ends?
          </summary>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Nothing bad happens. The session stops, and any partial time is
            recorded as a failed attempt — it still counts toward your focus
            history, just without a tree.
          </p>
        </details>
      </div>

      {/* ── Trees & Forest ── */}
      <div className="panel panel--padded mt-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Trees &amp; Forest
        </h2>

        <details className="group mt-3 border-b border-line py-3 last:border-b-0" open>
          <summary className="cursor-pointer text-sm font-medium text-ink marker:text-faint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
            How do trees grow?
          </summary>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Every tree starts as a sapling. As you complete more sessions with
            the same species, the tree progresses through its lifecycle —
            sapling, young, mature. Each stage is a visual milestone.
          </p>
        </details>

        <details className="group border-b border-line py-3 last:border-b-0">
          <summary className="cursor-pointer text-sm font-medium text-ink marker:text-faint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
            What is my forest?
          </summary>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Your forest is a collection of every tree you've planted. It grows
            over weeks and months into a unique landscape — a visual record of
            your focused work.
          </p>
        </details>

        <details className="group border-b border-line py-3 last:border-b-0">
          <summary className="cursor-pointer text-sm font-medium text-ink marker:text-faint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
            How do I get new species?
          </summary>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Each species has an unlock requirement based on total focused time.
            Hit the threshold and that species becomes available to plant.
          </p>
        </details>
      </div>

      {/* ── Economy ── */}
      <div className="panel panel--padded mt-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Economy
        </h2>

        <details className="group mt-3 border-b border-line py-3 last:border-b-0" open>
          <summary className="cursor-pointer text-sm font-medium text-ink marker:text-faint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
            What is cosmetic XP?
          </summary>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            XP you earn from sessions can be spent in the shop on new tree
            species and cosmetic variants. This is the in-app cosmetic economy
            — it doesn't affect your forest growth, only what it looks like.
          </p>
        </details>

        <details className="group border-b border-line py-3 last:border-b-0">
          <summary className="cursor-pointer text-sm font-medium text-ink marker:text-faint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
            Is there a real-money shop?
          </summary>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            No. Everything is earned through focus sessions. The shop runs
            entirely on XP you generate by completing work.
          </p>
        </details>
      </div>
    </div>
  )
}

