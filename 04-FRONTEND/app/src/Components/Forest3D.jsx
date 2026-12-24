import { Component, Suspense, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { SPECIES_CATALOG } from '../State/forestStore.js'
import { detectPerfTier } from '../Utils/perf.js'
import TreeArt from './TreeArt.jsx'
import ForestScenery from './ForestScenery.jsx'
import { sceneryHeightAt } from './forestScenery.js'
import { TREE_MATERIAL, TREE_STAGE_3D, buildTreeMesh } from './treeMesh.js'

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

const noRaycast = () => null

// ── Shared selection marker ──────────────────────────────────────────────
const RING_GEO = new THREE.RingGeometry(0.42, 0.5, 28)
const RING_MAT = new THREE.MeshBasicMaterial({
  color: '#ffd6ec',
  side: THREE.DoubleSide,
  opacity: 0.78,
  transparent: true,
})

const SHADOW_GEO = new THREE.CircleGeometry(1, 24)
const SHADOW_MAT = new THREE.MeshBasicMaterial({
  color: '#1f3d2b',
  transparent: true,
  opacity: 0.16,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
})

const FOV = 45
const DEFAULT_DISTANCE = 13.5
const DEFAULT_TARGET = [0, 1.3, 0]
const CAMERA_DIRECTION = (() => {
  const length = Math.hypot(7.8, 3.0, 10.2)
  return [7.8 / length, 3.0 / length, 10.2 / length]
})()

function fitCameraToForest(trees, aspect) {
  const [dx, dy, dz] = CAMERA_DIRECTION
  if (!trees.length) {
    return {
      target: DEFAULT_TARGET,
      position: [dx * DEFAULT_DISTANCE, DEFAULT_TARGET[1] + dy * DEFAULT_DISTANCE, dz * DEFAULT_DISTANCE],
      distance: DEFAULT_DISTANCE,
      // Keep the orbit camera inside the mountain ring (which begins beyond
      // radius 42 in ForestScenery). A generous free zoom used to let users
      // orbit through the distant peaks.
      maxDistance: 29,
    }
  }

  const placed = trees.map((tree) => {
    const position = Array.isArray(tree.position) ? tree.position : [0, 0, 0]
    return {
      x: Number.isFinite(Number(position[0])) ? Number(position[0]) : 0,
      y: Number.isFinite(Number(position[1])) ? Number(position[1]) : 0,
      z: Number.isFinite(Number(position[2])) ? Number(position[2]) : 0,
      scale: Number.isFinite(Number(tree.scale)) ? Number(tree.scale) : 1,
      stage: TREE_STAGE_3D[tree.stage] || TREE_STAGE_3D.small,
    }
  })
  const minX = Math.min(...placed.map((tree) => tree.x))
  const maxX = Math.max(...placed.map((tree) => tree.x))
  const minZ = Math.min(...placed.map((tree) => tree.z))
  const maxZ = Math.max(...placed.map((tree) => tree.z))
  const centerX = (minX + maxX) / 2
  const centerZ = (minZ + maxZ) / 2
  const canopyRadius = Math.max(...placed.map((tree) => tree.stage.r * tree.scale)) + 0.5
  const maxHeight = Math.max(...placed.map((tree) => tree.y + tree.stage.h * tree.scale))
  const halfX = (maxX - minX) / 2 + canopyRadius
  const halfZ = (maxZ - minZ) / 2 + canopyRadius
  const targetY = Math.max(1.3, maxHeight * 0.42)
  const halfY = Math.max(targetY, maxHeight - targetY)
  const horizontalLength = Math.hypot(dx, dz)
  const right = [dz / horizontalLength, 0, -dx / horizontalLength]
  const up = [(-dx * dy) / horizontalLength, horizontalLength, (-dz * dy) / horizontalLength]
  const extentDepth = Math.abs(dx) * halfX + Math.abs(dy) * halfY + Math.abs(dz) * halfZ
  const extentWidth = Math.abs(right[0]) * halfX + Math.abs(right[1]) * halfY + Math.abs(right[2]) * halfZ
  const extentHeight = Math.abs(up[0]) * halfX + Math.abs(up[1]) * halfY + Math.abs(up[2]) * halfZ
  const verticalHalfFov = (FOV / 2) * Math.PI / 180
  const horizontalHalfFov = Math.atan(Math.tan(verticalHalfFov) * Math.max(aspect, 0.4))
  const fitDistance = extentDepth
    + Math.max(extentWidth / Math.tan(horizontalHalfFov), extentHeight / Math.tan(verticalHalfFov))
    + 1
  const distance = Math.max(DEFAULT_DISTANCE, fitDistance * 0.84)
  const target = [centerX, targetY, centerZ]
  return {
    target,
    distance,
    position: [centerX + dx * distance, targetY + dy * distance, centerZ + dz * distance],
    maxDistance: 29,
  }
}

// ── Scenery motion positions ─────────────────────────────────────────────
const FIREFLIES = Array.from({ length: 7 }, (_, i) => ({
  base: {
    x: rand(i * 7 + 3, -6.5, 5.5),
    y: rand(i * 11 + 5, 0.7, 2.4),
    z: rand(i * 13 + 7, -3.5, 5.2),
  },
  offset: rand(i * 17 + 9, 0, 9),
}))
const BUTTERFLIES = Array.from({ length: 5 }, (_, i) => ({
  base: {
    x: rand(i * 5 + 11, -5.5, 4.5),
    y: rand(i * 9 + 13, 0.9, 2.1),
    z: rand(i * 3 + 17, -2.0, 5.0),
  },
  offset: rand(i * 19 + 21, 0, 20),
  color: ['#f2b7d2', '#ffe58f', '#c7b3f0', '#f6a98f', '#f8d7e6'][i % 5],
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
    matRef.current.opacity = 0.12 + 0.7 * (0.5 + Math.cos(t * 1.3) * 0.5) * 0.5
  })
  return (
    <mesh ref={ref} position={[base.x, base.y, base.z]} raycast={noRaycast}>
      <sphereGeometry args={[0.026, 6, 6]} />
      <meshBasicMaterial ref={matRef} color="#ffe98f" transparent opacity={0} toneMapped={false} />
    </mesh>
  )
}

// ── Butterfly — figure-eight flight with varied wing beats ───────────────
function Butterfly({ base, offset, color = '#f2b7d2' }) {
  const group = useRef(null)
  const left = useRef(null)
  const right = useRef(null)
  useFrame(({ clock }) => {
    if (!group.current || !left.current || !right.current) return
    const t = clock.elapsedTime + offset
    const path = t * 0.18
    group.current.position.set(
      base.x + Math.sin(path) * Math.cos(path * 0.5) * 2.2,
      base.y + Math.sin(path * 0.6) * 0.25 + 0.2,
      base.z + Math.sin(path * 0.7) * Math.cos(path * 0.4) * 1.3,
    )
    const beat = Math.sin(t * 8.3 + offset) * 0.9 + 0.1
    group.current.rotation.y = t * 0.21 + Math.PI / 2 + beat * 0.15
    left.current.rotation.z = beat * 0.5
    right.current.rotation.z = -beat * 0.5
  })
  return (
    <group ref={group} position={[base.x, base.y, base.z]} raycast={noRaycast}>
      <mesh ref={left} rotation-y={-0.5} raycast={noRaycast}>
        <planeGeometry args={[0.1, 0.065]} />
        <meshBasicMaterial color={color} side={THREE.DoubleSide} transparent opacity={0.9} toneMapped={false} />
      </mesh>
      <mesh ref={right} rotation-y={0.5} raycast={noRaycast}>
        <planeGeometry args={[0.1, 0.065]} />
        <meshBasicMaterial color={color} side={THREE.DoubleSide} transparent opacity={0.9} toneMapped={false} />
      </mesh>
    </group>
  )
}

// ── Tree — real 3D geometry built from the shared species design data ─────
// ── Distant birds — slow circling flock high above the clearing ──────────
const BIRD_FLOCK = [
  { radius: 9.5, height: 7.6, speed: 0.11, phase: 0.4 },
  { radius: 11.2, height: 8.6, speed: 0.1, phase: 2.1 },
  { radius: 12.8, height: 9.4, speed: 0.095, phase: 3.6 },
  { radius: 8.4, height: 8.2, speed: 0.12, phase: 5.0 },
]
function Bird({ radius, height, speed, phase }) {
  const group = useRef(null)
  const left = useRef(null)
  const right = useRef(null)
  useFrame(({ clock }) => {
    if (!group.current || !left.current || !right.current) return
    const t = clock.elapsedTime * speed + phase
    group.current.position.set(
      Math.cos(t) * radius,
      height + Math.sin(t * 2.3) * 0.35,
      Math.sin(t) * radius,
    )
    group.current.rotation.y = -t + Math.PI / 2
    const flap = Math.sin(clock.elapsedTime * 6.5 + phase) * 0.55
    left.current.rotation.z = flap
    right.current.rotation.z = -flap
  })
  return (
    <group ref={group} position={[radius, height, 0]} raycast={noRaycast}>
      <mesh ref={left} position={[-0.16, 0, 0]} raycast={noRaycast}>
        <planeGeometry args={[0.34, 0.1]} />
        <meshBasicMaterial color="#4a5a66" side={THREE.DoubleSide} transparent opacity={0.72} toneMapped={false} />
      </mesh>
      <mesh ref={right} position={[0.16, 0, 0]} raycast={noRaycast}>
        <planeGeometry args={[0.34, 0.1]} />
        <meshBasicMaterial color="#4a5a66" side={THREE.DoubleSide} transparent opacity={0.72} toneMapped={false} />
      </mesh>
    </group>
  )
}

const Tree = memo(function Tree({ tree, onClick, onHover, selected, quality, motionEnabled }) {
  const withered = tree.alive === false
  const stageDef = TREE_STAGE_3D[tree.stage] || TREE_STAGE_3D.small
  const detail = quality === 'low' ? 0 : 1
  const built = useMemo(
    () => buildTreeMesh({
      species: tree.speciesId,
      stage: tree.stage,
      withered,
      seed: tree.seed ?? tree.id,
      detail,
    }),
    [tree.speciesId, tree.stage, withered, tree.seed, tree.id, detail],
  )
  const geometry = built?.geometry || null
  useEffect(() => () => {
    document.body.style.cursor = ''
    geometry?.dispose?.()
  }, [geometry])

  const swayRef = useRef(null)
  const seed = Number(tree.seed) || 1
  useFrame(({ clock }) => {
    if (!motionEnabled || !swayRef.current) return
    const t = clock.elapsedTime
    swayRef.current.rotation.z = Math.sin(t * 0.85 + seed * 0.013) * 0.011
    swayRef.current.rotation.x = Math.cos(t * 0.7 + seed * 0.017) * 0.007
  })

  const position = Array.isArray(tree.position) ? tree.position : [0, 0, 0]
  const scale = Number.isFinite(Number(tree.scale)) ? Number(tree.scale) : 1
  const rotationY = Number.isFinite(Number(tree.rotationY)) ? Number(tree.rotationY) : 0
  const ringScale = Math.max(0.75, stageDef.r * 0.7)

  return (
    <group
      position={position}
      scale={scale}
      rotation-y={rotationY}
      onClick={(e) => {
        e.stopPropagation()
        onClick?.(tree.id)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
        onHover?.(tree.id)
      }}
      onPointerOut={() => {
        document.body.style.cursor = ''
      }}
    >
      <mesh
        geometry={SHADOW_GEO}
        material={SHADOW_MAT}
        rotation-x={-Math.PI / 2}
        position={[0, 0.02, 0]}
        scale={[stageDef.r * 0.95, stageDef.r * 0.95, 1]}
        raycast={noRaycast}
      />

      <group ref={swayRef}>
        {geometry && (
          <mesh
            geometry={geometry}
            material={TREE_MATERIAL}
            castShadow={quality !== 'low'}
            receiveShadow={quality !== 'low'}
          />
        )}
      </group>

      {/* Selection marker sits at ground level, never moves the tree */}
      {selected && (
        <mesh
          geometry={RING_GEO}
          material={RING_MAT}
          rotation-x={-Math.PI / 2}
          position={[0, 0.035, 0]}
          scale={[ringScale, ringScale, 1]}
          raycast={noRaycast}
        />
      )}
    </group>
  )
})

// ── Keep the camera above the terrain and the distant hills ───────────────
// OrbitControls only limits angle and distance from the target. Near the edge
// of the clearing a low camera can still slip inside the terrain rim or a hill
// dome and see the dark inside of the scenery. This runs after OrbitControls
// (priority 0 > -1) and lifts the camera to a safe height.
function CameraGroundGuard({ quality }) {
  useFrame(({ camera }) => {
    const { x, z } = camera.position
    const minY = sceneryHeightAt(x, z, quality) + 0.7
    if (camera.position.y < minY) camera.position.y = minY
  })
  return null
}

// ── Scene ────────────────────────────────────────────────────────────────
function World({ trees, selectedId, onHover, quality, motionEnabled, onSelectWithCameraReset }) {
  const selectedTree = useMemo(
    () => (selectedId ? trees.find((t) => t.id === selectedId) || null : null),
    [trees, selectedId],
  )

  return (
    <>
      <color attach="background" args={['#9ed3e6']} />
      <fog attach="fog" args={['#dcefe9', 26, 72]} />
      <hemisphereLight args={['#eaf6ff', '#4f7d55', 1.05]} />
      <ambientLight intensity={0.26} />
      <directionalLight position={[14, 8, -10]} intensity={0.55} color="#bcd9ff" />
      <directionalLight
        position={[-13, 19, 11]}
        intensity={2.5}
        color="#fff3da"
        castShadow={quality !== 'low'}
        shadow-mapSize={quality === 'medium' ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-12}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-radius={3}
      />

      <ForestScenery quality={quality} motionEnabled={motionEnabled} />
      <CameraGroundGuard quality={quality} />

      {motionEnabled && quality !== 'low' && FIREFLIES.map((f, i) => (
        <Firefly key={i} base={f.base} offset={f.offset} />
      ))}
      {motionEnabled && quality !== 'low' && BIRD_FLOCK.map((b, i) => (
        <Bird key={`bird-${i}`} {...b} />
      ))}
      {motionEnabled && quality !== 'low' && BUTTERFLIES.map((b, i) => (
        <Butterfly key={i} base={b.base} offset={b.offset} color={b.color} />
      ))}

      {trees.map((t) => (
        <Tree
          key={t.id}
          tree={t}
          onClick={onSelectWithCameraReset}
          onHover={onHover}
          selected={selectedTree?.id === t.id}
          quality={quality}
          motionEnabled={motionEnabled}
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
            <TreeArt species={t.speciesId} stage={t.stage} seed={t.seed ?? t.id} withered={t.alive === false} className="h-16 w-16" />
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
  const interactedRef = useRef(false)
  const lastTreesRef = useRef(trees)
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
      const treesChanged = lastTreesRef.current !== trees
      lastTreesRef.current = trees
      controls.maxDistance = cameraFrame.maxDistance
      // A page scroll can resize the canvas (mobile URL bar). Do not snap the
      // camera back while the user is looking around; refit only on first load,
      // when the tree set changes, or before the user has touched the view.
      if (treesChanged || !interactedRef.current) {
        camera.position.set(...cameraFrame.position)
        controls.target.set(...cameraFrame.target)
      }
      controls.update()
    })
    return () => window.cancelAnimationFrame(frameId)
  }, [cameraFrame, canvasReady, trees])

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
    interactedRef.current = false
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
    <div ref={containerRef} role="region" aria-label="Interactive forest view" aria-describedby="forest-view-description" className="relative h-[52vh] min-h-[340px] w-full overflow-hidden rounded-lg2 border border-line bg-[#bfe4ef]">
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
            <div className="absolute inset-0 z-[1] grid place-items-center bg-[#bfe4ef]" role="status">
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
              camera={{ position: cameraFrame.position, fov: FOV, near: 0.1, far: 400 }}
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
                  enableZoom={false}
                  onStart={() => { interactedRef.current = true }}
                  minDistance={3.5}
                  maxDistance={cameraFrame.maxDistance}
                  minPolarAngle={0.2}
                  maxPolarAngle={Math.PI / 2 - 0.18}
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
