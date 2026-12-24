import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { TREE_MATERIAL } from './treeMesh.js'
import {
  POND,
  SUN_POSITION,
  buildCloudsGeometry,
  buildLandformsGeometry,
  buildMeadowGeometry,
  buildPropsGeometry,
  buildTerrainGeometry,
  createSkyGeometry,
  getBackgroundTrees,
} from './forestScenery.js'

const noRaycast = () => null

const TERRAIN_MATERIAL = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 1,
  metalness: 0,
})
const SCENERY_MATERIAL = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.92,
  metalness: 0,
  side: THREE.DoubleSide,
})
const CLOUD_MATERIAL = new THREE.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.86,
  depthWrite: false,
  fog: false,
  toneMapped: false,
})

export default function ForestScenery({ quality = 'high', motionEnabled = true }) {
  const cloudRef = useRef(null)
  const shimmerRef = useRef(null)
  const skyGeo = useMemo(() => createSkyGeometry(), [])
  const terrainGeo = useMemo(
    () => buildTerrainGeometry(quality === 'low' ? 44 : quality === 'medium' ? 68 : 92),
    [quality],
  )
  const landformsGeo = useMemo(() => buildLandformsGeometry(quality), [quality])
  const propsGeo = useMemo(() => buildPropsGeometry(quality), [quality])
  const meadowGeo = useMemo(() => buildMeadowGeometry(quality), [quality])
  const cloudsGeo = useMemo(() => buildCloudsGeometry(quality), [quality])
  const bgTrees = useMemo(() => getBackgroundTrees(quality), [quality])

  useEffect(() => () => skyGeo?.dispose(), [skyGeo])
  useEffect(() => () => terrainGeo?.dispose(), [terrainGeo])
  useEffect(() => () => landformsGeo?.dispose(), [landformsGeo])
  useEffect(() => () => propsGeo?.dispose(), [propsGeo])
  useEffect(() => () => meadowGeo?.dispose(), [meadowGeo])
  useEffect(() => () => cloudsGeo?.dispose(), [cloudsGeo])

  useFrame(({ clock }, delta) => {
    if (!motionEnabled) return
    if (cloudRef.current) {
      cloudRef.current.rotation.y += Math.min(delta, 0.1) * 0.0035
    }
    if (shimmerRef.current) {
      const t = clock.elapsedTime
      shimmerRef.current.position.x = POND.x - 0.3 + Math.sin(t * 0.5) * 0.16
      shimmerRef.current.position.z = POND.z + 0.2 + Math.cos(t * 0.37) * 0.12
    }
  })

  return (
    <>
      {/* Sky dome */}
      <mesh geometry={skyGeo} renderOrder={-10} frustumCulled={false} raycast={noRaycast}>
        <meshBasicMaterial
          vertexColors
          side={THREE.BackSide}
          fog={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Sun disc and soft halo */}
      <mesh position={SUN_POSITION} raycast={noRaycast}>
        <sphereGeometry args={[2.1, 16, 12]} />
        <meshBasicMaterial color="#fff7d6" fog={false} toneMapped={false} />
      </mesh>
      <mesh position={SUN_POSITION} raycast={noRaycast}>
        <sphereGeometry args={[4.8, 16, 12]} />
        <meshBasicMaterial
          color="#fff2c0"
          transparent
          opacity={0.18}
          fog={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh position={SUN_POSITION} raycast={noRaycast}>
        <sphereGeometry args={[8.6, 16, 12]} />
        <meshBasicMaterial
          color="#ffedc2"
          transparent
          opacity={0.08}
          fog={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Clouds */}
      <group ref={cloudRef}>
        <mesh geometry={cloudsGeo} material={CLOUD_MATERIAL} frustumCulled={false} raycast={noRaycast} />
      </group>

      {/* Distant hills and mountains */}
      <mesh geometry={landformsGeo} material={SCENERY_MATERIAL} frustumCulled={false} raycast={noRaycast} />

      {/* Outer haze ground below the detailed terrain */}
      <mesh position={[0, -0.55, 0]} rotation-x={-Math.PI / 2} raycast={noRaycast}>
        <circleGeometry args={[140, 40]} />
        <meshStandardMaterial color="#78a892" roughness={1} />
      </mesh>

      {/* Main terrain */}
      <mesh
        geometry={terrainGeo}
        material={TERRAIN_MATERIAL}
        receiveShadow={quality !== 'low'}
        raycast={noRaycast}
      />

      {/* Rocks, stepping stones, bushes, lily pads */}
      <mesh
        geometry={propsGeo}
        material={SCENERY_MATERIAL}
        castShadow={quality === 'high'}
        receiveShadow={quality !== 'low'}
        raycast={noRaycast}
      />

      {/* Grass, wildflowers, reeds */}
      <mesh geometry={meadowGeo} material={SCENERY_MATERIAL} raycast={noRaycast} />

      {/* Pond */}
      <mesh
        position={[POND.x, POND.waterY, POND.z]}
        rotation-x={-Math.PI / 2}
        scale={[POND.rx * 1.3, POND.rz * 1.3, 1]}
        raycast={noRaycast}
        receiveShadow
      >
        <circleGeometry args={[1, 48]} />
        <meshStandardMaterial
          color="#4ea3c8"
          roughness={0.08}
          metalness={0.2}
          transparent
          opacity={0.92}
        />
      </mesh>
      <mesh
        ref={shimmerRef}
        position={[POND.x - 0.3, POND.waterY + 0.012, POND.z + 0.2]}
        rotation-x={-Math.PI / 2}
        scale={[POND.rx * 0.62, POND.rz * 0.5, 1]}
        raycast={noRaycast}
      >
        <circleGeometry args={[1, 32]} />
        <meshBasicMaterial color="#a8dcef" transparent opacity={0.32} depthWrite={false} />
      </mesh>

      {/* Trees on the surrounding hills */}
      {bgTrees.map((tree) => (
        <mesh
          key={tree.key}
          geometry={tree.geometry}
          material={TREE_MATERIAL}
          position={[tree.x, tree.y, tree.z]}
          rotation-y={tree.rotation}
          scale={tree.scale}
          castShadow={quality === 'high'}
          receiveShadow={quality !== 'low'}
          raycast={noRaycast}
        />
      ))}
    </>
  )
}
