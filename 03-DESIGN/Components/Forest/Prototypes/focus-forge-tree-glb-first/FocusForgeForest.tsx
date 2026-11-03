import { Suspense, StrictMode, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Html, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { Group, Object3D } from 'three';
import './FocusForgeForest.css';

/*
 * FOCUS FORGE — GLB-FIRST FOREST PROTOTYPE
 *
 * This file is intentionally self-contained so it can be copied into the real
 * Focus Forge app with minimal import work. The architecture is GLB-first:
 * production artists provide stage-specific models, while the procedural tree
 * remains only as a fallback for development before the art assets exist.
 *
 * Runtime flow:
 *   TreeDefinition -> TreeInstance -> TreeAsset -> TreeRig -> TreeMotion
 *   Season -> EnvironmentTheme -> terrain/decor/weather
 *
 * The renderer never stores world position or runtime state in a definition.
 * Definitions describe reusable design metadata; instances describe one tree.
 *
 * Complexity:
 * - Asset lookup: O(1) by stable id.
 * - Rig discovery: O(m) once per loaded GLB, where m = scene nodes.
 * - Motion: O(1) per active tree per frame.
 * - Forest placement/render dispatch: O(n) for n visible instances.
 * - Procedural fallback generation: O(b + c) per tree, where b = branches and
 *   c = foliage clusters; memoized by definition/stage/seed.
 * - Runtime space: O(n + loadedAssets + visibleDecorations).
 */

// -----------------------------------------------------------------------------
// CORE TYPES
// -----------------------------------------------------------------------------

export type TreeStage = 'sapling' | 'bush' | 'shrub' | 'small' | 'mature';
export const TREE_STAGES: readonly TreeStage[] = ['sapling', 'bush', 'shrub', 'small', 'mature'];

export type Season = 'summer' | 'fall' | 'monsoon' | 'winter';

export type AssetSource = 'glb' | 'procedural';

export interface TreeRigContract {
  // These node names are the optional artist-facing contract inside Blender.
  root?: string;
  trunk?: string;
  branches?: string;
  crown?: string;
}

export interface TreePhysicsConfig {
  stiffness: number;
  damping: number;
  clickImpulse: number;
  maxBend: number;
  idleAmplitude: number;
  idleSpeed: number;
  branchMultiplier: number;
  foliageMultiplier: number;
  settleSpeed: number;
}

export interface TreeStageDefinition {
  // Production stages point at optimized GLB files. Null means the procedural
  // fallback is used; there is deliberately no fake GLB file in this prototype.
  model: string | null;
  height: number;
  canopyWidth: number;
  branchCount: number;
  secondaryBranchFactor: number;
  foliageClusterCount: number;
  trunkRadius: number;
  droop: number;
  rig: TreeRigContract;
  lod?: { near?: string | null; mid?: string | null; far?: string | null };
}

export interface TreeSeasonVisual {
  canopyPrimary: string;
  canopySecondary: string;
  bark: string;
  barkDark: string;
  flower?: string;
  fruit?: string;
  moss?: string;
  leafDrop?: boolean;
  frost?: boolean;
  canopyOpacity?: number;
}

export interface TreeDefinition {
  id: string;
  name: string;
  family: 'deciduous' | 'conifer' | 'blossom' | 'tropical';
  assetSource: AssetSource;
  physics: TreePhysicsConfig;
  baseScaleRange: [number, number];
  rotationVariance: number;
  stages: Record<TreeStage, TreeStageDefinition>;
  seasonalVisuals: Record<Season, TreeSeasonVisual>;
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
  growth: number;
  alive: boolean;
}

interface MotionState {
  bend: number;
  velocity: number;
  clickKick: number;
  clickGrow: number;
}

interface AssetRecord {
  id: string;
  url: string;
  kind: 'tree-stage';
}

const STAGE_INDEX: Record<TreeStage, number> = {
  sapling: 0,
  bush: 1,
  shrub: 2,
  small: 3,
  mature: 4,
};

// -----------------------------------------------------------------------------
// STABLE ASSET REGISTRY
// -----------------------------------------------------------------------------
// This is the loading boundary. Tree definitions reference stable IDs/paths;
// rendering code never needs species-specific asset-loading branches.

export const ASSET_REGISTRY: Record<string, AssetRecord> = {};

function registerTreeStageAssets(definition: TreeDefinition) {
  TREE_STAGES.forEach((stage) => {
    const url = definition.stages[stage].model;
    if (url) {
      ASSET_REGISTRY[`${definition.id}:${stage}`] = {
        id: `${definition.id}:${stage}`,
        url,
        kind: 'tree-stage',
      };
    }
  });
}

// -----------------------------------------------------------------------------
// TREE DEFINITIONS
// -----------------------------------------------------------------------------

function makeStages(base: {
  height: number;
  canopyWidth: number;
  branchCount: number;
  secondaryBranchFactor: number;
  foliageClusterCount: number;
  trunkRadius: number;
  droop: number;
  rig?: TreeRigContract;
}): Record<TreeStage, TreeStageDefinition> {
  const multipliers = [0.18, 0.34, 0.52, 0.74, 1];
  const branchMultipliers = [0.0, 0.28, 0.52, 0.78, 1];
  const foliageMultipliers = [0.04, 0.24, 0.5, 0.76, 1];

  return Object.fromEntries(
    TREE_STAGES.map((stage, index) => [
      stage,
      {
        model: null,
        height: base.height * multipliers[index],
        canopyWidth: base.canopyWidth * multipliers[index],
        branchCount: Math.max(0, Math.round(base.branchCount * branchMultipliers[index])),
        secondaryBranchFactor: base.secondaryBranchFactor,
        foliageClusterCount: Math.max(0, Math.round(base.foliageClusterCount * foliageMultipliers[index])),
        trunkRadius: Math.max(0.025, base.trunkRadius * (0.38 + index * 0.155)),
        droop: base.droop,
        rig: base.rig ?? {},
        lod: { near: null, mid: null, far: null },
      },
    ]),
  ) as Record<TreeStage, TreeStageDefinition>;
}

const OAK: TreeDefinition = {
  id: 'oak',
  name: 'English Oak',
  family: 'deciduous',
  assetSource: 'glb',
  physics: {
    stiffness: 8.5,
    damping: 4.0,
    clickImpulse: 2.3,
    maxBend: 0.18,
    idleAmplitude: 0.018,
    idleSpeed: 0.74,
    branchMultiplier: 1.13,
    foliageMultiplier: 1.28,
    settleSpeed: 15,
  },
  baseScaleRange: [0.92, 1.08],
  rotationVariance: 0.22,
  stages: makeStages({
    height: 3.9,
    canopyWidth: 1.75,
    branchCount: 12,
    secondaryBranchFactor: 0.58,
    foliageClusterCount: 26,
    trunkRadius: 0.19,
    droop: 0.04,
    rig: { root: 'FF_TreeRoot', trunk: 'FF_Trunk', branches: 'FF_BranchRoot', crown: 'FF_Crown' },
  }),
  seasonalVisuals: {
    summer: { canopyPrimary: '#3c7f2c', canopySecondary: '#6fa53d', bark: '#654225', barkDark: '#472c18', flower: undefined, fruit: '#9b6a2e' },
    fall: { canopyPrimary: '#b66b24', canopySecondary: '#d59b34', bark: '#654225', barkDark: '#472c18', leafDrop: true },
    monsoon: { canopyPrimary: '#2d7a38', canopySecondary: '#4ca04b', bark: '#5c4229', barkDark: '#3e2b1c', moss: '#4f7a42' },
    winter: { canopyPrimary: '#807b5d', canopySecondary: '#aaa58a', bark: '#5a4028', barkDark: '#3d291a', leafDrop: true, frost: true, canopyOpacity: 0.34 },
  },
};

registerTreeStageAssets(OAK);

export const TREE_REGISTRY: Record<string, TreeDefinition> = { oak: OAK };

// -----------------------------------------------------------------------------
// DETERMINISTIC VARIATION
// -----------------------------------------------------------------------------

function hash01(seed: number): number {
  let value = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  value ^= value >>> 13;
  value = Math.imul(value, 0xc2b2ae35);
  value ^= value >>> 16;
  return (value >>> 0) / 4294967295;
}

function signed(seed: number): number {
  return hash01(seed) * 2 - 1;
}

function range(seed: number, min: number, max: number): number {
  return min + (max - min) * hash01(seed);
}

// -----------------------------------------------------------------------------
// PHYSICS
// -----------------------------------------------------------------------------

function stepMotion(state: MotionState, physics: TreePhysicsConfig, delta: number): MotionState {
  const dt = Math.min(delta, 1 / 30);
  const springForce = -physics.stiffness * state.bend;
  const dampingForce = -physics.damping * state.velocity;
  const nextVelocity = state.velocity + (springForce + dampingForce) * dt;

  return {
    bend: THREE.MathUtils.clamp(state.bend + nextVelocity * dt, -physics.maxBend, physics.maxBend),
    velocity: nextVelocity,
    clickKick: Math.max(0, state.clickKick - dt * 5.5),
    clickGrow: Math.max(0, state.clickGrow - dt * physics.settleSpeed),
  };
}

// -----------------------------------------------------------------------------
// GLB RIG DISCOVERY
// -----------------------------------------------------------------------------

function findNamedObject(scene: Object3D, name?: string): Object3D | null {
  if (!name) return null;
  let found: Object3D | null = null;
  scene.traverse((object) => {
    if (!found && object.name === name) found = object;
  });
  return found;
}

function cloneScene(scene: Object3D): Object3D {
  const clone = scene.clone(true);
  clone.traverse((object) => {
    object.castShadow = true;
    object.receiveShadow = true;
  });
  return clone;
}

function AuthoredTreeModel({ stage, url, physics, hovered }: { stage: TreeStageDefinition; url: string; physics: TreePhysicsConfig; hovered: boolean }) {
  const { scene } = useGLTF(url);
  const clone = useMemo(() => cloneScene(scene), [scene]);
  const rig = useMemo(() => ({
    root: findNamedObject(clone, stage.rig.root),
    trunk: findNamedObject(clone, stage.rig.trunk),
    branches: findNamedObject(clone, stage.rig.branches),
    crown: findNamedObject(clone, stage.rig.crown),
  }), [clone, stage.rig]);

  useFrame(({ clock }, delta) => {
    const idle = Math.sin(clock.elapsedTime * physics.idleSpeed) * physics.idleAmplitude;
    const hoverWave = hovered ? Math.sin(clock.elapsedTime * 5.6) * physics.idleAmplitude * 1.45 : 0;
    const bend = idle + hoverWave;
    const smoothing = 1 - Math.exp(-10 * delta);

    for (const [object, multiplier] of [
      [rig.trunk, 1],
      [rig.branches, physics.branchMultiplier],
      [rig.crown, physics.foliageMultiplier],
    ] as Array<[Object3D | null, number]>) {
      if (!object) continue;
      object.rotation.z += (bend * multiplier - object.rotation.z) * smoothing;
    }
  });

  return <primitive object={clone} />;
}

// -----------------------------------------------------------------------------
// PROCEDURAL FALLBACK GEOMETRY
// -----------------------------------------------------------------------------
// This exists to make the interaction engine testable before the production GLBs
// arrive. It intentionally uses a real branch hierarchy instead of a single cone.

function cylinderBetween(a: THREE.Vector3, b: THREE.Vector3, radiusTop: number, radiusBottom: number, segments = 8) {
  const midpoint = a.clone().add(b).multiplyScalar(0.5);
  const direction = b.clone().sub(a);
  const length = direction.length();
  const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, length, segments);
  geometry.translate(0, length / 2, 0);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  geometry.applyQuaternion(quaternion);
  geometry.translate(midpoint.x, midpoint.y, midpoint.z);
  return geometry;
}

