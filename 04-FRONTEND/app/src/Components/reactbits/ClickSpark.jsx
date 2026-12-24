/**
 * ClickSpark — lightweight radial burst feedback inspired by React Bits.
 * Triggers crisp botanical spark particles on click without obstructing clicks.
 */
import { useCallback, useRef, useState } from 'react'

const SPARK_COUNT = 8

export default function ClickSpark({
  children,
  sparkColor = 'var(--c-accent-400)',
  className = 'inline-block',
}) {
  const wrapRef = useRef(null)
  const [bursts, setBursts] = useState([])

  const onClick = useCallback((e) => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    const rect = wrapRef.current?.getBoundingClientRect()
    if (!rect) return
    const id = `${Date.now()}-${Math.random()}`
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    setBursts((prev) => [...prev.slice(-3), { id, x, y }])
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id))
    }, 520)
  }, [])

  return (
    <span ref={wrapRef} onClick={onClick} className={`relative ${className}`}>
      {children}
      {bursts.map((burst) => (
        <span
          key={burst.id}
          aria-hidden="true"
          className="pointer-events-none absolute z-50"
          style={{ left: burst.x, top: burst.y }}
        >
          {Array.from({ length: SPARK_COUNT }, (_, i) => {
            const angle = (360 / SPARK_COUNT) * i
            return (
              <span
                key={i}
                className="tl-click-spark"
                style={{
                  backgroundColor: sparkColor,
                  '--spark-angle': `${angle}deg`,
                }}
              />
            )
          })}
        </span>
      ))}
    </span>
  )
}
