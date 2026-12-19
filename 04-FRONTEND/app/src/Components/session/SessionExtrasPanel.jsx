import { Suspense, lazy, useState } from 'react'
import MusicPlayer from '../MusicPlayer.jsx'

const PresenceCam = lazy(() => import('../PresenceCam.jsx'))

export default function SessionExtrasPanel({ integrity, integrityEvents }) {
  const [activeTab, setActiveTab] = useState('audio') // 'audio' | 'signals' | 'camera'

  return (
    <div className="w-full rounded-xl border border-line/80 bg-surface/90 shadow-card backdrop-blur-sm overflow-hidden">
      <div className="tabs rounded-none border-b border-line bg-surface2/60 p-1.5" role="tablist" aria-label="Session tools">
        {[
          { id: 'audio', label: 'Soundscape' },
          { id: 'signals', label: `Focus signals${integrityEvents.length ? ` (${integrityEvents.length})` : ''}` },
          { id: 'camera', label: 'Presence cam' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`tabs__item text-xs py-2 ${activeTab === tab.id ? 'tabs__item--active' : ''}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="p-4">
        {activeTab === 'audio' && <MusicPlayer className="border-0 shadow-none p-0" />}

        {activeTab === 'signals' && (
          <section aria-label="Focus integrity">
            <h3 className="text-sm font-semibold text-ink">Browser focus signals</h3>
            <p className="mt-1 text-xs text-muted">
              Observational tab and window signals — recorded without assuming your intent.
            </p>
            <dl className="mt-3 grid grid-cols-3 gap-2 rounded-lg2 border border-line bg-surface2/40 p-3 text-xs">
              <div>
                <dt className="text-faint">Tab</dt>
                <dd className="mt-0.5 font-semibold capitalize text-ink">{integrity.visibility}</dd>
              </div>
              <div>
                <dt className="text-faint">Window</dt>
                <dd className="mt-0.5 font-semibold capitalize text-ink">{integrity.windowFocus}</dd>
              </div>
              <div>
                <dt className="text-faint">Fullscreen</dt>
                <dd className="mt-0.5 font-semibold capitalize text-ink">{integrity.fullscreen}</dd>
              </div>
            </dl>
            {integrityEvents.length > 0 && (
              <ul aria-live="polite" className="mt-3 max-h-36 space-y-1 overflow-y-auto border-t border-line pt-2 text-xs text-muted">
                {integrityEvents.map((event) => (
                  <li key={event.id} className="flex items-center justify-between gap-2">
                    <span className="capitalize">{event.type.replaceAll('_', ' ').toLowerCase()}</span>
                    <span className="font-mono text-[11px] text-faint">
                      {new Date(event.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {activeTab === 'camera' && (
          <Suspense fallback={<div className="py-8 text-center text-xs text-muted">Loading presence camera…</div>}>
            <PresenceCam />
          </Suspense>
        )}
      </div>
    </div>
  )
}