interface BranchSegment {
  id: number;
  start: THREE.Vector3;
  end: THREE.Vector3;
  thickness: number;
  depth: number;
}

function buildBranchHierarchy(tree: TreeDefinition, stage: TreeStageDefinition, seed: number): BranchSegment[] {
  const primary: BranchSegment[] = [];
  const count = stage.branchCount;

  for (let i = 0; i < count; i += 1) {
    const localSeed = seed + i * 941;
    const azimuth = (i / Math.max(1, count)) * Math.PI * 2 + signed(localSeed) * 0.18;
    const originY = stage.height * range(localSeed + 1, 0.47, 0.78);
    const pitch = range(localSeed + 2, 0.18, 0.52);
    const length = stage.canopyWidth * range(localSeed + 3, 0.48, 0.78);
    const start = new THREE.Vector3(0, originY, 0);
    const end = new THREE.Vector3(
      Math.cos(azimuth) * Math.cos(pitch) * length,
      originY + Math.sin(pitch) * length - stage.droop * length,
      Math.sin(azimuth) * Math.cos(pitch) * length,
    );
    primary.push({
      id: i,
      start,
      end,
      thickness: Math.max(0.028, stage.trunkRadius * range(localSeed + 4, 0.24, 0.36)),
      depth: 1,
    });
  }

  if (stage.secondaryBranchFactor <= 0 || stage.branchCount === 0) return primary;

  const secondary: BranchSegment[] = [];
  const perBranch = Math.max(1, Math.round(stage.secondaryBranchFactor * 4));

  primary.forEach((branch, branchIndex) => {
    for (let child = 0; child < perBranch; child += 1) {
      const t = range(seed + branchIndex * 73 + child * 19, 0.38, 0.83);
      const start = branch.start.clone().lerp(branch.end, t);
      const localSeed = seed + branchIndex * 137 + child * 31;
      const bend = new THREE.Vector3(
        signed(localSeed) * 0.32,
        range(localSeed + 2, 0.12, 0.42),
        signed(localSeed + 3) * 0.32,
      );
      const direction = branch.end.clone().sub(branch.start).normalize();
      const end = start.clone().add(direction.multiplyScalar(branch.end.distanceTo(branch.start) * range(localSeed + 4, 0.26, 0.4))).add(bend);
      secondary.push({
        id: 1000 + branchIndex * 20 + child,
        start,
        end,
        thickness: branch.thickness * 0.46,
        depth: 2,
      });
    }
  });

  return [...primary, ...secondary];
}

