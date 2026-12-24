/**
 * TurnstileWidget — explicit-render Cloudflare Turnstile React wrapper.
 *
 * Only mounts the Cloudflare script when VITE_TURNSTILE_SITE_KEY is configured.
 * Exposes a `reset()` method via ref so single-use tokens are refreshed after
 * every submission attempt.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'

const SCRIPT_ID = 'cf-turnstile-script'
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

function loadTurnstileScript() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('no_window'))
    if (window.turnstile?.render) return resolve(window.turnstile)

    let script = document.getElementById(SCRIPT_ID)
    if (!script) {
      script = document.createElement('script')
      script.id = SCRIPT_ID
      script.src = SCRIPT_SRC
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    }

    const onLoad = () => {
      if (window.turnstile?.render) resolve(window.turnstile)
      else reject(new Error('turnstile_unavailable'))
    }
    const onError = () => reject(new Error('turnstile_load_failed'))
    script.addEventListener('load', onLoad, { once: true })
    script.addEventListener('error', onError, { once: true })
  })
}

export const TURNSTILE_SITE_KEY = (() => {
  try {
    return String(import.meta.env?.VITE_TURNSTILE_SITE_KEY || '').trim()
  } catch {
    return ''
  }
})()

const TurnstileWidget = forwardRef(function TurnstileWidget(
  { siteKey = TURNSTILE_SITE_KEY, action = 'login', theme = 'auto', onToken, onError },
  ref,
) {
  const containerRef = useRef(null)
  const widgetIdRef = useRef(null)
  const onTokenRef = useRef(onToken)
  const onErrorRef = useRef(onError)

  onTokenRef.current = onToken
  onErrorRef.current = onError

  useImperativeHandle(ref, () => ({
    reset() {
      try {
        if (widgetIdRef.current !== null && window.turnstile?.reset) {
          window.turnstile.reset(widgetIdRef.current)
        }
      } catch {
        /* ignore reset errors when widget is unmounted */
      }
      onTokenRef.current?.('')
    },
  }))

  useEffect(() => {
    if (!siteKey || !containerRef.current) return undefined
    let active = true

    loadTurnstileScript()
      .then((turnstile) => {
        if (!active || !containerRef.current) return
        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          action,
          theme,
          callback: (token) => onTokenRef.current?.(token || ''),
          'expired-callback': () => onTokenRef.current?.(''),
          'error-callback': () => {
            onTokenRef.current?.('')
            onErrorRef.current?.('Human verification could not load. Please retry.')
          },
        })
      })
      .catch(() => {
        if (active) {
          onTokenRef.current?.('')
          onErrorRef.current?.('Human verification could not load. Please check connectivity.')
        }
      })

    return () => {
      active = false
      try {
        if (widgetIdRef.current !== null && window.turnstile?.remove) {
          window.turnstile.remove(widgetIdRef.current)
        }
      } catch {
        /* ignore cleanup errors */
      }
      widgetIdRef.current = null
    }
  }, [siteKey, action, theme])

  if (!siteKey) return null

  return (
    <div className="my-2 flex justify-center">
      <div ref={containerRef} data-action={action} />
    </div>
  )
})

export default TurnstileWidget
