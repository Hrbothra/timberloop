/**
 * CookieNotice — transparent banner explaining Timberloop's strictly-necessary
 * cookies (HttpOnly session + CSRF double-submit; zero ad/tracking cookies).
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Cookie } from 'lucide-react'

const STORAGE_KEY = 'tl-cookie-ack-v1'

export default function CookieNotice() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(STORAGE_KEY)) setVisible(true)
    } catch {
      /* storage unavailable */
    }
  }, [])

  const accept = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, new Date().toISOString())
    } catch {
      /* ignore */
    }
    setVisible(false)
  }

  if (!visible) return null

  return (
    <aside
      aria-label="Cookie notice"
      className="fixed bottom-4 left-4 z-40 max-w-sm rounded-2xl border border-line bg-surface p-4 shadow-lift"
    >
      <div className="flex items-start gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-200">
          <Cookie size={16} aria-hidden="true" />
        </span>
        <div className="space-y-2 text-xs text-muted">
          <p className="font-semibold text-ink">Essential cookies only</p>
          <p className="leading-relaxed">
            Timberloop uses only strictly necessary cookies for secure sign-in
            (<code className="font-mono">HttpOnly</code> session) and CSRF protection. No ad or tracking cookies.
          </p>
          <div className="flex items-center gap-2 pt-0.5">
            <button type="button" onClick={accept} className="btn btn--primary btn--sm">
              Got it
            </button>
            <Link to="/privacy" className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-300">
              Privacy details
            </Link>
          </div>
        </div>
      </div>
    </aside>
  )
}