function FoliageCluster({ position, radius, colors, seed, season }: { position: [number, number, number]; radius: number; colors: [string, string]; seed: number; season: Season }) {
  const wobble = 0.86 + hash01(seed) * 0.28;
  const opacity = season === 'winter' ? 0.38 : 1;
  return (
    <group position={position} scale={wobble}>
      <mesh castShadow>
        <icosahedronGeometry args={[radius, 1]} />
        <meshStandardMaterial color={colors[0]} roughness={1} flatShading transparent opacity={opacity} />
      </mesh>
      <mesh position={[signed(seed + 1) * radius * 0.26, radius * 0.22, signed(seed + 2) * radius * 0.22]} castShadow>
        <icosahedronGeometry args={[radius * 0.67, 1]} />
        <meshStandardMaterial color={colors[1]} roughness={1} flatShading transparent opacity={opacity} />
      </mesh>
    </group>
  );
}

function SeasonalTreeDecor({ tree, stage, season, seed }: { tree: TreeDefinition; stage: TreeStageDefinition; season: Season; seed: number }) {
  const visual = tree.seasonalVisuals[season];
  const decorations = useMemo(() => {
    const items: Array<{ kind: 'leaf' | 'flower' | 'fruit' | 'moss'; position: [number, number, number]; scale: number }> = [];
    const count = Math.max(3, Math.round(stage.foliageClusterCount * 0.36));

    for (let i = 0; i < count; i += 1) {
      const theta = hash01(seed + i * 21) * Math.PI * 2;
      const radius = stage.canopyWidth * range(seed + i * 31, 0.34, 0.9);
      const y = stage.height * range(seed + i * 37, 0.52, 1.0);
      items.push({ kind: 'leaf', position: [Math.cos(theta) * radius, y, Math.sin(theta) * radius], scale: range(seed + i * 41, 0.4, 0.72) });
    }

    return items;
  }, [seed, stage.foliageClusterCount, stage.canopyWidth, stage.height]);

  return (
    <group>
      {decorations.map((item, index) => (
        <mesh key={index} position={item.position} scale={item.scale} castShadow>
          <sphereGeometry args={[0.06, 6, 4]} />
          <meshStandardMaterial color={visual.canopySecondary} roughness={1} transparent opacity={visual.canopyOpacity ?? 1} />
        </mesh>
      ))}

      {season === 'fall' && visual.leafDrop && Array.from({ length: Math.min(14, Math.max(4, stage.foliageClusterCount / 2)) }, (_, index) => {
        const theta = hash01(seed + 300 + index) * Math.PI * 2;
        const radius = range(seed + 500 + index, 0.4, stage.canopyWidth * 1.15);
        return (
          <mesh key={`fall-${index}`} position={[Math.cos(theta) * radius, range(seed + 700 + index, 0.08, stage.height * 0.8), Math.sin(theta) * radius]} rotation={[0.5, theta, 0.6]}>
            <planeGeometry args={[0.055, 0.055]} />
            <meshStandardMaterial color={index % 2 ? '#d28a25' : '#b64d28'} side={THREE.DoubleSide} roughness={1} />
          </mesh>
        );
      })}

      {season === 'monsoon' && visual.moss && (
        <mesh position={[0, stage.height * 0.32, stage.trunkRadius * 0.95]}>
          <sphereGeometry args={[stage.trunkRadius * 0.6, 7, 5]} />
          <meshStandardMaterial color={visual.moss} roughness={1} />
        </mesh>
      )}

      {season === 'winter' && visual.frost && stage.height > 1.2 && (
        <mesh position={[0, stage.height * 0.98, 0]} scale={[stage.canopyWidth * 0.28, 0.08, stage.canopyWidth * 0.28]}>
          <sphereGeometry args={[1, 10, 6]} />
          <meshStandardMaterial color="#e8f0ef" roughness={1} />
        </mesh>
      )}
    </group>
  );
}

