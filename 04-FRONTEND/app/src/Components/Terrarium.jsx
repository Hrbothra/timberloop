/**
 * Terrarium — the focus "plant bubble".
 *
 * A large, nearly circular cream/yellow glass-bubble terrarium holding the
 * growing tree. Thick pale-yellow outer rim with a subtle greenish edge, a
 * light warm-yellow interior, and a smooth organic brown soil mound at the
 * bottom. A green progress ring hugs the upper-right circumference and ends
 * in a small green circular marker — the time-left indicator looping around
 * the tree.
 *
 * Pure SVG; size is driven by the `size` prop (viewBox 0 0 200 200).
 */
import { useMemo } from 'react'
import TreeArt from './TreeArt.jsx'
import { getSpecies } from '../State/species.js'

const TAU = Math.PI * 2

/** Point on a circle at (cx,cy), radius r, angle in radians (0 = top, clockwise). */
function polar(cx, cy, r, angle) {
  return {
    x: cx + r * Math.sin(angle),
    y: cy - r * Math.cos(angle),
  }
}

/**
 * SVG path for a clockwise arc (sweep flag = 1) between two angles.
 * Angles measured clockwise from 12 o'clock.
 */
function arcPath(cx, cy, r, a0, a1) {
  const { x: x0, y: y0 } = polar(cx, cy, r, a0)
  const { x: x1, y: y1 } = polar(cx, cy, r, a1)
  const largeArc = a1 - a0 > Math.PI ? 1 : 0
  return `M ${x0.toFixed(3)} ${y0.toFixed(3)} A ${r} ${r} 0 ${largeArc} 1 ${x1.toFixed(3)} ${y1.toFixed(3)}`
}

export default function Terrarium({
  species = 'oak',
  stage = 'bush',
  progress = 0, // 0..1 elapsed focus
  withered = false,
  status = 'idle', // idle | running | paused | completed | failed
  size = 300,
  className = '',
  arboretum = '', // background color token applied to the bubble interior tint
}) {
  const clamped = Math.max(0, Math.min(1, progress))

  // Circumference arc held by the ring: wraps the upper-right, sweeping
  // clockwise from the lower-left "entrance" up over the top to the tree.
  const RING_R = 80
  const RING_CX = 100
  const RING_CY = 98
  const START_ANGLE = Math.PI * 0.22 // ~40° (lower-left)
  const SWEEP = Math.PI * 1.56 // ~281°
  const END_ANGLE = START_ANGLE + SWEEP // lands upper-left, short of a full circle

  const capped = clamped > 0.01 ? clamped : 0
  const endAngle = START_ANGLE + SWEEP * capped
  const end = polar(RING_CX, RING_CY, RING_R, endAngle)
  const startP = polar(RING_CX, RING_CY, RING_R, START_ANGLE)

  const interior = useMemo(() => {
    if (withered) return arboretum === 'dark' ? '#3a3f37' : '#e6e2d8'
    return '#fbf4dd'
  }, [arboretum, withered])

  const rimColor = withered ? '#b8b3a4' : '#ebd9a6'
  const rimEdge = withered ? '#9d9888' : '#c9c27a'

  const statusRing =
    status === 'running' || status === 'completed'
      ? '#42973e'
      : status === 'paused'
        ? '#d08a3c'
        : withered
          ? '#9aa596'
          : '#6aa84f'

  const clipId = `terrarium-clip-${species}-${stage}-${size}`

  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={`${getSpecies(species).name} in its terrarium — ${Math.round(clamped * 100)}% grown`}
      style={{ display: 'block' }}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx={100} cy={98} r={82} />
        </clipPath>
      </defs>

      {/* Interior fill */}
      <circle cx={100} cy={98} r={82} fill={interior} />

      {/* Subtle inner warmth rim */}
      <circle cx={100} cy={98} r={82} fill="none" stroke={rimEdge} strokeWidth="1.5" opacity="0.5" />

      {/* Tree and soil, clipped to the bubble */}
      <g clipPath={`url(#${clipId})`}>
        {/* Sky warmth hint */}
        <ellipse cx={100} cy={38} rx={120} ry={62} fill="#fffbe9" opacity="0.55" />
        {/* Soil mound — smooth organic bowl */}
        <path
          d="M 28 118 Q 52 104 100 104 Q 148 104 172 118 L 172 162 Q 100 178 28 162 Z"
          fill={withered ? '#6a6154' : '#7a5230'}
        />
        <path
          d="M 32 128 Q 54 111 100 110 Q 146 111 168 128 Q 150 138 100 138 Q 50 138 32 128 Z"
          fill={withered ? '#7a7164' : '#8a6238'}
          opacity="0.6"
        />
        {/* The tree sits on the soil line. TreeArt draws into a 100×100
            viewBox whose ground is at y=100, so the group anchors that point
            at the soil surface (y=150) and scales the art up to fill the
            bubble — previously the sapling was rendered below the soil mound
            and was almost entirely clipped. */}
        <g transform="translate(100 132) scale(1.15) translate(-50 -100)">
          <TreeArt
            species={species}
            stage={stage}
            withered={withered}
            className="h-[100px] w-[100px]"
          />
        </g>
      </g>

      {/* Thick pale-yellow glass rim with greenish edge */}
      <circle cx={100} cy={98} r={82} fill="none" stroke={rimColor} strokeWidth="9" opacity="0.9" />
      <circle cx={100} cy={98} r={82} fill="none" stroke={rimEdge} strokeWidth="1.5" />
      <circle cx={100} cy={98} r={77.5} fill="none" stroke={rimEdge} strokeWidth="0.75" opacity="0.6" />

      {/* Track (ghost) for the full arc */}
      <path d={arcPath(RING_CX, RING_CY, RING_R, START_ANGLE, END_ANGLE)} fill="none" stroke={rimEdge} strokeWidth="5" strokeLinecap="round" opacity="0.22" />

      {/* Green progress arc (loops around the tree) */}
      {capped > 0 && (
        <path
          d={arcPath(RING_CX, RING_CY, RING_R, START_ANGLE, endAngle)}
          fill="none"
          stroke={statusRing}
          strokeWidth="5"
          strokeLinecap="round"
          style={{ transition: 'd 0.4s linear' }}
        />
      )}

      {/* Green circular end marker */}
      {capped > 0 && (
        <g>
          <circle cx={end.x} cy={end.y} r="7" fill={statusRing} />
          <circle cx={end.x} cy={end.y} r="3" fill="#ffffff" opacity="0.85" />
        </g>
      )}

      {/* Small green start node at the arc's base */}
      <circle cx={startP.x} cy={startP.y} r="3.4" fill={statusRing} opacity={capped > 0 ? 0.85 : 0.4} />
    </svg>
  )
}

// Expose arc helpers for tests/other components.
export { polar, arcPath, TAU }