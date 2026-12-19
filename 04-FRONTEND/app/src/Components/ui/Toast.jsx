/**
 * ToastProvider + useToast — ephemeral feedback for async actions.
 *
 * Solves a real gap: session start, purchase, auth actions currently have
 * no visible feedback channel (only inline aria-live spots and raw
 * window.confirm). This provides an accessible, token-styled toast channel.
 *
 * // framer-motion-react skill: AnimatePresence pattern, §AnimatePresence
 * // ui-ux-pro-max skill: toast feedback, §Feedback
 */
import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

const ToastContext = createContext(null)

let toastId = 0

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id))
  }, [])

  const push = useCallback(({ title, description, variant = 'info', duration = 4000 }) => {
    const id = ++toastId
    setToasts((t) => [...t.slice(-3), { id, title, description, variant }])
    if (duration > 0) {
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), duration)
    }
    return id
  }, [])

  const api = useMemo(
    () => ({
      success: (p) => push({ ...p, variant: 'success' }),
      error: (p) => push({ ...p, variant: 'danger' }),
      info: (p) => push({ ...p, variant: 'info' }),
      toast: push,
      dismiss,
    }),
    [push, dismiss]
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed bottom-6 right-6 z-[60] flex flex-col gap-3" aria-live="polite" aria-atomic="false">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, x: 24, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.96 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className={`toast toast--${t.variant}`}
              role="status"
            >
              <button
                className="toast__close"
                onClick={() => dismiss(t.id)}
                aria-label={`Dismiss ${t.title || 'notification'}`}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
              <div className="toast__content">
                {t.title && <p className="toast__title">{t.title}</p>}
                {t.description && <p className="toast__desc">{t.description}</p>}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast must be used within <ToastProvider>')
  }
  return ctx
}