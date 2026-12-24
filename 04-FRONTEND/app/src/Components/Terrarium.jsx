/**
 * Terrarium — the focus page's tree and progress centerpiece.
 *
 * The tree is anchored to a small soil island inside a glass orb. A separate
 * outer track shows elapsed session time, leaving a clear gap between the
 * timer ring and the artwork. Early growth stages are enlarged so the seedling
 * remains visible above the soil instead of disappearing into it.
 */
import { useMemo } from 'react'
import TreeArt from './TreeArt.jsx'
import { getSpecies } from '../State/species.js'

const TAU = Math.PI * 2
const CENTER = 120
const ORB_RADIUS = 92
const RING_RADIUS = 108
const RING_START = Math.PI * 0.22
const RING_SWEEP = Math.PI * 1.56

/** Point on a circle at (cx,cy), angle measured clockwise from 12 o'clock. */
function polar(cx, cy, radius, angle) {
  return { x: cx + radius * Math.sin(angle), y: cy - radius * Math.cos(angle) }
}

/** SVG path for a clockwise arc. */
function arcPath(cx, cy, radius, start, end) {
  const a = polar(cx, cy, radius, start)
  const b = polar(cx, cy, radius, end)
  const largeArc = end - start > Math.PI ? 1 : 0
  return `M ${a.x.toFixed(3)} ${a.y.toFixed(3)} A ${radius} ${radius} 0 ${largeArc} 1 ${b.x.toFixed(3)} ${b.y.toFixed(3)}`
}

const stageScale = (stage) => ({
  sapling: 1.95,
  bush: 1.55,
  shrub: 1.34,
  small: 1.18,
  mature: 1.08,
}[stage] || 1.35)