function ProceduralTreeModel({ tree, stage, season, seed }: { tree: TreeDefinition; stage: TreeStageDefinition; season: Season; seed: number }) {
  const visual = tree.seasonalVisuals[season];
  const branches = useMemo(() => buildBranchHierarchy(tree, stage, seed), [tree, stage, seed]);
  const trunk = useMemo(() => {
    const segments = Math.max(2, Math.round(stage.height * 1.6));
    return Array.from({ length: segments }, (_, index) => {
      const t0 = index / segments;
      const t1 = (index + 1) / segments;
      const y0 = stage.height * t0;
      const y1 = stage.height * t1;
      const driftX = signed(seed + index * 17) * stage.trunkRadius * 0.38;
      const driftZ = signed(seed + index * 23) * stage.trunkRadius * 0.38;
      return {
        index,
        geometry: cylinderBetween(
          new THREE.Vector3(driftX, y0, driftZ),
          new THREE.Vector3(driftX * 0.55, y1, driftZ * 0.55),
          stage.trunkRadius * (1 - t1 * 0.23),
          stage.trunkRadius * (1 - t0 * 0.1),
          9,
        ),
      };
    });
  }, [seed, stage]);

  const foliage = useMemo(() => {
    if (stage.foliageClusterCount === 0) return [];
    return branches
      .filter((branch) => branch.depth === 2 || stage.branchCount < 4)
      .slice(0, Math.max(3, stage.foliageClusterCount))
      .map((branch, index) => ({
        position: [branch.end.x, branch.end.y, branch.end.z] as [number, number, number],
        radius: Math.max(0.11, stage.canopyWidth * range(seed + index * 13, 0.08, 0.15)),
      }));
  }, [branches, seed, stage]);

  return (
    <group>
      <group>
        {trunk.map(({ index, geometry }) => (
          <mesh key={index} geometry={geometry} castShadow receiveShadow>
            <meshStandardMaterial color={index % 3 === 0 ? visual.barkDark : visual.bark} roughness={0.96} />
          </mesh>
        ))}
      </group>

      <group>
        {branches.map((branch) => (
          <mesh key={branch.id} geometry={cylinderBetween(branch.start, branch.end, branch.thickness * 0.55, branch.thickness, 7)} castShadow>
            <meshStandardMaterial color={visual.bark} roughness={0.98} />
          </mesh>
        ))}
      </group>

      <group>
        {foliage.map((item, index) => (
          <FoliageCluster key={index} position={item.position} radius={item.radius} colors={[visual.canopyPrimary, visual.canopySecondary]} seed={seed + index * 47} season={season} />
        ))}
      </group>

      <SeasonalTreeDecor tree={tree} stage={stage} season={season} seed={seed} />
    </group>
  );
}

