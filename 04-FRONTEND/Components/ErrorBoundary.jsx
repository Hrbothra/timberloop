import { Component } from 'react'

/**
 * ErrorBoundary — catches render errors in the lazy-loaded page tree so a
 * single crashing route never white-screens the whole app. Reports a clear
 * fallback and a hint instead of silently unmounting every child.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    // Keep the message visible for debugging but don't crash the app further.
    console.error('[ErrorBoundary]', error, info)
  }

  render() {
    if (this.state.error) {
      const message = this.state.error?.message || 'Unknown render error'
      const hint = message.includes('undefined is not a function') || message.includes('is not a function')
        ? 'A data store is missing an expected method — likely a stale persisted shape.'
        : message.startsWith('Cannot read')
        ? 'A value the page expects was undefined — likely missing or malformed data.'
        : message.startsWith('Converting circular')
        ? 'A circular reference reached React — a store may be persisting extra state.'
        : 'Check the browser console for the full stack trace.'

      return (
        <div className="grid min-h-screen place-items-center bg-canvas px-6">
          <div className="w-full max-w-md text-center">
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-brand-200 text-brand-600">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </div>
            <h1 className="text-xl font-bold text-ink">This view hit a snag</h1>
            <p className="mt-2 text-sm text-muted">{hint}</p>
            <p className="mt-1 font-mono text-xs text-muted">Error: {message}</p>
            <a
              href="/"
              className="btn btn--primary mt-6 inline-flex"
            >
              Go home
            </a>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}