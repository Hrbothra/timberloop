/**
 * BlurText — graceful word-by-word blur-to-sharp entrance inspired by
 * React Bits typography transitions.
 */
import { motion } from 'framer-motion'

export default function BlurText({ text, className = '', delay = 0 }) {
  const full = String(text || '')
  const words = full.split(/\s+/).filter(Boolean)
  return (
    <span className={className} aria-label={full}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          aria-hidden="true"
          initial={{ opacity: 0, filter: 'blur(6px)', y: 8 }}
          animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
          transition={{
            duration: 0.42,
            delay: delay + idx * 0.05,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="inline-block mr-[0.26em] last:mr-0"
        >
          {word}
        </motion.span>
      ))}
    </span>
  )
}
