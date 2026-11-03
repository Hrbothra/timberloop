import { Component, Suspense, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { SPECIES_CATALOG } from '../State/forestStore.js'
import { speciesVisual } from '../State/species.js'
import { detectPerfTier } from '../Utils/perf.js'
import TreeArt from './TreeArt.jsx'

// ── Deterministic variation ──────────────────────────────────────────────
function hash01(seed) {
  let v = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b)
  v ^= v >>> 13
  v = Math.imul(v, 0xc2b2ae35)
  v ^= v >>> 16
  return (v >>> 0) / 4294967296
}
function rand(seed, lo, hi) {
  return lo + (hi - lo) * hash01(seed)
}

// ── Shared geometry (allocated once, never per render) ───────────────────
const TRUNK_GEO = new THREE.CylinderGeometry(0.045, 0.085, 1, 6, 1)
const CANOPY_GEO = new THREE.IcosahedronGeometry(1, 0)
const RING_GEO = new THREE.RingGeometry(0.42, 0.48, 24)
const RING_MAT = new THREE.MeshBasicMaterial({
  color: '#e8b7d4',
  side: THREE.DoubleSide,
  opacity: 0.55,
  transparent: true,
})
const GROUND_GEO = new THREE.CircleGeometry(14, 28)

// Stage → trunk height + canopy radius + blob count. Stages grow, never scale
// the whole group, so the root stays anchored at the soil.
const STAGE = {
  sapling: { h: 0.34, r: 0.16, blobs: 1 },
  bush: { h: 0.58, r: 0.24, blobs: 2 },
  shrub: { h: 0.92, r: 0.32, blobs: 3 },
  small: { h: 1.4, r: 0.42, blobs: 4 },
  mature: { h: 2.05, r: 0.6, blobs: 5 },
}

// ── Environment palette ──────────────────────────────────────────────────
const THEME = {
  sky: '#bcd8c2',
  fog: '#9fd3b5',
  ground: '#2f6b42',
  ambient: 0.9,
  directional: 2.0,
}

// ── Scenery positions (module scope: computed once, not per render) ──────
const FIREFLIES = Array.from({ length: 4 }, (_, i) => ({
  base: { x: rand(i * 7 + 3, -4, 4), y: rand(i * 11 + 5, 1.2, 3.2), z: rand(i * 13 + 7, -3.5, 3.5) },
  offset: rand(i * 17 + 9, 0, 9),
}))
const BUTTERFLIES = Array.from({ length: 3 }, (_, i) => ({
  base: { x: rand(i * 5 + 11, -2.5, 2.5), y: rand(i * 9 + 13, 1.4, 2.6), z: rand(i * 3 + 17, -1.8, 1.8) },
  offset: rand(i * 19 + 21, 0, 20),
}))

// ── Firefly — slow orbit with a soft pulse ───────────────────────────────
function Firefly({ base, offset }) {
  const ref = useRef(null)
  const matRef = useRef(null)
  useFrame(({ clock }) => {
    if (!ref.current || !matRef.current) return
    const t = clock.elapsedTime + offset
    const orbit = t * 0.3
    const wobble = Math.sin(orbit * 2 + offset) * 0.15
    ref.current.position.set(
      base.x + Math.cos(orbit) * 0.5 + wobble,
      base.y + Math.sin(orbit * 0.7) * 0.15,
      base.z + Math.sin(orbit * 1.1 + offset) * 0.5 - wobble,
    )
    matRef.current.opacity = 0.15 + 0.85 * (0.5 + Math.cos(t * 1.3) * 0.5) * 0.5
  })
  return (
    <mesh ref={ref} position={[base.x, base.y, base.z]}>
      <sphereGeometry args={[0.02, 6, 6]} />
      <meshBasicMaterial ref={matRef} color="#c9f882" transparent opacity={0} />
    </mesh>
  )
}

