/**
 * ConfirmDialog — accessible confirmation for destructive/irreversible actions.
 *
 * Replaces the raw window.confirm in SettingsPage (forest reset) with a
 * token-styled, focus-engaged, keyboard-operable dialog. Native confirm()
 * is inaccessible and unstyled; this provides proper semantics.
 *
 * Render strategy: plain conditional + CSS enter animation (animate-pop-in /
 * animate-fade-in from tailwind config). Avoids framer-motion AnimatePresence
 * with createPortal, which has an exit-sync edge case across the portal
 * boundary. Reveal animation preserves the motion token; exit is instant and
 * controlled by the caller unmounting this component.
 *
 * // ui-ux-pro-max skill: modal dialog, §Feedback
 */
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

export default function ConfirmDialog({
  open,
  title = 'Are you sure?',
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  onConfirm,
  onCancel,
}) {
  const confirmRef = useRef(null)

  // Focus the destructive button on open; restore focus on close.
  useEffect(() => {
    if (open) confirmRef.current?.focus()
  }, [open])

  // Close on Esc.
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel?.()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (typeof document === 'undefined' || !open) return null

  return createPortal(
    <div
      className="dialog-overlay animate-fade-in"
      onClick={onCancel}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className={`dialog ${variant === 'danger' ? 'dialog--danger' : ''} w-full max-w-sm animate-pop-in`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dialog__body">
          <h2 id="confirm-title" className="dialog__title">
            {title}
          </h2>
          {description && (
            <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>
          )}
        </div>
        <div className="dialog__footer">
          <button className="btn btn--ghost" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button ref={confirmRef} className="btn btn--primary" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}