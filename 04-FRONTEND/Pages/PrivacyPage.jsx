import PageHeader from '../Components/ui/PageHeader.jsx'

export default function PrivacyPage() {
  return (
    <div className="page page--narrow">
      <PageHeader eyebrow="Legal" title="Privacy policy" compact />
      <p className="mt-2 text-xs text-faint">Last updated 11 September 2026</p>

      <div className="panel panel--padded mt-6">
        <h2 className="text-sm font-semibold text-ink">What we store</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Timberloop keeps all of your data locally in your browser. Session
          history, forest state, XP, and cosmetic purchases are persisted in
          your browser's storage and never leave your device.
        </p>
      </div>

      <div className="panel panel--padded mt-4">
        <h2 className="text-sm font-semibold text-ink">No servers, no analytics</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          There are no analytics scripts, no tracking pixels, and no
          server-side data collection. We don't know who uses Timberloop,
          how often, or how long you focus — and that's by design.
        </p>
      </div>

      <div className="panel panel--padded mt-4">
        <h2 className="text-sm font-semibold text-ink">When accounts ship</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          If and when optional accounts are introduced, authentication data
          will be handled by a minimal identity provider. Session history and
          forest data will remain client-side by default, with account sync
          offered as an opt-in feature. This policy will be updated at that
          time.
        </p>
      </div>

      <div className="panel panel--padded mt-4">
        <h2 className="text-sm font-semibold text-ink">Third-party services</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Timberloop does not embed third-party scripts, advertisements, or
          external tracking of any kind. The application is self-contained.
        </p>
      </div>

      <div className="panel panel--padded mt-4">
        <h2 className="text-sm font-semibold text-ink">Data deletion</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Because all data lives in your browser, clearing your site data or
          uninstalling the app removes everything. There is no server-side
          data to request deletion of.
        </p>
      </div>
    </div>
  )
}

