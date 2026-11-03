import { Suspense, useMemo, useRef, useState } from 'react';
import { Canvas, ThreeEvent, useFrame } from '@react-three/fiber';
import { Environment, Html, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { Object3D, Group, Mesh, Material } from 'three';
import './FocusForgeForest.css';

/*
 * FOCUS FORGE — GLB-FIRST TREE / FOREST CORE
 *
 * Import this file as one feature module. The only runtime art asset bundled
 * with the prototype is oak-lifecycle.glb; it contains all five lifecycle
 * stages in a single GLB. Production artist assets can follow the same node
 * contract and be registered without creating another React component.
 *
 * Layering:
 *   definition -> instance -> stage asset -> rig -> motion -> season -> world
 *
 * Complexity notes:
 * - TreeDefinition lookup: O(1).
 * - GLB stage-node discovery: O(m) once per cloned asset, m = scene nodes.
 * - Per-frame motion: O(1) for each active tree.
 * - Seasonal decoration generation: O(d) once per tile, d = decoration count.
 * - Rendering traversal: O(v), v = visible Three.js objects.
 * - Runtime state: O(n + a + d), n = instances, a = cached assets.
 */

// ---------------------------------------------------------------------------
// DOMAIN TYPES
// ---------------------------------------------------------------------------

export type TreeStage = 'sapling' | 'bush' | 'shrub' | 'small' | 'mature';
export const TREE_STAGES: readonly TreeStage[] = ['sapling', 'bush', 'shrub', 'small', 'mature'];

export type Season = 'summer' | 'fall' | 'monsoon' | 'winter';
export const SEASONS: readonly Season[] = ['summer', 'fall', 'monsoon', 'winter'];

export type AssetKind = 'glb-lifecycle';

export interface TreeStageDefinition {
  node: string;
  height: number;
  canopyWidth: number;
}

export interface TreeRigDefinition {
  root: string;
  trunk: string;
  branches: string;
  crown: string;
}

export interface TreePhysicsDefinition {
  stiffness: number;
  damping: number;
  maxBend: number;
  clickImpulse: number;
  idleAmplitude: number;
  idleSpeed: number;
  hoverAmplitude: number;
  branchMultiplier: number;
  foliageMultiplier: number;
  recovery: number;
}

export interface TreeSeasonDefinition {
  foliage: string;
  foliageLight: string;
  bark: string;
  barkDark: string;
  foliageOpacity: number;
  flowers: boolean;
  fruit: boolean;
  moss: boolean;
  leafFall: boolean;
  frost: boolean;
}

export interface TreeDefinition {
  id: string;
  name: string;
  asset: { kind: AssetKind; url: string };
  rig: TreeRigDefinition;
  physics: TreePhysicsDefinition;
  stages: Record<TreeStage, TreeStageDefinition>;
  seasons: Record<Season, TreeSeasonDefinition>;
}

export interface TreeInstance {
  id: string;
  definitionId: string;
  stage: TreeStage;
  plantedAt: string;
  position: [number, number, number];
  rotationY: number;
  scale: number;
  seed: number;
  alive: boolean;
}

interface MotionState {
  bend: number;
  velocity: number;
  clickKick: number;
  clickGrow: number;
}

// ---------------------------------------------------------------------------
// TREE REGISTRY
// ---------------------------------------------------------------------------

const OAK_URL = '/assets/trees/oak-lifecycle.glb';

export const TREE_DEFINITIONS: Record<string, TreeDefinition> = {
  oak: {
    id: 'oak',
    name: 'English Oak',
    asset: { kind: 'glb-lifecycle', url: OAK_URL },
    rig: {
      root: 'FF_TreeRoot',
      trunk: 'FF_Trunk',
      branches: 'FF_BranchRoot',
      crown: 'FF_Crown',
    },
    physics: {
      stiffness: 8.5,
      damping: 4,
      maxBend: 0.17,
      clickImpulse: 2.1,
      idleAmplitude: 0.012,
      idleSpeed: 0.72,
      hoverAmplitude: 0.026,
      branchMultiplier: 1.18,
      foliageMultiplier: 1.38,
      recovery: 15,
    },
    stages: {
      sapling: { node: 'FF_Stage_sapling', height: 0.65, canopyWidth: 0.55 },
      bush: { node: 'FF_Stage_bush', height: 1.05, canopyWidth: 0.82 },
      shrub: { node: 'FF_Stage_shrub', height: 1.65, canopyWidth: 1.2 },
      small: { node: 'FF_Stage_small', height: 2.55, canopyWidth: 1.85 },
      mature: { node: 'FF_Stage_mature', height: 3.7, canopyWidth: 2.6 },
    },
    seasons: {
      summer: {
        foliage: '#2e8125', foliageLight: '#6ca942', bark: '#69472a', barkDark: '#402718',
        foliageOpacity: 1, flowers: false, fruit: true, moss: false, leafFall: false, frost: false,
      },
      fall: {
        foliage: '#b66021', foliageLight: '#da9a35', bark: '#69472a', barkDark: '#402718',
        foliageOpacity: 1, flowers: false, fruit: false, moss: false, leafFall: true, frost: false,
      },
      monsoon: {
        foliage: '#267247', foliageLight: '#4fa86b', bark: '#5b402a', barkDark: '#372618',
        foliageOpacity: 1, flowers: false, fruit: false, moss: true, leafFall: false, frost: false,
      },
      winter: {
        foliage: '#9a9a83', foliageLight: '#c0c0a9', bark: '#5b402a', barkDark: '#372618',
        foliageOpacity: 0.18, flowers: false, fruit: false, moss: false, leafFall: false, frost: true,
      },
    },
  },
};

// Stable asset registry. New trees can register another GLB without touching
// the renderer or interaction system.
export const ASSET_REGISTRY = {
  oakLifecycle: { id: 'oakLifecycle', kind: 'glb-lifecycle' as const, url: OAK_URL },
};

useGLTF.preload(OAK_URL);

// ---------------------------------------------------------------------------
// DETERMINISTIC VARIATION
// ---------------------------------------------------------------------------

function hash01(seed: number): number {
  let value = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  value ^= value >>> 13;
  value = Math.imul(value, 0xc2b2ae35);
  value ^= value >>> 16;
  return (value >>> 0) / 4294967295;
}

function range(seed: number, min: number, max: number): number {
  return min + (max - min) * hash01(seed);
}

function cloneAsset(source: Object3D): Object3D {
  const clone = source.clone(true);

  // GLTF materials are shared in the loader cache. Clone them once per tree so
  // seasonal recoloring one tree cannot recolor every other tree instance.
  clone.traverse((object) => {
    object.castShadow = true;
    object.receiveShadow = true;

    const mesh = object as Mesh;
    if (mesh.isMesh && mesh.material) {
      const sourceMaterial = mesh.material as Material;
      mesh.material = sourceMaterial.clone();
    }
  });

  return clone;
}

function findNamedObject(root: Object3D, name: string): Object3D | null {
  let found: Object3D | null = null;
  root.traverse((object) => {
    if (!found && object.name === name) found = object;
  });
  return found;
}

function pickStage(root: Object3D, stageNodeName: string): Object3D | null {
  return findNamedObject(root, stageNodeName);
}

function recolorTreeMaterials(root: Object3D, season: TreeSeasonDefinition) {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !mesh.material) return;

    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((material) => {
      const standard = material as THREE.MeshStandardMaterial;
      if (!standard.color) return;
      if (object.name.startsWith('FF_Foliage')) standard.color.set(season.foliage);
      else if (object.name.startsWith('FF_Flower')) standard.color.set(season.flowers ? '#f6d68b' : season.foliageLight);
      else if (object.name.startsWith('FF_Trunk')) standard.color.set(season.bark);
      else if (object.name.startsWith('FF_Secondary') || object.name.startsWith('FF_Primary') || object.name.startsWith('FF_Twig')) standard.color.set(season.barkDark);

      if (object.name.startsWith('FF_Foliage') || object.name.startsWith('FF_Flower')) {
        standard.transparent = season.foliageOpacity < 1;
        standard.opacity = season.foliageOpacity;
        standard.depthWrite = season.foliageOpacity >= 0.95;
      }
    });
  });
}

