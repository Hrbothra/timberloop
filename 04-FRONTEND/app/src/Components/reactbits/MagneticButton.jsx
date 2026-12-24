/**
 * MagneticButton — tactile spring-magnetic button wrapper inspired by
 * Watermelon UI and React Bits micro-interactions.
 */
import { useRef } from 'react'
import { motion, useMotionValue, useSpring } from 'framer-motion'

export default function MagneticButton({
  children,
  strength = 0.22,
  className = 'inline-flex',
}) {
  const ref = useRef(null)
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const x = useSpring(rawX, { stiffness: 320, damping: 22, mass: 0.4 })
  const y = useSpring(rawY, { stiffness: 320, damping: 22, mass: 0.4 })

  const handleMove = (e) => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    rawX.set((e.clientX - (rect.left + rect.width / 2)) * strength)
    rawY.set((e.clientY - (rect.top + rect.height / 2)) * strength)
  }

  const reset = () => {
    rawX.set(0)
    rawY.set(0)
  }

  return (
    <motion.span
      ref={ref}
      style={{ x, y }}
      onMouseMove={handleMove}
      onMouseLeave={reset}
      whileTap={{ scale: 0.96 }}
      className={className}
    >
      {children}
    </motion.span>
  )
}