// -----------------------------------------------------------------------------
// TREE RENDERER
// -----------------------------------------------------------------------------

function TreeAsset({ tree, instance, season, hovered, setHovered, onClick }: { tree: TreeDefinition; instance: TreeInstance; season: Season; hovered: boolean; setHovered: (value: boolean) => void; onClick: () => void }) {
  const root = useRef<Group>(null);
  const motion = useRef<MotionState>({ bend: 0, velocity: 0, clickKick: 0, clickGrow: 0 });
  const activeScale = useRef(1);
  const activeBend = useRef(0);
  const stage = tree.stages[instance.stage];
  const visual = tree.seasonalVisuals[season];
  const source = stage.model ? 'glb' : 'procedural';
  const visualSeed = instance.seed;
  const instanceScale = useMemo(() => {
    const normalized = hash01(visualSeed);
    return instance.scale * THREE.MathUtils.lerp(tree.baseScaleRange[0], tree.baseScaleRange[1], normalized);
  }, [instance.scale, tree.baseScaleRange, visualSeed]);

  const click = () => {
    motion.current.clickKick = Math.min(1, motion.current.clickKick + 0.9);
    motion.current.clickGrow = Math.min(1, motion.current.clickGrow + 1);
    motion.current.velocity += tree.physics.clickImpulse * (hash01(instance.seed + 9) > 0.5 ? 1 : -1);
    onClick();
  };

  useFrame(({ clock }, delta) => {
    motion.current = stepMotion(motion.current, tree.physics, delta);
    const idle = Math.sin(clock.elapsedTime * tree.physics.idleSpeed + instance.seed * 0.14) * tree.physics.idleAmplitude;
    const hover = hovered ? Math.sin(clock.elapsedTime * 5.3 + instance.seed) * tree.physics.idleAmplitude * 1.6 : 0;
    const targetBend = motion.current.bend + idle + hover;
    const smoothing = 1 - Math.exp(-16 * delta);
    activeBend.current += (targetBend - activeBend.current) * smoothing;
    activeScale.current += ((1 + motion.current.clickGrow * 0.045) - activeScale.current) * (1 - Math.exp(-18 * delta));

    if (!root.current) return;
    const jitter = Math.sin(clock.elapsedTime * 42 + instance.seed) * motion.current.clickKick * 0.024;
    root.current.rotation.y = instance.rotationY + jitter;
    root.current.rotation.z = activeBend.current;
    root.current.scale.setScalar(instanceScale * activeScale.current);
  });

  return (
    <group
      ref={root}
      position={instance.position}
      onPointerEnter={(event) => { event.stopPropagation(); setHovered(true); }}
      onPointerLeave={(event) => { event.stopPropagation(); setHovered(false); }}
      onPointerDown={(event) => { event.stopPropagation(); click(); }}
    >
      {source === 'glb' && stage.model ? (
        <Suspense fallback={<ProceduralTreeModel tree={tree} stage={stage} season={season} seed={visualSeed} />}>
          <AuthoredTreeModel stage={stage} url={stage.model} physics={tree.physics} hovered={hovered} />
        </Suspense>
      ) : (
        <ProceduralTreeModel tree={tree} stage={stage} season={season} seed={visualSeed} />
      )}

      {/* Invisible interaction volume makes pointer targeting reliable even on sparse GLB foliage. */}
      <mesh position={[0, stage.height * 0.55, 0]} visible={false} onClick={(event) => { event.stopPropagation(); click(); }}>
        <cylinderGeometry args={[Math.max(0.35, stage.canopyWidth * 0.46), Math.max(0.22, stage.trunkRadius * 2), stage.height, 10]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>

      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[Math.max(0.22, stage.canopyWidth * 0.28), 24]} />
        <meshStandardMaterial color="#1a2614" transparent opacity={0.14} depthWrite={false} />
      </mesh>

      {/* Seasonal tree accents live on the tree instance rather than the terrain, so
          fall leaves, monsoon moss, and winter frost travel with the tree asset. */}
      {visual.fruit && instance.stage === 'mature' && season === 'summer' && (
        <mesh position={[0, stage.height * 0.72, stage.canopyWidth * 0.52]}>
          <sphereGeometry args={[0.07, 8, 6]} />
          <meshStandardMaterial color={visual.fruit} roughness={0.9} />
        </mesh>
      )}

      {instance.alive && hovered && (
        <Html position={[0, stage.height + 0.35, 0]} center distanceFactor={7} zIndexRange={[5, 10]}>
          <div className="tree-popover" onPointerDown={(event) => event.stopPropagation()}>
            <span className="tree-popover__eyebrow">PLANTED TREE</span>
            <strong>{tree.name}</strong>
            <span>{new Date(instance.plantedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          </div>
        </Html>
      )}
    </group>
  );
}

// -----------------------------------------------------------------------------
// 3D TERRAIN / SEASON SYSTEM
// -----------------------------------------------------------------------------

const SEASONS: Record<Season, {
  sky: string;
  fog: string;
  soil: string;
  soilEdge: string;
  grass: string;
  grassDark: string;
  sun: number;
  environment: 'forest' | 'sunset' | 'apartment';
}> = {
  summer: { sky: '#87bdab', fog: '#87bdab', soil: '#6d4523', soilEdge: '#4c321d', grass: '#3da44d', grassDark: '#2e7a3a', sun: 2.25, environment: 'forest' },
  fall: { sky: '#bd9b78', fog: '#bd9b78', soil: '#6a4323', soilEdge: '#4a301d', grass: '#71883d', grassDark: '#5c6d33', sun: 2.0, environment: 'sunset' },
  monsoon: { sky: '#6b8990', fog: '#6b8990', soil: '#513b29', soilEdge: '#35271e', grass: '#287f55', grassDark: '#1e5b40', sun: 1.55, environment: 'forest' },
  winter: { sky: '#b8c9cf', fog: '#b8c9cf', soil: '#6a6054', soilEdge: '#50483f', grass: '#d9e5e2', grassDark: '#b9cecb', sun: 1.6, environment: 'apartment' },
};

function GroundDetails({ season }: { season: Season }) {
  const config = SEASONS[season];
  const details = useMemo(() => Array.from({ length: 26 }, (_, index) => ({
    id: index,
    x: signed(index * 13 + 5) * 3.55,
    z: signed(index * 17 + 7) * 2.45,
    scale: range(index * 23 + 11, 0.55, 1.2),
    angle: range(index * 29 + 13, 0, Math.PI * 2),
  })), []);

  return (
    <group>
      {details.map((detail) => {
        if (season === 'winter') {
          return (
            <mesh key={detail.id} position={[detail.x, 0.2, detail.z]} rotation={[-Math.PI / 2, 0, detail.angle]} scale={detail.scale}>
              <planeGeometry args={[0.14, 0.06]} />
              <meshStandardMaterial color="#eef6f5" transparent opacity={0.7} />
            </mesh>
          );
        }
        if (season === 'monsoon') {
          return (
            <mesh key={detail.id} position={[detail.x, 0.215, detail.z]} scale={detail.scale}>
              <dodecahedronGeometry args={[0.06, 0]} />
              <meshStandardMaterial color={indexColor(detail.id, '#3f7b51', '#6c965f')} roughness={1} />
            </mesh>
          );
        }
        return (
          <mesh key={detail.id} position={[detail.x, 0.205, detail.z]} rotation={[-Math.PI / 2, 0, detail.angle]} scale={detail.scale}>
            <planeGeometry args={[0.12, 0.055]} />
            <meshStandardMaterial color={season === 'fall' ? indexColor(detail.id, '#c8712d', '#d69b32') : config.grassDark} transparent opacity={0.85} side={THREE.DoubleSide} />
          </mesh>
        );
      })}
    </group>
  );
}

function indexColor(index: number, a: string, b: string) {
  return index % 2 ? a : b;
}

function Rain({ active }: { active: boolean }) {
  const positions = useMemo(() => {
    const values = new Float32Array(170 * 3);
    for (let i = 0; i < 170; i += 1) {
      values[i * 3] = signed(i + 30) * 4.2;
      values[i * 3 + 1] = 0.4 + hash01(i + 70) * 4.2;
      values[i * 3 + 2] = signed(i + 110) * 3.3;
    }
    return values;
  }, []);

  const points = useRef<THREE.Points>(null);
  useFrame(({ clock }) => {
    if (!points.current || !active) return;
    const position = points.current.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i += 1) {
      const y = (position.getY(i) - clock.getDelta() * 3.7 + 4.2) % 4.2;
      position.setY(i, y < 0 ? y + 4.2 : y);
    }
    position.needsUpdate = true;
  });

  if (!active) return null;
  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} count={170} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color="#d9edf4" size={0.045} transparent opacity={0.6} depthWrite={false} />
    </points>
  );
}