// ── Butterfly — figure-eight flight with varied wing beats ───────────────
function Butterfly({ base, offset }) {
  const group = useRef(null)
  const left = useRef(null)
  const right = useRef(null)
  useFrame(({ clock }) => {
    if (!group.current || !left.current || !right.current) return
    const t = clock.elapsedTime + offset
    const path = t * 0.18
    group.current.position.set(
      base.x + Math.sin(path) * Math.cos(path * 0.5) * 2.4,
      base.y + Math.sin(path * 0.6) * 0.25 + 0.2,
      base.z + Math.sin(path * 0.7) * Math.cos(path * 0.4) * 1.4,
    )
    const beat = Math.sin(t * 8.3 + offset) * 0.9 + 0.1
    group.current.rotation.y = t * 0.21 + Math.PI / 2 + beat * 0.15
    left.current.rotation.z = beat * 0.5
    right.current.rotation.z = -beat * 0.5
  })
  return (
    <group ref={group} position={[base.x, base.y, base.z]}>
      <mesh ref={left} rotation-y={-0.5}>
        <planeGeometry args={[0.09, 0.06]} />
        <meshBasicMaterial color="#e8b7d4" side={THREE.DoubleSide} transparent opacity={0.9} />
      </mesh>
      <mesh ref={right} rotation-y={0.5}>
        <planeGeometry args={[0.09, 0.06]} />
        <meshBasicMaterial color="#e8b7d4" side={THREE.DoubleSide} transparent opacity={0.9} />
      </mesh>
    </group>
  )
}

// ── Tree — procedural, species-tinted, stage-driven ─────────────────────
// No GLB dependency: only the oak asset ships, so using useGLTF for every
// species would suspend forever (404) and crash the scene. Geometry is shared
// at module scope; only materials differ per species and R3F disposes them on
// unmount. `memo` prevents re-rendering every tree when one is selected.
const Tree = memo(function Tree({ tree, onClick, onHover, selected, quality }) {
  const vis = useMemo(() => speciesVisual(tree.speciesId), [tree.speciesId])
  const stage = STAGE[tree.stage] || STAGE.small
  const seed = Number(tree.seed) || 1
  const segments = quality === 'low' ? 5 : 7

  // Deterministic canopy blobs: same seed always gives the same silhouette.
  const blobs = useMemo(() => {
    const count = quality === 'low' ? Math.min(3, stage.blobs) : stage.blobs
    return Array.from({ length: count }, (_, i) => {
      const spread = stage.r * (i === 0 ? 0 : 1.05)
      return {
        x: rand(seed + i * 31, -spread, spread),
        y: stage.h + stage.r * 0.45 + rand(seed + i * 53, -0.12, 0.2),
        z: rand(seed + i * 71, -spread, spread),
        s: stage.r * (i === 0 ? 1 : rand(seed + i * 97, 0.55, 0.85)),
        tone: i % 2 === 0 ? vis.foliage.base : vis.foliage.hl,
      }
    })
  }, [seed, stage.h, stage.r, stage.blobs, vis.foliage.base, vis.foliage.hl, quality])

  const trunkH = stage.h
  return (
    <group
      position={tree.position || [0, 0, 0]}
      rotation-y={Number(tree.rotationY) || 0}
      scale={Number.isFinite(Number(tree.scale)) ? Number(tree.scale) : 1}
      onClick={(e) => {
        e.stopPropagation()
        onClick?.(tree.id)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        onHover?.(tree.id)
      }}
    >
      {/* Trunk */}
      <mesh
        geometry={TRUNK_GEO}
        position={[0, trunkH / 2, 0]}
        scale={[1 + (segments - 5) * 0.08, trunkH, 1 + (segments - 5) * 0.08]}
        castShadow={quality !== 'low'}
      >
        <meshStandardMaterial color={vis.trunk.base} roughness={0.95} />
      </mesh>

      {/* Canopy clusters — individual blobs, never one giant sphere */}
      {blobs.map((b, i) => (
        <mesh key={i} geometry={CANOPY_GEO} position={[b.x, b.y, b.z]} scale={[b.s, b.s * 0.82, b.s]} castShadow={quality !== 'low'}>
          <meshStandardMaterial color={b.tone} roughness={0.85} />
        </mesh>
      ))}

      {/* Selection marker sits at ground level, never moves the tree */}
      {selected && (
        <mesh geometry={RING_GEO} material={RING_MAT} rotation-x={-Math.PI / 2} position={[0, 0.02, 0]} />
      )}
    </group>
  )
})

// ── Ground ───────────────────────────────────────────────────────────────
function Ground({ quality }) {
  return (
    <mesh geometry={GROUND_GEO} rotation-x={-Math.PI / 2} receiveShadow={quality !== 'low'}>
      <meshStandardMaterial color={THEME.ground} roughness={1} />
    </mesh>
  )
}

