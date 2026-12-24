/**
 * TreeArt — stylized vector tree rendered from deterministic procedural geometry.
 *
 * Rendering only: all shapes, colours, proportions and seeded variation come
 * from `buildTreeGeometry()` in State/treeGeometry.js, which reads the shared
 * species parameters in State/species.js. Same species + stage + seed always
 * produces the same tree. `seed` is optional; without it a species renders its
 * canonical catalog shape.
 */
import { useMemo } from 'react'
import { speciesVisual, SPECIES } from '../State/species.js'
import { buildTreeGeometry, STAGE } from '../State/treeGeometry.js'

function renderAccent(a, i) {
  if (a.stroke) {
    return (
      <path
        key={`a${i}`}
        d={a.d}
        fill="none"
        stroke={a.stroke}
        strokeWidth={a.width}
        strokeLinecap="round"
        opacity={a.opacity}
      />
    )
  }
  if (a.d) return <path key={`a${i}`} d={a.d} fill={a.fill} opacity={a.opacity} />
  if (a.rx !== undefined) {
    return <ellipse key={`a${i}`} cx={a.cx} cy={a.cy} rx={a.rx} ry={a.ry} fill={a.fill} opacity={a.opacity} />
  }
  return <circle key={`a${i}`} cx={a.cx} cy={a.cy} r={a.r} fill={a.fill} opacity={a.opacity} />
}

export default function TreeArt({
  species = 'oak',
  stage = 'mature',
  withered = false,
  seed,
  className = '',
  label,
  x,
  y,
  width,
  height,
}) {
  const geom = useMemo(
    () => buildTreeGeometry({ species, stage, withered, seed }),
    [species, stage, withered, seed],
  )
  const aria = label || `${geom.name} — ${geom.stage} stage`

  return (
    <svg
      x={x}
      y={y}
      width={width}
      height={height}
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label={aria}
    >
      {geom.ground.map((g, i) => (
        <ellipse key={`g${i}`} cx={g.cx} cy={g.cy} rx={g.rx} ry={g.ry} fill={g.fill} opacity={g.opacity} />
      ))}
      {geom.backShapes.map((p, i) => (
        <path key={`b${i}`} d={p.d} fill={p.fill} opacity={p.opacity} />
      ))}
      {geom.trunkShapes.map((p, i) => (
        <path key={`t${i}`} d={p.d} fill={p.fill} opacity={p.opacity} />
      ))}
      {geom.trunkLines.map((l, i) => (
        <path
          key={`tl${i}`}
          d={l.d}
          fill="none"
          stroke={l.stroke}
          strokeWidth={l.width}
          strokeLinecap="round"
          opacity={l.opacity}
        />
      ))}
      {geom.branches.map((p, i) => (
        <path key={`br${i}`} d={p.d} fill={p.fill} opacity={p.opacity} />
      ))}
      {geom.strokes.map((l, i) => (
        <path
          key={`s${i}`}
          d={l.d}
          fill="none"
          stroke={l.stroke}
          strokeWidth={l.width}
          strokeLinecap="round"
          opacity={l.opacity}
        />
      ))}
      {geom.foliage.map((p, i) => (
        <path key={`f${i}`} d={p.d} fill={p.fill} opacity={p.opacity} />
      ))}
      {geom.accents.map(renderAccent)}
    </svg>
  )
}

// Re-export species metadata so renderers/consumers share one source.
export { SPECIES as TREE_SPECIES, STAGE as TREE_STAGE, speciesVisual as TREE_VISUAL }