export default function Terrarium({
  species = 'oak',
  stage = 'bush',
  progress = 0,
  withered = false,
  status = 'idle',
  size = 320,
  className = '',
  arboretum = '',
}) {
  const elapsed = Math.max(0, Math.min(1, progress))
  const endAngle = RING_START + RING_SWEEP * elapsed
  const end = polar(CENTER, CENTER, RING_RADIUS, endAngle)
  const start = polar(CENTER, CENTER, RING_RADIUS, RING_START)
  const scale = stageScale(stage)
  const clipId = `terrarium-clip-${species}-${stage}-${size}-${withered ? 'dry' : 'live'}`

  const palette = useMemo(() => {
    if (withered) return { glass: '#e8e7de', rim: '#bbc0b5', edge: '#7e8c7c', soil: '#766d5e', leaf: '#7c8a72' }
    if (arboretum === 'dark' || /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(arboretum)) {
      return { glass: '#f7f6ec', rim: '#d4e2ba', edge: '#71926c', soil: '#725438', leaf: '#76a75e' }
    }
    return { glass: '#fbf8e9', rim: '#eadfac', edge: '#8ca36b', soil: '#765337', leaf: '#78aa5d' }
  }, [arboretum, withered])

  const ringColor = status === 'paused' ? '#d18a3e' : withered ? '#9a9c87' : '#3e9250'

  return (
    <svg
      viewBox="0 0 240 240"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={`${getSpecies(species).name} in its terrarium — ${Math.round(elapsed * 100)}% of focus time elapsed`}
      style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx={CENTER} cy={CENTER} r={ORB_RADIUS - 2} />
        </clipPath>
        <radialGradient id={`${clipId}-sky`} cx="42%" cy="24%" r="84%">
          <stop offset="0%" stopColor={palette.glass} />
          <stop offset="72%" stopColor="#f1efd9" />
          <stop offset="100%" stopColor="#dde8d2" />
        </radialGradient>
        <linearGradient id={`${clipId}-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.88" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.52" />
        </linearGradient>
        <linearGradient id={`${clipId}-soil`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={withered ? '#968b77' : '#9a7149'} />
          <stop offset="100%" stopColor={palette.soil} />
        </linearGradient>
      </defs>

      {/* Soft shadow separates the orb from any chosen session background. */}
      <ellipse cx={CENTER} cy="229" rx="69" ry="7" fill="#314533" opacity="0.13" />

      {/* Orb interior and planted landscape. */}
      <circle cx={CENTER} cy={CENTER} r={ORB_RADIUS} fill={`url(#${clipId}-sky)`} />
      <g clipPath={`url(#${clipId})`}>
        <ellipse cx="89" cy="67" rx="83" ry="41" fill="#ffffff" opacity="0.22" />
        <circle cx="178" cy="72" r="19" fill="#fff6cb" opacity="0.52" />

        {/* Rolling back bank gives the canopy a soft natural backdrop. */}
        <path d="M 27 159 C 51 142 75 148 96 153 C 123 159 151 140 177 149 C 191 154 202 158 213 166 L 213 221 L 27 221 Z" fill={withered ? '#c6c4b7' : '#c9d9b4'} />
        <path d="M 31 169 C 56 155 78 160 99 164 C 130 170 155 153 181 161 C 195 165 204 171 211 176 L 211 222 L 31 222 Z" fill={withered ? '#b0ae9e' : '#a6c58c'} opacity="0.82" />

        {/* Soil mound and the narrow green lip above it. */}
        <path d="M 28 177 C 52 163 79 160 103 164 C 132 168 158 158 183 165 C 196 169 207 174 213 180 L 213 222 L 28 222 Z" fill={`url(#${clipId}-soil)`} />
        <path d="M 34 177 C 60 166 83 166 105 169 C 136 173 160 164 184 171 C 195 174 203 178 208 182" fill="none" stroke={palette.leaf} strokeWidth="4" strokeLinecap="round" opacity="0.9" />

        {/* TreeArt's baseline is y=96.5. Scale each stage around that point so
            the roots stay planted while the smallest crown clears the mound.
            Explicit SVG user-unit width/height prevent nested <svg> offset bugs. */}
        <g transform={`translate(${CENTER} 174) scale(${scale}) translate(-50 -96.5)`}>
          <TreeArt species={species} stage={stage} withered={withered} x={0} y={0} width={100} height={100} />
        </g>

        {/* A few quiet grasses make the planting line read clearly. */}
        <g fill="none" stroke={withered ? '#8d8c7b' : '#537d4c'} strokeWidth="1.5" strokeLinecap="round" opacity="0.8">
          <path d="M 67 172 Q 63 164 59 161 M 70 172 Q 71 164 75 160" />
          <path d="M 171 171 Q 168 164 164 161 M 175 172 Q 178 165 182 162" />
        </g>
        <ellipse cx="120" cy="179" rx="31" ry="5.5" fill="#3c2d21" opacity="0.22" />

        {/* Glass reflections sit above the scene, but stay away from the tree. */}
        <path d="M 58 59 C 48 76 45 98 49 117" fill="none" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.36" />
        <path d="M 190 135 C 193 148 188 160 181 168" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.25" />
      </g>

      {/* Layered clear-glass rim. */}
      <circle cx={CENTER} cy={CENTER} r={ORB_RADIUS} fill="none" stroke={palette.rim} strokeWidth="8" opacity="0.9" />
      <circle cx={CENTER} cy={CENTER} r={ORB_RADIUS - 4} fill="none" stroke={palette.edge} strokeWidth="1.5" opacity="0.7" />
      <circle cx={CENTER} cy={CENTER} r={ORB_RADIUS + 4} fill="none" stroke="#ffffff" strokeWidth="1.5" opacity="0.66" />

      {/* Timer track sits outside the glass so it never obscures the plant. */}
      <path d={arcPath(CENTER, CENTER, RING_RADIUS, RING_START, RING_START + RING_SWEEP)} fill="none" stroke={palette.edge} strokeWidth="4" strokeLinecap="round" opacity="0.26" />
      {elapsed > 0 && <path d={arcPath(CENTER, CENTER, RING_RADIUS, RING_START, endAngle)} fill="none" stroke={ringColor} strokeWidth="4.5" strokeLinecap="round" />}
      <circle cx={start.x} cy={start.y} r="3.2" fill={ringColor} opacity={elapsed > 0 ? 0.9 : 0.5} />
      {elapsed > 0 && (
        <g>
          <circle cx={end.x} cy={end.y} r="7" fill={ringColor} />
          <circle cx={end.x} cy={end.y} r="2.7" fill="#ffffff" opacity="0.95" />
        </g>
      )}
    </svg>
  )
}

export { polar, arcPath, TAU }