// ── Scene ────────────────────────────────────────────────────────────────
function World({ trees, selectedId, onSelect, onHover, quality }) {
  const selectedTree = useMemo(
    () => (selectedId ? trees.find((t) => t.id === selectedId) || null : null),
    [trees, selectedId],
  )

  return (
    <>
      <color attach="background" args={[THEME.sky]} />
      <fog attach="fog" args={[THEME.fog, 7, 30]} />
      <ambientLight intensity={THEME.ambient} />
      <hemisphereLight args={[THEME.sky, THEME.ground, 0.55]} />
      <directionalLight
        position={[5, 10, 6]}
        intensity={THEME.directional}
        castShadow={quality !== 'low'}
        shadow-mapSize={quality === 'medium' ? [512, 512] : [1024, 1024]}
        shadow-bias={-0.0002}
        shadow-radius={3}
      />
      <Ground quality={quality} />

      {quality !== 'low' && FIREFLIES.map((f, i) => <Firefly key={i} base={f.base} offset={f.offset} />)}
      {quality !== 'low' && BUTTERFLIES.map((b, i) => <Butterfly key={i} base={b.base} offset={b.offset} />)}

      {trees.map((t) => (
        <Tree
          key={t.id}
          tree={t}
          onClick={onSelect}
          onHover={onHover}
          selected={selectedTree?.id === t.id}
          quality={quality}
        />
      ))}
    </>
  )
}

// ── Canvas error boundary ────────────────────────────────────────────────
// WebGL can fail (driver blocklist, context lost, low memory). Instead of a
// white screen the forest degrades to the 2D vector renderer.
class CanvasBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    console.error('[Forest3D] 3D scene failed, falling back to 2D:', error)
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function Forest2DFallback({ trees, onSelect }) {
  return (
    <div className="grid h-full w-full grid-cols-3 gap-2 overflow-auto bg-[#bcd8c2] p-4 sm:grid-cols-5">
      {trees.length === 0 ? (
        <p className="col-span-full self-center text-center text-sm text-ink">Your forest is waiting.</p>
      ) : (
        trees.map((t) => (
          <button key={t.id} type="button" onClick={() => onSelect?.(t.id)} className="flex items-end justify-center rounded-lg2 p-1">
            <TreeArt species={t.speciesId} stage={t.stage} className="h-16 w-16" />
          </button>
        ))
      )}
    </div>
  )
}

// ── Main component ───────────────────────────────────────────────────────
export default function Forest3D({ trees = [], selectedId, onSelect, onHover }) {
  const quality = useMemo(() => detectPerfTier(), [])
  const dpr = quality === 'low' ? [1, 1] : quality === 'medium' ? [1, 1.4] : [1, 1.8]
  const canvasRef = useRef(null)
  const [paused, setPaused] = useState(false)

  // ── Pause render loop when tab hidden ──
  useEffect(() => {
    const onVisibilityChange = () => setPaused(document.visibilityState === 'hidden')
    window.addEventListener('visibilitychange', onVisibilityChange)
    return () => window.removeEventListener('visibilitychange', onVisibilityChange)
  }, [])

  // ── Reset camera to default framing ──
  const resetCamera = useCallback(() => {
    if (canvasRef.current) {
      canvasRef.current.getCamera().position.set(6.2, 5, 7.4)
      canvasRef.current.getCamera().lookAt(0, 1.2, 0)
    }
  }, [])

  return (
    <div className="relative h-[52vh] min-h-[340px] w-full overflow-hidden rounded-lg2 border border-line bg-[#bcd8c2]">
      {/* Reset view affordance */}
      <button
        type="button"
        onClick={resetCamera}
        className="absolute top-3 right-3 z-10 btn-icon h-9 w-9 p-0"
        aria-label="Reset forest view"
        title="Reset view"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M1 4l3 3m0 0l3-3m-3 3l-3 3m12-3l-3 3m0 0l-3-3m3 3l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <CanvasBoundary fallback={<Forest2DFallback trees={trees} onSelect={onSelect} />}>
        <Canvas
          ref={canvasRef}
          dpr={dpr}
          shadows={quality !== 'low'}
          camera={{ position: [6.2, 5, 7.4], fov: 40 }}
          gl={{
            antialias: quality !== 'low',
            powerPreference: quality === 'low' ? 'low-power' : 'high-performance',
            alpha: false,
            stencil: false,
          }}
        >
          <Suspense fallback={null}>
            <World trees={trees} selectedId={selectedId} onSelect={onSelect} onHover={onHover} quality={quality} />
            <OrbitControls
              makeDefault
              enableDamping
              dampingFactor={0.08}
              minDistance={4}
              maxDistance={20}
              target={[0, 1.2, 0]}
              enablePan
              // Pause controls when tab hidden
              enabled={!paused}
            />
          </Suspense>
        </Canvas>
      </CanvasBoundary>
    </div>
  )
}

let OAK = SPECIES_CATALOG[0]?.asset
export { OAK }