function Snow({ active }: { active: boolean }) {
  const positions = useMemo(() => {
    const values = new Float32Array(90 * 3);
    for (let i = 0; i < 90; i += 1) {
      values[i * 3] = signed(i + 200) * 4.1;
      values[i * 3 + 1] = 0.4 + hash01(i + 240) * 4;
      values[i * 3 + 2] = signed(i + 280) * 3.2;
    }
    return values;
  }, []);
  if (!active) return null;
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} count={90} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color="#ffffff" size={0.07} transparent opacity={0.84} depthWrite={false} />
    </points>
  );
}

function ForestTerrain({ season }: { season: Season }) {
  const config = SEASONS[season];
  return (
    <group>
      {/* The world is a shallow 3D terrain slab, not a flat UI card. */}
      <mesh position={[0, -0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[8.3, 0.5, 6.2]} />
        <meshStandardMaterial color={config.soilEdge} roughness={1} />
      </mesh>
      <mesh position={[0, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[8, 0.34, 5.96]} />
        <meshStandardMaterial color={config.soil} roughness={0.98} />
      </mesh>
      <mesh position={[0, 0.19, 0]} receiveShadow castShadow>
        <boxGeometry args={[7.9, 0.11, 5.85]} />
        <meshStandardMaterial color={config.grass} roughness={1} />
      </mesh>
      <GroundDetails season={season} />
      <Rain active={season === 'monsoon'} />
      <Snow active={season === 'winter'} />
    </group>
  );
}

// -----------------------------------------------------------------------------
// FOREST WORLD
// -----------------------------------------------------------------------------

const DEMO_INSTANCES: TreeInstance[] = [
  { id: 'oak-001', definitionId: 'oak', stage: 'mature', plantedAt: '2026-08-04T09:30:00Z', position: [-2.45, 0.24, 0.32], rotationY: 0.18, scale: 0.95, seed: 17, growth: 1, alive: true },
  { id: 'oak-002', definitionId: 'oak', stage: 'small', plantedAt: '2026-08-21T15:12:00Z', position: [-0.15, 0.24, -0.85], rotationY: -0.2, scale: 0.9, seed: 61, growth: 0.84, alive: true },
  { id: 'oak-003', definitionId: 'oak', stage: 'shrub', plantedAt: '2026-07-13T11:02:00Z', position: [2.05, 0.24, 0.12], rotationY: 0.32, scale: 0.94, seed: 103, growth: 0.61, alive: true },
  { id: 'oak-004', definitionId: 'oak', stage: 'bush', plantedAt: '2026-09-01T18:40:00Z', position: [-0.7, 0.24, 1.46], rotationY: 0.3, scale: 0.84, seed: 144, growth: 0.39, alive: true },
  { id: 'oak-005', definitionId: 'oak', stage: 'sapling', plantedAt: '2026-09-03T12:48:00Z', position: [1.35, 0.24, 1.52], rotationY: -0.12, scale: 0.82, seed: 191, growth: 0.18, alive: true },
];

function ForestWorld({ season, selectedId, setSelectedId }: { season: Season; selectedId: string; setSelectedId: (id: string) => void }) {
  return (
    <>
      <color attach="background" args={[SEASONS[season].sky]} />
      <fog attach="fog" args={[SEASONS[season].fog, 7.5, 17]} />
      <ambientLight intensity={SEASONS[season].sun * 0.45} />
      <directionalLight
        castShadow
        intensity={SEASONS[season].sun}
        position={[4.5, 8, 5]}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0002}
      />
      <Environment preset={SEASONS[season].environment} background={false} />

      <ForestTerrain season={season} />
      {DEMO_INSTANCES.map((instance) => {
        const tree = TREE_REGISTRY[instance.definitionId];
        return (
          <TreeAsset
            key={instance.id}
            tree={tree}
            instance={instance}
            season={season}
            hovered={hoveredId === instance.id}
            setHovered={(value) => setHoveredId(value ? instance.id : null)}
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
        minPolarAngle={Math.PI * 0.3}
        maxPolarAngle={Math.PI * 0.46}
      />
    </>
  );
}

// -----------------------------------------------------------------------------
// DEMO APP
// -----------------------------------------------------------------------------

function App() {
  const [season, setSeason] = useState<Season>('summer');
  const [selectedId, setSelectedId] = useState(DEMO_INSTANCES[0].id);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const selected = DEMO_INSTANCES.find((instance) => instance.id === selectedId) ?? DEMO_INSTANCES[0];
  const selectedTree = TREE_REGISTRY[selected.definitionId];
  const selectedStage = selectedTree.stages[selected.stage];
  const assetKey = `${selected.definitionId}:${selected.stage}`;
  const registeredAsset = ASSET_REGISTRY[assetKey];

  return (
    <main className="ff-shell">
      <section className="ff-scene">
        <Canvas
          shadows
          dpr={[1, 1.75]}
          camera={{ position: [7.1, 5.55, 8.1], fov: 39, near: 0.1, far: 40 }}
        >
          <ForestWorld season={season} selectedId={selectedId} setSelectedId={setSelectedId} />
        </Canvas>
      </section>

      <section className="ff-panel">
        <span className="ff-panel__eyebrow">FOCUS FORGE · GLB-FIRST TREE ENGINE</span>
        <h1>{selectedTree.name}</h1>
        <p>
          This demo is the runtime shell for artist-authored 3D trees. Replace a stage&apos;s model path with a production GLB and the same lifecycle, interaction, seasonal, and world systems continue to work.
        </p>

        <div className="ff-season-row">
          {(Object.keys(SEASONS) as Season[]).map((candidate) => (
            <button key={candidate} className={candidate === season ? 'ff-season ff-season--active' : 'ff-season'} onClick={() => setSeason(candidate)}>
              {candidate[0].toUpperCase() + candidate.slice(1)}
            </button>
          ))}
        </div>

        <div className="ff-stats">
          <div><span>Lifecycle</span><strong>{selected.stage}</strong></div>
          <div><span>Planted</span><strong>{new Date(selected.plantedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</strong></div>
          <div><span>Asset</span><strong>{registeredAsset ? 'GLB' : 'Fallback'}</strong></div>
        </div>

        <small>
          GLB rig contract: optional nodes named FF_TreeRoot, FF_Trunk, FF_BranchRoot, FF_Crown. The current fallback remains for development only.
        </small>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