// ---------------------------------------------------------------------------
// TREE MOTION
// ---------------------------------------------------------------------------

function stepSpringMotion(state: MotionState, physics: TreePhysicsDefinition, delta: number): MotionState {
  // Clamp delta so tab throttling cannot create a giant physics step.
  const dt = Math.min(delta, 1 / 30);
  const acceleration = -physics.stiffness * state.bend - physics.damping * state.velocity;
  const velocity = state.velocity + acceleration * dt;

  return {
    bend: THREE.MathUtils.clamp(state.bend + velocity * dt, -physics.maxBend, physics.maxBend),
    velocity,
    clickKick: Math.max(0, state.clickKick - dt * 6),
    clickGrow: Math.max(0, state.clickGrow - dt * physics.recovery),
  };
}

interface LoadedStageProps {
  source: Object3D;
  tree: TreeDefinition;
  instance: TreeInstance;
  season: Season;
  hovered: boolean;
  hoverDirection: number;
  onClick: () => void;
}

function LoadedStage({ source, tree, instance, season, hovered, hoverDirection, onClick }: LoadedStageProps) {
  const group = useRef<Group>(null);
  const motion = useRef<MotionState>({ bend: 0, velocity: 0, clickKick: 0, clickGrow: 0 });

  const visual = tree.seasons[season];
  const stage = tree.stages[instance.stage];
  const rigDefinition = tree.rig;

  const stageClone = useMemo(() => {
    const wholeClone = cloneAsset(source);
    const stageRoot = pickStage(wholeClone, stage.node);
    if (!stageRoot) return null;

    // Only the selected lifecycle stage enters the render tree. The complete
    // GLB remains cached, but unused stages never contribute render work.
    const selected = stageRoot.clone(true);
    selected.traverse((object) => {
      object.castShadow = true;
      object.receiveShadow = true;
    });
    recolorTreeMaterials(selected, visual);
    return selected;
  }, [source, stage.node, visual]);

  const rig = useMemo(() => ({
    root: stageClone ? findNamedObject(stageClone, rigDefinition.root) : null,
    trunk: stageClone ? findNamedObject(stageClone, rigDefinition.trunk) : null,
    branches: stageClone ? findNamedObject(stageClone, rigDefinition.branches) : null,
    crown: stageClone ? findNamedObject(stageClone, rigDefinition.crown) : null,
  }), [stageClone, rigDefinition]);

  useFrame(({ clock }, delta) => {
    motion.current = stepSpringMotion(motion.current, tree.physics, delta);

    const idle = Math.sin(clock.elapsedTime * tree.physics.idleSpeed + instance.seed * 0.11) * tree.physics.idleAmplitude;
    const hover = hovered
      ? Math.sin(clock.elapsedTime * 4.9 + instance.seed * 0.03) * tree.physics.hoverAmplitude * hoverDirection
      : 0;
    const target = motion.current.bend + idle + hover;
    const smoothing = 1 - Math.exp(-18 * delta);

    const currentBend = rig.trunk?.rotation.z ?? 0;
    const nextBend = currentBend + (target - currentBend) * smoothing;

    if (rig.trunk) rig.trunk.rotation.z = nextBend;
    if (rig.branches) rig.branches.rotation.z = nextBend * tree.physics.branchMultiplier;
    if (rig.crown) {
      rig.crown.rotation.z = nextBend * tree.physics.foliageMultiplier;
      rig.crown.rotation.y = Math.sin(clock.elapsedTime * 0.7 + instance.seed) * nextBend * 0.24;
    }

    if (group.current) {
      const jitter = Math.sin(clock.elapsedTime * 46 + instance.seed) * motion.current.clickKick * 0.018;
      group.current.rotation.y = instance.rotationY + jitter;
      group.current.scale.setScalar(
        instance.scale * (1 + motion.current.clickGrow * 0.045),
      );
    }
  });

  if (!stageClone) return null;

  return (
    <group ref={group}>
      <primitive object={stageClone} />

      {/*
       * The interaction volume is intentionally separate from the authored mesh.
       * Sparse winter trees and thin twigs therefore remain easy to hover/click.
       */}
      <mesh
        visible={false}
        position={[0, stage.height * 0.52, 0]}
        onPointerDown={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          motion.current.velocity += tree.physics.clickImpulse * hoverDirection;
          motion.current.clickKick = Math.min(1, motion.current.clickKick + 1);
          motion.current.clickGrow = Math.min(1, motion.current.clickGrow + 1);
          onClick();
        }}
      >
        <cylinderGeometry args={[Math.max(stage.canopyWidth * 0.48, 0.28), Math.max(stage.canopyWidth * 0.14, 0.2), Math.max(stage.height, 0.4), 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <SeasonalTreeDetails tree={tree} stage={stage} season={season} seed={instance.seed} />
    </group>
  );
}

// ---------------------------------------------------------------------------
// TREE ASSET INSTANCE
// ---------------------------------------------------------------------------

interface TreeAssetProps {
  tree: TreeDefinition;
  instance: TreeInstance;
  season: Season;
  hovered: boolean;
  hoverDirection: number;
  onHover: (hovered: boolean, direction?: number) => void;
  onClick: () => void;
}

function TreeAsset({ tree, instance, season, hovered, hoverDirection, onHover, onClick }: TreeAssetProps) {
  const { scene } = useGLTF(tree.asset.url);
  const stage = tree.stages[instance.stage];

  return (
    <group
      position={instance.position}
      scale={instance.scale}
      onPointerEnter={(event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        const direction = event.point.x - instance.position[0] >= 0 ? 1 : -1;
        onHover(true, direction);
      }}
      onPointerLeave={(event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        onHover(false);
      }}
    >
      {instance.alive && (
        <LoadedStage
          source={scene}
          tree={tree}
          instance={instance}
          season={season}
          hovered={hovered}
          hoverDirection={hoverDirection}
          onClick={onClick}
        />
      )}

      {!instance.alive && <DeadTreeMarker stage={stage} />}

      {hovered && instance.alive && (
        <Html position={[0, stage.height + 0.32, 0]} center distanceFactor={7} zIndexRange={[10, 20]}>
          <div className="ff-tree-popover" onPointerDown={(event) => event.stopPropagation()}>
            <span className="ff-tree-popover__eyebrow">FOCUS FORGE TREE</span>
            <strong>{tree.name}</strong>
            <span>Planted {formatPlantDate(instance.plantedAt)}</span>
          </div>
        </Html>
      )}
    </group>
  );
}

function DeadTreeMarker({ stage }: { stage: TreeStageDefinition }) {
  return (
    <group position={[0, stage.height * 0.2, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[Math.max(stage.canopyWidth * 0.06, 0.035), Math.max(stage.canopyWidth * 0.09, 0.05), Math.max(stage.height * 0.45, 0.25), 7]} />
        <meshStandardMaterial color="#49352b" roughness={1} />
      </mesh>
      <mesh position={[0, Math.max(stage.height * 0.42, 0.18), 0]} rotation={[0.4, 0.3, -0.4]}>
        <cylinderGeometry args={[0.02, 0.03, Math.max(stage.canopyWidth * 0.35, 0.18), 6]} />
        <meshStandardMaterial color="#33251f" roughness={1} />
      </mesh>
    </group>
  );
}

function formatPlantDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

// ---------------------------------------------------------------------------
// SEASONAL TREE DETAILS
// ---------------------------------------------------------------------------

function SeasonalTreeDetails({ tree, stage, season, seed }: { tree: TreeDefinition; stage: TreeStageDefinition; season: Season; seed: number }) {
  const config = tree.seasons[season];

  const points = useMemo(() => Array.from({ length: Math.max(4, Math.round(stage.canopyWidth * 5)) }, (_, index) => ({
    x: range(seed + index * 11, -stage.canopyWidth * 0.85, stage.canopyWidth * 0.85),
    y: range(seed + index * 13, 0.16, Math.max(0.3, stage.height * 0.82)),
    z: range(seed + index * 17, -stage.canopyWidth * 0.65, stage.canopyWidth * 0.65),
    scale: range(seed + index * 19, 0.65, 1.15),
  })), [seed, stage.canopyWidth, stage.height]);

  return (
    <group>
      {config.fruit && points.slice(0, Math.min(4, points.length)).map((point, index) => (
        <mesh key={`fruit-${index}`} position={[point.x, point.y + 0.05, point.z]} scale={point.scale * 0.55}>
          <sphereGeometry args={[0.055, 8, 6]} />
          <meshStandardMaterial color="#8a5b2a" roughness={1} />
        </mesh>
      ))}

      {config.flowers && points.slice(0, 7).map((point, index) => (
        <mesh key={`flower-${index}`} position={[point.x, point.y, point.z]} scale={point.scale * 0.6}>
          <sphereGeometry args={[0.06, 7, 5]} />
          <meshStandardMaterial color="#f3d28c" roughness={0.9} />
        </mesh>
      ))}

      {config.moss && stage.height > 0.8 && (
        <mesh position={[stage.canopyWidth * 0.02, stage.height * 0.24, stage.canopyWidth * 0.09]} scale={[1.4, 0.7, 0.35]}>
          <sphereGeometry args={[Math.max(stage.canopyWidth * 0.075, 0.08), 9, 6]} />
          <meshStandardMaterial color="#477f45" roughness={1} />
        </mesh>
      )}

      {config.frost && stage.height > 0.7 && (
        <>
          <mesh position={[0, stage.height * 0.86, 0]} scale={[stage.canopyWidth * 0.27, 0.08, stage.canopyWidth * 0.27]}>
            <sphereGeometry args={[1, 12, 7]} />
            <meshStandardMaterial color="#edf5f4" roughness={1} />
          </mesh>
          <mesh position={[0, stage.height * 0.56, 0]} scale={[stage.canopyWidth * 0.16, 0.05, stage.canopyWidth * 0.16]}>
            <sphereGeometry args={[1, 10, 6]} />
            <meshStandardMaterial color="#f4f7f6" roughness={1} />
          </mesh>
        </>
      )}
    </group>
  );
}

// ---------------------------------------------------------------------------
// SEASONAL FIELD
// ---------------------------------------------------------------------------

interface SeasonTheme {
  sky: string;
  fog: string;
  ground: string;
  groundEdge: string;
  topLight: string;
  ambient: number;
  directional: number;
  environment: 'forest' | 'sunset' | 'dawn' | 'park';
}

const SEASON_THEME: Record<Season, SeasonTheme> = {
  summer: { sky: '#7eb9a7', fog: '#7eb9a7', ground: '#31964c', groundEdge: '#b5c778', topLight: '#4eaf56', ambient: 0.9, directional: 2.2, environment: 'forest' },
  fall: { sky: '#b78e6f', fog: '#b78e6f', ground: '#8e984b', groundEdge: '#d4bd78', topLight: '#a5a54c', ambient: 0.82, directional: 2.0, environment: 'sunset' },
  monsoon: { sky: '#607d86', fog: '#607d86', ground: '#267e4e', groundEdge: '#6f846e', topLight: '#31885a', ambient: 0.72, directional: 1.55, environment: 'dawn' },
  winter: { sky: '#b8cbd0', fog: '#b8cbd0', ground: '#d4e2de', groundEdge: '#dfe9e7', topLight: '#eef4f2', ambient: 0.82, directional: 1.65, environment: 'park' },
};

function ForestTile({ season }: { season: Season }) {
  const theme = SEASON_THEME[season];

  return (
    <group>
      {/* Stacked slabs make the ground read as a physical 3D panel rather than a UI card. */}
      <mesh position={[0, -0.28, 0]} castShadow receiveShadow>
        <boxGeometry args={[8.8, 0.55, 6.8]} />
        <meshStandardMaterial color={theme.groundEdge} roughness={1} />
      </mesh>
      <mesh position={[0, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[8.45, 0.30, 6.45]} />
        <meshStandardMaterial color="#5b4028" roughness={1} />
      </mesh>
      <mesh position={[0, 0.19, 0]} castShadow receiveShadow>
        <boxGeometry args={[8.28, 0.14, 6.28]} />
        <meshStandardMaterial color={theme.ground} roughness={1} />
      </mesh>
      <mesh position={[0, 0.27, 0]} receiveShadow>
        <boxGeometry args={[8.14, 0.035, 6.14]} />
        <meshStandardMaterial color={theme.topLight} roughness={0.96} />
      </mesh>
      <SeasonalTileDecor season={season} />
      <SeasonalWeather season={season} />
    </group>
  );
}

function SeasonalTileDecor({ season }: { season: Season }) {
  const details = useMemo(() => Array.from({ length: 44 }, (_, index) => ({
    id: index,
    x: range(index * 31 + 5, -4.0, 4.0),
    z: range(index * 41 + 11, -2.85, 2.85),
    scale: range(index * 53 + 17, 0.55, 1.15),
    rotation: range(index * 71 + 13, 0, Math.PI * 2),
  })), []);

  return (
    <group>
      {details.map((detail) => {
        if (season === 'summer') {
          return (
            <group key={detail.id} position={[detail.x, 0.31, detail.z]} rotation={[0, detail.rotation, 0]} scale={detail.scale}>
              <mesh>
                <sphereGeometry args={[0.055, 7, 5]} />
                <meshStandardMaterial color="#4f9c52" roughness={1} />
              </mesh>
              {detail.id % 5 === 0 && <mesh position={[0.09, 0.01, 0]} scale={0.7}>
                <sphereGeometry args={[0.045, 7, 5]} />
                <meshStandardMaterial color="#f3d286" roughness={0.8} />
              </mesh>}
            </group>
          );
        }

        if (season === 'fall') {
          return (
            <mesh key={detail.id} position={[detail.x, 0.33, detail.z]} rotation={[-Math.PI / 2, 0, detail.rotation]} scale={detail.scale}>
              <planeGeometry args={[0.09, 0.16]} />
              <meshStandardMaterial color={detail.id % 2 ? '#c35d25' : '#dda438'} side={THREE.DoubleSide} roughness={1} />
            </mesh>
          );
        }

        if (season === 'monsoon') {
          return (
            <group key={detail.id} position={[detail.x, 0.33, detail.z]}>
              {detail.id % 4 === 0 ? (
                <mesh scale={[1.6, 0.04, 0.75]}>
                  <sphereGeometry args={[0.14, 12, 6]} />
                  <meshStandardMaterial color="#6fa7a4" roughness={0.35} metalness={0.05} />
                </mesh>
              ) : (
                <mesh>
                  <sphereGeometry args={[0.045, 6, 5]} />
                  <meshStandardMaterial color="#356f52" roughness={1} />
                </mesh>
              )}
            </group>
          );
        }

        return (
          <mesh key={detail.id} position={[detail.x, 0.35, detail.z]} scale={[detail.scale, 0.18 * detail.scale, detail.scale]}>
            <sphereGeometry args={[0.14, 9, 5]} />
            <meshStandardMaterial color="#eef5f3" roughness={1} />
          </mesh>
        );
      })}
    </group>
  );
}

function SeasonalWeather({ season }: { season: Season }) {
  const points = useMemo(() => {
    const count = season === 'monsoon' ? 180 : 95;
    const data = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      data[i * 3] = range(i * 13 + 1, -5, 5);
      data[i * 3 + 1] = range(i * 17 + 3, 0.6, 5.5);
      data[i * 3 + 2] = range(i * 23 + 7, -4, 4);
    }
    return { data, count };
  }, [season]);

  const particles = useRef<THREE.Points>(null);

  useFrame((_, delta) => {
    if (!particles.current || season === 'summer' || season === 'fall') return;
    const attribute = particles.current.geometry.attributes.position as THREE.BufferAttribute;
    const fallSpeed = season === 'monsoon' ? 4.8 : 0.65;
    for (let i = 0; i < attribute.count; i += 1) {
      const y = attribute.getY(i) - delta * fallSpeed;
      attribute.setY(i, y < 0.45 ? 5.5 : y);
    }
    attribute.needsUpdate = true;
  });

  if (season === 'summer' || season === 'fall') return null;

  return (
    <points ref={particles}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[points.data, 3]} count={points.count} array={points.data} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color={season === 'monsoon' ? '#cde5ef' : '#ffffff'} size={season === 'monsoon' ? 0.035 : 0.07} transparent opacity={season === 'monsoon' ? 0.52 : 0.82} depthWrite={false} />
    </points>
  );
}

// ---------------------------------------------------------------------------
// DEMO WORLD
// ---------------------------------------------------------------------------

const DEMO_INSTANCES: TreeInstance[] = [
  { id: 'oak-1', definitionId: 'oak', stage: 'mature', plantedAt: '2026-08-04T09:30:00Z', position: [-2.45, 0.3, 0.25], rotationY: 0.18, scale: 0.92, seed: 17, alive: true },
  { id: 'oak-2', definitionId: 'oak', stage: 'small', plantedAt: '2026-08-21T15:12:00Z', position: [0, 0.3, -0.9], rotationY: -0.2, scale: 0.9, seed: 61, alive: true },
  { id: 'oak-3', definitionId: 'oak', stage: 'shrub', plantedAt: '2026-07-13T11:02:00Z', position: [2.15, 0.3, 0.05], rotationY: 0.32, scale: 0.98, seed: 103, alive: true },
  { id: 'oak-4', definitionId: 'oak', stage: 'bush', plantedAt: '2026-09-01T18:40:00Z', position: [-0.75, 0.3, 1.45], rotationY: 0.3, scale: 0.85, seed: 144, alive: true },
  { id: 'oak-5', definitionId: 'oak', stage: 'sapling', plantedAt: '2026-09-03T12:48:00Z', position: [1.25, 0.3, 1.55], rotationY: -0.12, scale: 0.9, seed: 191, alive: true },
];

function ForestWorld({ season, hoveredId, hoverDirection, setHoveredId, setHoverDirection, setSelectedId }: {
  season: Season;
  hoveredId: string | null;
  hoverDirection: number;
  setHoveredId: (id: string | null) => void;
  setHoverDirection: (direction: number) => void;
  setSelectedId: (id: string) => void;
}) {
  const theme = SEASON_THEME[season];

  return (
    <>
      <color attach="background" args={[theme.sky]} />
      <fog attach="fog" args={[theme.fog, 7.5, 18]} />
      <ambientLight intensity={theme.ambient} />
      <directionalLight castShadow position={[4.5, 8, 5]} intensity={theme.directional} shadow-mapSize={[2048, 2048]} shadow-bias={-0.00015} />
      <Environment preset={theme.environment} background={false} />

      <ForestTile season={season} />

      {DEMO_INSTANCES.map((instance) => {
        const tree = TREE_DEFINITIONS[instance.definitionId];
        return (
          <TreeAsset
            key={instance.id}
            tree={tree}
            instance={instance}
            season={season}
            hovered={hoveredId === instance.id}
            hoverDirection={hoveredId === instance.id ? hoverDirection : 1}
            onHover={(hovered, direction) => {
              setHoveredId(hovered ? instance.id : null);
              if (hovered && direction) setHoverDirection(direction);
            }}
            onClick={() => setSelectedId(instance.id)}
          />
        );
      })}

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={7}
        maxDistance={13}
        target={[0, 1.25, 0]}
        minPolarAngle={Math.PI * 0.29}
        maxPolarAngle={Math.PI * 0.47}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// DEMO SHELL
// ---------------------------------------------------------------------------

export default function FocusForgeForest() {
  const [season, setSeason] = useState<Season>('summer');
  const [selectedId, setSelectedId] = useState(DEMO_INSTANCES[0].id);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoverDirection, setHoverDirection] = useState(1);

  const selected = DEMO_INSTANCES.find((instance) => instance.id === selectedId) ?? DEMO_INSTANCES[0];
  const selectedTree = TREE_DEFINITIONS[selected.definitionId];

  return (
    <main className="ff-forest-shell">
      <Canvas shadows dpr={[1, 1.7]} camera={{ position: [7.1, 5.5, 8.15], fov: 39, near: 0.1, far: 40 }}>
        <Suspense fallback={null}>
          <ForestWorld
            season={season}
            hoveredId={hoveredId}
            hoverDirection={hoverDirection}
            setHoveredId={setHoveredId}
            setHoverDirection={setHoverDirection}
            setSelectedId={setSelectedId}
          />
        </Suspense>
      </Canvas>

      <section className="ff-control-panel">
        <span className="ff-control-panel__eyebrow">FOCUS FORGE · 3D ASSET PIPELINE</span>
        <h1>{selectedTree.name}</h1>
        <p>Five authored lifecycle stages, shared structural rigging, seasonal visuals, physical hover sway and click feedback.</p>

        <div className="ff-season-controls">
          {SEASONS.map((candidate) => (
            <button
              key={candidate}
              type="button"
              className={candidate === season ? 'ff-season-button ff-season-button--active' : 'ff-season-button'}
              onClick={() => setSeason(candidate)}
            >
              {candidate[0].toUpperCase() + candidate.slice(1)}
            </button>
          ))}
        </div>

        <div className="ff-selection-stats">
          <div><span>Lifecycle</span><strong>{selected.stage}</strong></div>
          <div><span>Planted</span><strong>{formatPlantDate(selected.plantedAt)}</strong></div>
          <div><span>Asset</span><strong>GLB</strong></div>
        </div>

        <small>
          Asset contract: one lifecycle GLB can contain all five stages. Stage roots use FF_Stage_*, with FF_TreeRoot / FF_Trunk / FF_BranchRoot / FF_Crown available for animation.
        </small>
      </section>
    </main>
  );
}
