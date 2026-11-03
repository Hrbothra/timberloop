import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

/**
 * Cookie consent banner.
 *
 * Timberloop does not sell data and uses cookies only for authentication
 * (the HttpOnly ff_session cookie) and for storing your in-app preferences.
 * We still ask for explicit consent up front so you know what is stored.
 *
 * Consent is remembered under its OWN storage key ('timberloop.consent'),
 * completely separate from the authentication cookie. Declining consent has
 * no effect on signing in or on your session — the banner simply asks once,
 * then never appears again until consent is cleared.
 */
const CONSENT_KEY = 'timberloop.consent'

export default function CookieConsent() {
  const [consent, setConsent] = useState(null)

  useEffect(() => {
    let stored = null
    try {
      stored = localStorage.getItem(CONSENT_KEY)
    } catch {
      /* storage unavailable — treat as no consent */
    }
    setConsent(stored)
  }, [])

  if (consent !== null) return null

  const give = (value) => {
    try {
      localStorage.setItem(CONSENT_KEY, value)
    } catch {
      /* ignore storage failures — consent is advisory */
    }
    setConsent(value)
  }

  return (
    <aside
      role="dialog"
      aria-label="Cookie and privacy notice"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-white/10 bg-brand-900/95 px-4 py-4 shadow-2xl backdrop-blur sm:px-6"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-3xl text-sm leading-relaxed text-brand-100">
          Timberloop uses cookies only for authentication and to save your
          preferences. We do not sell or share your data. See our{' '}
          <Link
            to="/privacy"
            className="font-semibold text-white underline underline-offset-2 hover:text-brand-200"
          >
            Privacy policy
          </Link>{' '}
          for details.
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => give('declined')}
            className="rounded-md2 border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-brand-100 transition-colors hover:bg-white/15 hover:text-white"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => give('accepted')}
            className="rounded-md2 bg-brand-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-400"
          >
            Accept
          </button>
        </div>
      </div>
    </aside>
  )
}