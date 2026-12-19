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
const CONE_GEO = new THREE.ConeGeometry(1, 1, 8)
const BRANCH_GEO = new THREE.CylinderGeometry(0.028, 0.05, 1, 5, 1)

// Stage → trunk height + canopy radius + blob count. Stages grow, never scale
// the whole group, so the root stays anchored at the soil.
const STAGE = {
  sapling: { h: 0.34, r: 0.16, blobs: 1 },
  bush: { h: 0.58, r: 0.24, blobs: 2 },
  shrub: { h: 0.92, r: 0.32, blobs: 3 },
  small: { h: 1.4, r: 0.42, blobs: 4 },
  mature: { h: 2.05, r: 0.6, blobs: 5 },
}

const CAMERA_DIRECTION = (() => {
  const length = Math.hypot(6.2, 3.8, 7.4)
  return [6.2 / length, 3.8 / length, 7.4 / length]
})()

function fitCameraToForest(trees, aspect) {
  if (!trees.length) {
    return { target: [0, 1.2, 0], position: [6.2, 5, 7.4], distance: Math.hypot(6.2, 3.8, 7.4), maxDistance: 20 }
  }

  const placed = trees.map((tree) => {
    const position = Array.isArray(tree.position) ? tree.position : [0, 0, 0]
    return {
      x: Number.isFinite(Number(position[0])) ? Number(position[0]) : 0,
      y: Number.isFinite(Number(position[1])) ? Number(position[1]) : 0,
      z: Number.isFinite(Number(position[2])) ? Number(position[2]) : 0,
      scale: Number.isFinite(Number(tree.scale)) ? Number(tree.scale) : 1,
      stage: STAGE[tree.stage] || STAGE.small,
    }
  })
  const minX = Math.min(...placed.map((tree) => tree.x))
  const maxX = Math.max(...placed.map((tree) => tree.x))
  const minZ = Math.min(...placed.map((tree) => tree.z))
  const maxZ = Math.max(...placed.map((tree) => tree.z))
  const centerX = (minX + maxX) / 2
  const centerZ = (minZ + maxZ) / 2
  const canopyRadius = Math.max(...placed.map((tree) => tree.stage.r * tree.scale * 1.7)) + 0.5
  const maxHeight = Math.max(...placed.map((tree) => tree.y + (tree.stage.h + tree.stage.r * 1.45) * tree.scale))
  const halfX = (maxX - minX) / 2 + canopyRadius
  const halfZ = (maxZ - minZ) / 2 + canopyRadius
  const targetY = Math.max(1.2, maxHeight * 0.42)
  const halfY = Math.max(targetY, maxHeight - targetY)
  const [dx, dy, dz] = CAMERA_DIRECTION
  const horizontalLength = Math.hypot(dx, dz)
  const right = [dz / horizontalLength, 0, -dx / horizontalLength]
  const up = [-dx * dy / horizontalLength, horizontalLength, -dz * dy / horizontalLength]
  const extentDepth = Math.abs(dx) * halfX + Math.abs(dy) * halfY + Math.abs(dz) * halfZ
  const extentWidth = Math.abs(right[0]) * halfX + Math.abs(right[1]) * halfY + Math.abs(right[2]) * halfZ
  const extentHeight = Math.abs(up[0]) * halfX + Math.abs(up[1]) * halfY + Math.abs(up[2]) * halfZ
  const verticalHalfFov = 20 * Math.PI / 180
  const horizontalHalfFov = Math.atan(Math.tan(verticalHalfFov) * Math.max(aspect, 0.4))
  const fitDistance = extentDepth + Math.max(extentWidth / Math.tan(horizontalHalfFov), extentHeight / Math.tan(verticalHalfFov)) + 1
  const distance = Math.max(Math.hypot(6.2, 3.8, 7.4), fitDistance * 0.72)
  const target = [centerX, targetY, centerZ]
  return {
    target,
    distance,
    position: [centerX + dx * distance, targetY + dy * distance, centerZ + dz * distance],
    maxDistance: Math.max(20, distance * 1.4),
  }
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
  // A tree that didn't take root (abandoned session) is withered — desaturated
  // foliage and a dead trunk, so it reads as distinct from living trees.
  const withered = tree.alive === false
  const vis = useMemo(() => speciesVisual(tree.speciesId, { withered }), [tree.speciesId, withered])
  const detail = vis.detail
  const stage = STAGE[tree.stage] || STAGE.small
  const seed = Number(tree.seed) || 1
  const segments = quality === 'low' ? 5 : 7
  const isConifer = detail.leaf.shape === 'needle'
  const isFrond = detail.leaf.shape === 'frond'

  // Deterministic canopy blobs: same seed always gives the same silhouette.
  const blobs = useMemo(() => {
    const count = quality === 'low' ? Math.min(3, stage.blobs) : stage.blobs
    return Array.from({ length: count }, (_, i) => {
      const spread = stage.r * (i === 0 ? 0 : 1.05)
      const tone = detail.leaf.density === 'dense' && i % 3 === 2 ? detail.leaf.accent : i % 2 === 0 ? vis.foliage.base : vis.foliage.hl
      return {
        x: rand(seed + i * 31, -spread, spread),
        y: stage.h + stage.r * 0.45 + rand(seed + i * 53, -0.12, 0.2),
        z: rand(seed + i * 71, -spread, spread),
        s: stage.r * (i === 0 ? 1 : rand(seed + i * 97, 0.55, 0.85)),
        tone,
      }
    })
  }, [seed, stage.h, stage.r, stage.blobs, vis.foliage.base, vis.foliage.hl, detail.leaf.density, detail.leaf.accent, quality])

  // Conifers get stacked cone tiers instead of round blobs.
  const tiers = useMemo(() => {
    if (!isConifer) return []
    const count = Math.max(2, Math.min(5, quality === 'low' ? 3 : stage.blobs))
    return Array.from({ length: count }, (_, i) => {
      const t = count > 1 ? i / (count - 1) : 0
      const s = stage.r * (1.1 - t * 0.55)
      return {
        y: stage.h * 0.5 + t * stage.h * 0.5 + s * 0.9,
        s,
        tone: i % 2 ? vis.foliage.hl : vis.foliage.base,
      }
    })
  }, [isConifer, stage.h, stage.r, stage.blobs, vis.foliage.hl, vis.foliage.base, quality])

  // Branch skeleton: habit-aware count/angle, skipped on low quality.
  const branches = useMemo(() => {
    if (quality === 'low') return []
    const count = Math.min(6, detail.branches.tiers + (stage.blobs >= 4 ? 1 : 0))
    const spread = detail.branches.spread * stage.r * 1.3
    const elevation = Math.max(0.25, (detail.branches.angleDeg * Math.PI) / 180 * 0.75)
    return Array.from({ length: count }, (_, i) => {
      const t = count > 1 ? i / (count - 1) : 0
      const angle = (i / count) * Math.PI * 2 + (seed % 7)
      const len = spread * (detail.branches.habit === 'tiered' ? 1.05 - t * 0.5 : 0.72 + t * 0.35)
      return {
        y: stage.h * (0.42 + t * 0.38),
        angle,
        tilt: elevation + (detail.branches.habit === 'pendulous' ? -0.35 : 0.1),
        len,
        tone: i % 2 ? vis.trunk.dark : vis.trunk.base,
      }
    })
  }, [detail.branches, stage.h, stage.r, stage.blobs, vis.trunk.base, vis.trunk.dark, seed, quality])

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
      {/* Trunk — thickness follows bark.thickness; smooth bark is glossier */}
      <mesh
        geometry={TRUNK_GEO}
        position={[0, trunkH / 2, 0]}
        scale={[1 + (segments - 5) * 0.08, trunkH, 1 + (segments - 5) * 0.08]}
        castShadow={quality !== 'low'}
      >
        <meshStandardMaterial
          color={vis.trunk.base}
          roughness={detail.bark.texture === 'smooth' || detail.bark.texture === 'peeling' ? 0.62 : 0.95}
        />
      </mesh>

      {/* Branches radiating from the trunk */}
      {branches.map((b, i) => (
        <group key={`br-${i}`} position={[0, b.y, 0]} rotation-y={-b.angle}>
          <mesh
            geometry={BRANCH_GEO}
            position={[Math.cos(b.tilt) * b.len * 0.5, Math.sin(b.tilt) * b.len * 0.5, 0]}
            rotation-z={Math.PI / 2 - b.tilt}
            scale={[stage.r * 1.6, b.len, stage.r * 1.6]}
          >
            <meshStandardMaterial color={b.tone} roughness={0.95} />
          </mesh>
        </group>
      ))}

      {/* Conifer tiers */}
      {tiers.map((t, i) => (
        <mesh key={`tier-${i}`} geometry={CONE_GEO} position={[0, t.y, 0]} rotation-y={i * 0.6} scale={[t.s, t.s * 2.1, t.s]} castShadow={quality !== 'low'}>
          <meshStandardMaterial color={t.tone} roughness={0.85} />
        </mesh>
      ))}

      {/* Broadleaf / frond canopy blobs — palm-like trees flatten wide */}
      {!isConifer && blobs.map((b, i) => (
        <mesh
          key={i}
          geometry={CANOPY_GEO}
          position={[b.x, b.y, b.z]}
          scale={isFrond ? [b.s * 1.5, b.s * 0.32, b.s * 0.72] : [b.s, b.s * 0.82, b.s]}
          castShadow={quality !== 'low'}
        >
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
function World({ trees, selectedId, onHover, quality, motionEnabled, onSelectWithCameraReset }) {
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

      {motionEnabled && quality !== 'low' && FIREFLIES.map((f, i) => <Firefly key={i} base={f.base} offset={f.offset} />)}
      {motionEnabled && quality !== 'low' && BUTTERFLIES.map((b, i) => <Butterfly key={i} base={b.base} offset={b.offset} />)}

      {trees.map((t) => (
        <Tree
          key={t.id}
          tree={t}
          onClick={onSelectWithCameraReset}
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
    this.props.onFailure?.(error)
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
            <TreeArt species={t.speciesId} stage={t.stage} withered={t.alive === false} className="h-16 w-16" />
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
  const controlsRef = useRef(null)
  const containerRef = useRef(null)
  const contextCleanupRef = useRef(() => {})
  const [tabVisible, setTabVisible] = useState(() => typeof document === 'undefined' || document.visibilityState !== 'hidden')
  const [canvasInView, setCanvasInView] = useState(true)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)
  const [canvasReady, setCanvasReady] = useState(false)
  const [contextLost, setContextLost] = useState(false)
  const [canvasAspect, setCanvasAspect] = useState(1.6)
  const paused = !tabVisible || !canvasInView
  const cameraFrame = useMemo(() => fitCameraToForest(trees, canvasAspect), [trees, canvasAspect])

  // ── Pause rendering while the tab is hidden or the scene is off-screen ──
  useEffect(() => {
    const onVisibilityChange = () => setTabVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', onVisibilityChange)
    onVisibilityChange()
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined
    const cleanups = []
    if (typeof window.IntersectionObserver !== 'undefined') {
      const intersectionObserver = new window.IntersectionObserver(([entry]) => setCanvasInView(entry.isIntersecting), { threshold: 0 })
      intersectionObserver.observe(container)
      cleanups.push(() => intersectionObserver.disconnect())
    }
    if (typeof window.ResizeObserver !== 'undefined') {
      const resizeObserver = new window.ResizeObserver(([entry]) => {
        const { width, height } = entry.contentRect
        if (height > 0) {
          const nextAspect = width / height
          setCanvasAspect((current) => Math.abs(current - nextAspect) > 0.01 ? nextAspect : current)
        }
      })
      resizeObserver.observe(container)
      cleanups.push(() => resizeObserver.disconnect())
    }
    return () => cleanups.forEach((cleanup) => cleanup())
  }, [])

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updateMotionPreference = () => setPrefersReducedMotion(motionQuery.matches)
    updateMotionPreference()
    motionQuery.addEventListener?.('change', updateMotionPreference)
    return () => motionQuery.removeEventListener?.('change', updateMotionPreference)
  }, [])

  useEffect(() => () => contextCleanupRef.current(), [])

  useEffect(() => {
    if (!canvasReady) return undefined
    const frameId = window.requestAnimationFrame(() => {
      const camera = canvasRef.current?.camera
      const controls = controlsRef.current
      if (!camera || !controls) return
      camera.position.set(...cameraFrame.position)
      controls.target.set(...cameraFrame.target)
      controls.maxDistance = cameraFrame.maxDistance
      controls.update()
    })
    return () => window.cancelAnimationFrame(frameId)
  }, [cameraFrame, canvasReady])

  const handleCanvasCreated = useCallback(({ gl }) => {
    setCanvasReady(true)
    setContextLost(false)
    const canvas = gl.domElement
    const onContextLost = (event) => {
      event.preventDefault()
      setContextLost(true)
      setCanvasReady(false)
    }
    const onContextRestored = () => {
      setContextLost(false)
      setCanvasReady(true)
    }
    canvas.addEventListener('webglcontextlost', onContextLost)
    canvas.addEventListener('webglcontextrestored', onContextRestored)
    contextCleanupRef.current = () => {
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
    }
  }, [])

  // ── Reset camera to default framing ──
  const resetCamera = useCallback(() => {
    if (canvasRef.current) {
      const camera = canvasRef.current.camera
      camera.position.set(...cameraFrame.position)
      camera.lookAt(...cameraFrame.target)
      const controls = controlsRef.current
      if (controls) {
        controls.target.set(...cameraFrame.target)
        controls.maxDistance = cameraFrame.maxDistance
        controls.update()
      }
    }
  }, [cameraFrame])

  return (
    <div ref={containerRef} role="region" aria-label="Interactive forest view" aria-describedby="forest-view-description" className="relative h-[52vh] min-h-[340px] w-full overflow-hidden rounded-lg2 border border-line bg-[#bcd8c2]">
      <p id="forest-view-description" className="sr-only">Three-dimensional forest scene. Drag to look and select a tree to inspect its details. Use Reset forest view to return to the default camera framing.</p>
      {/* Reset view affordance */}
      <button
        type="button"
        onClick={resetCamera}
        className="absolute top-3 right-3 z-10 btn-icon h-11 w-11 p-0"
        aria-label="Reset forest view"
        title="Reset view"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M1 4l3 3m0 0l3-3m-3 3l-3 3m12-3l-3 3m0 0l-3-3m3 3l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {contextLost ? (
        <>
          <Forest2DFallback trees={trees} onSelect={onSelect} />
          <p className="absolute bottom-3 left-3 right-3 rounded-md bg-surface/90 px-3 py-2 text-center text-sm text-ink" role="status">The 3D view is unavailable. A simplified forest view is shown.</p>
        </>
      ) : (
        <>
          {!canvasReady && (
            <div className="absolute inset-0 z-[1] grid place-items-center bg-[#bcd8c2]" role="status">
              <span className="rounded-full bg-surface/90 px-4 py-2 text-sm font-medium text-ink">Loading forest scene…</span>
            </div>
          )}
          <CanvasBoundary fallback={<Forest2DFallback trees={trees} onSelect={onSelect} />} onFailure={() => setCanvasReady(true)}>
            <Canvas
              ref={canvasRef}
              onCreated={handleCanvasCreated}
              frameloop={paused ? 'never' : 'always'}
              dpr={dpr}
              shadows={quality !== 'low'}
          camera={{ position: cameraFrame.position, fov: 40 }}
              gl={{
                antialias: quality !== 'low',
                powerPreference: quality === 'low' ? 'low-power' : 'high-performance',
                alpha: false,
                stencil: false,
              }}
            >
              <Suspense fallback={null}>
                <World
                  trees={trees}
                  selectedId={selectedId}
                  onHover={onHover}
                  quality={quality}
                  motionEnabled={!prefersReducedMotion}
                  onSelectWithCameraReset={(id) => {
                    onSelect?.(id)
                    resetCamera()
                  }}
                />
                <OrbitControls
                  ref={controlsRef}
                  makeDefault
                  enableDamping={!prefersReducedMotion}
                  dampingFactor={0.08}
                  minDistance={4}
                  maxDistance={cameraFrame.maxDistance}
                  minPolarAngle={0.2}
                  maxPolarAngle={Math.PI / 2}
                  target={cameraFrame.target}
                  enablePan={false}
                  enabled={!paused}
                />
              </Suspense>
            </Canvas>
          </CanvasBoundary>
        </>
      )}
    </div>
  )
}

let OAK = SPECIES_CATALOG[0]?.asset
export { OAK }
