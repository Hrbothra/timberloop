import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource/montserrat/400.css'
import '@fontsource/montserrat/500.css'
import '@fontsource/montserrat/600.css'
import '@fontsource/montserrat/700.css'
import '@fontsource/montserrat/800.css'
import App from './App.jsx'
import '../src/CSS/tokens.css'
import '../src/CSS/index.css'
import { applyPerfTier, watchFrameRate } from '../src/Utils/perf.js'

// Classify the device before the first paint so CSS can disable expensive
// effects (backdrop blur, large shadows) on low-end hardware without a flash.
applyPerfTier()

// Watch real frame times; if the device cannot hold ~38fps, drop one tier.
// One-way only — we never oscillate quality mid-session.
watchFrameRate()

// Global safety nets. A stray rejection or a failed third-party script must
// never leave the user staring at a blank page: log it and keep the app alive.
if (typeof window !== 'undefined' && !window.__ffErrorHandlersInstalled) {
  window.__ffErrorHandlersInstalled = true
  window.addEventListener('error', (event) => {
    // Resource errors (img/script) have no `error` object; skip those.
    if (!event?.error) return
    console.error('[global] uncaught error:', event.error)
  })
  window.addEventListener('unhandledrejection', (event) => {
    console.error('[global] unhandled rejection:', event?.reason)
    // Prevent the browser's default noisy console trace; the app keeps running.
    event.preventDefault?.()
  })
}

// PWA app shell: register the service worker in production builds only.
// Development stays uncached so Vite hot reload always serves fresh modules.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env?.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('[sw] registration failed:', err?.message || err)
    })
  })
}

const container = document.getElementById('root')
if (container) {
  ReactDOM.createRoot(container).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
} else {
  console.error('[boot] #root element is missing — cannot mount the app.')
}
