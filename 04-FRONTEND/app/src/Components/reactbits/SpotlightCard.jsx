/**
 * SpotlightCard — cursor-tracking radial luminance card inspired by React Bits
 * and BoardUI dashboard cards. Uses GPU-friendly CSS custom properties so no
 * React re-renders occur on mouse move.
 */
import { useCallback, useRef } from 'react'
import { cn } from '../../Utils/cn.js'

export default function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(115, 160, 98, 0.16)',
  ...props
}) {
  const ref = useRef(null)

  const handleMove = useCallback((e) => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`)
    el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`)
    el.style.setProperty('--spot-opacity', '1')
  }, [])

  const handleLeave = useCallback(() => {
    ref.current?.style.setProperty('--spot-opacity', '0')
  }, [])

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={cn('tl-spotlight-card', className)}
      style={{ '--spot-color': spotlightColor }}
      {...props}
    >
      <span className="tl-spotlight-card__glow" aria-hidden="true" />
      <div className="relative z-[1]">{children}</div>
    </div>
  )
}
