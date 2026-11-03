import { StrictMode, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls, RoundedBox, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { Group, Object3D } from 'three';
import './styles.css';

// ============================================================================
// FOCUS FORGE — STRUCTURED 3D FOREST PROTOTYPE
//
// This version deliberately stays compact: one TSX file contains the entire
// prototype architecture and one CSS file styles the small debug interface.
//
// The important change is ART STRUCTURE, not just more polygons:
//   trunk → primary branches → secondary branches → twigs → foliage/decor
//
// Production GLB assets can replace the procedural renderer through the same
// TreeStageDefinition.model boundary without changing forest logic.
//
// Complexity:
// - Deterministic tree structure generation: O(branches + foliage clusters),
//   memoized per tree/stage/seed.
// - Tree animation: O(1) math per active tree each frame; no React state is
//   written in the animation loop.
// - Tile decoration: O(decor count) once per season change.
// - Rendering: O(visible scene objects); future LOD/instancing can reduce this.
// ============================================================================

// -----------------------------------------------------------------------------
// CORE TYPES
// -----------------------------------------------------------------------------

export type TreeStage = 'sapling' | 'bush' | 'shrub' | 'small' | 'mature';
export type Season = 'summer' | 'fall' | 'monsoon' | 'winter';

const TREE_STAGES: readonly TreeStage[] = ['sapling', 'bush', 'shrub', 'small', 'mature'];
const SEASONS: readonly Season[] = ['summer', 'fall', 'monsoon', 'winter'];

interface TreePhysicsConfig {
  stiffness: number;
  damping: number;
  hoverImpulse: number;
  maxBend: number;
  idleAmplitude: number;
  idleSpeed: number;
  branchMultiplier: number;
  foliageMultiplier: number;
  responseSpeed: number;
}

interface TreeStructureConfig {
  trunkSegments: number;
  primaryBranches: number;
  secondaryBranches: number;
  branchTwigs: number;
  branchSpread: number;
  taper: number;
  crownLift: number;
  crownWidth: number;
  crownDepth: number;
  barkWidth: number;
  canopyStyle: 'rounded' | 'upright' | 'layered' | 'weeping' | 'umbrella' | 'irregular';
}

interface TreeStageDefinition {
  model: string | null;
  height: number;
  foliageDensity: number;
  branchScale: number;
  leafScale: number;
  structure: Partial<TreeStructureConfig>;
}

interface TreeVisualConfig {
  bark: string;
  barkDark: string;
  leaves: string;
  leavesLight: string;
  leavesFall: string;
  flower?: string;
  trunkTexture: 'smooth' | 'ridged' | 'mottled';
}

interface TreeDefinition {
  id: string;
  name: string;
  family: 'deciduous' | 'conifer' | 'blossom' | 'tropical';
  physics: TreePhysicsConfig;
  visual: TreeVisualConfig;
  structure: TreeStructureConfig;
  stages: Record<TreeStage, TreeStageDefinition>;
}

interface TreeInstance {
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

interface BranchNode {
  id: string;
  parentId: string | null;
  depth: 0 | 1 | 2 | 3;
  start: THREE.Vector3;
  end: THREE.Vector3;
  radius: number;
  rotationY: number;
  rotationX: number;
  childIds: string[];
}

interface SeasonTheme {
  sky: string;
  fog: string;
  grass: string;
  grassDark: string;
  soil: string;
  soilEdge: string;
  light: number;
  shadowStrength: number;
  treeLeafTint: string;
  treeLeafTint2: string;
  treeFlowerTint: string;
  puddle: boolean;
  snow: boolean;
  fallingLeaves: boolean;
  rain: boolean;
  groundDecor: 'flowers' | 'leaves' | 'moss' | 'snow';
}

const STAGE_PROGRESS: Record<TreeStage, number> = {
  sapling: 0.2,
  bush: 0.36,
  shrub: 0.54,
  small: 0.76,
  mature: 1,
};

const SEASON_THEME: Record<Season, SeasonTheme> = {
  summer: {
    sky: '#7eb8a5', fog: '#7eb8a5', grass: '#48a94d', grassDark: '#2f7b38', soil: '#76502b', soilEdge: '#5b3d22',
    light: 2.8, shadowStrength: 0.26, treeLeafTint: '#4a922f', treeLeafTint2: '#83b94c', treeFlowerTint: '#f4d16e',
    puddle: false, snow: false, fallingLeaves: false, rain: false, groundDecor: 'flowers',
  },
  fall: {
    sky: '#b58f72', fog: '#b58f72', grass: '#8c973e', grassDark: '#6a742d', soil: '#6b4223', soilEdge: '#4b2f1b',
    light: 2.35, shadowStrength: 0.3, treeLeafTint: '#b86b2b', treeLeafTint2: '#e09a45', treeFlowerTint: '#c6503a',
    puddle: false, snow: false, fallingLeaves: true, rain: false, groundDecor: 'leaves',
  },
  monsoon: {
    sky: '#6f8581', fog: '#6f8581', grass: '#277d4b', grassDark: '#1f5e3b', soil: '#5e4c2f', soilEdge: '#453820',
    light: 1.85, shadowStrength: 0.38, treeLeafTint: '#2f934d', treeLeafTint2: '#63b96b', treeFlowerTint: '#b3d9a2',
    puddle: true, snow: false, fallingLeaves: false, rain: true, groundDecor: 'moss',
  },
  winter: {
    sky: '#b6c7ca', fog: '#b6c7ca', grass: '#d3dfdc', grassDark: '#b9cac7', soil: '#74614c', soilEdge: '#5f5040',
    light: 1.75, shadowStrength: 0.2, treeLeafTint: '#dfe7e4', treeLeafTint2: '#eef4f1', treeFlowerTint: '#f8fbfa',
    puddle: false, snow: true, fallingLeaves: false, rain: false, groundDecor: 'snow',
  },
};

// -----------------------------------------------------------------------------
// DETERMINISTIC RANDOMNESS
// -----------------------------------------------------------------------------

function seeded01(seed: number): number {
  let value = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  value ^= value >>> 13;
  value = Math.imul(value, 0xc2b2ae35);
  value ^= value >>> 16;
  return (value >>> 0) / 4294967295;
}

function seededSigned(seed: number): number {
  return seeded01(seed) * 2 - 1;
}

function seededRange(seed: number, min: number, max: number): number {
  return min + seeded01(seed) * (max - min);
}

// -----------------------------------------------------------------------------
// TREE REGISTRY
// -----------------------------------------------------------------------------

function buildStages(baseHeight: number, baseDensity: number, structure: Partial<TreeStructureConfig>, modelByStage: Partial<Record<TreeStage, string | null>> = {}) {
  const multipliers = [0.22, 0.37, 0.54, 0.76, 1];
  return Object.fromEntries(
    TREE_STAGES.map((stage, index) => {
      const multiplier = multipliers[index];
      return [stage, {
        model: modelByStage[stage] ?? null,
        height: baseHeight * multiplier,
        foliageDensity: Math.max(0.08, baseDensity * multiplier),
        branchScale: 0.25 + multiplier * 0.75,
        leafScale: 0.42 + multiplier * 0.58,
        structure,
      } satisfies TreeStageDefinition];
    }),
  ) as Record<TreeStage, TreeStageDefinition>;
}

const TREE_REGISTRY: Record<string, TreeDefinition> = {
  oak: {
    id: 'oak', name: 'English Oak', family: 'deciduous',
    physics: { stiffness: 9, damping: 4, hoverImpulse: 2.2, maxBend: 0.17, idleAmplitude: 0.014, idleSpeed: 0.62, branchMultiplier: 1.18, foliageMultiplier: 1.35, responseSpeed: 12 },
    visual: { bark: '#705038', barkDark: '#4c321f', leaves: '#4b8c2e', leavesLight: '#83b84c', leavesFall: '#cb7c2e', flower: '#f4d16e', trunkTexture: 'ridged' },
    structure: { trunkSegments: 8, primaryBranches: 7, secondaryBranches: 3, branchTwigs: 2, branchSpread: 1.25, taper: 0.22, crownLift: 0.68, crownWidth: 1.7, crownDepth: 1.45, barkWidth: 0.18, canopyStyle: 'rounded' },
    stages: buildStages(4.2, 1.2, {}),
  },
  birch: {
    id: 'birch', name: 'Silver Birch', family: 'deciduous',
    physics: { stiffness: 7, damping: 3, hoverImpulse: 2.8, maxBend: 0.22, idleAmplitude: 0.022, idleSpeed: 0.92, branchMultiplier: 1.26, foliageMultiplier: 1.42, responseSpeed: 14 },
    visual: { bark: '#e8e1d5', barkDark: '#8e8a7a', leaves: '#63a33f', leavesLight: '#99c75f', leavesFall: '#e3a048', flower: '#f1f4d9', trunkTexture: 'mottled' },
    structure: { trunkSegments: 9, primaryBranches: 8, secondaryBranches: 3, branchTwigs: 2, branchSpread: 1.08, taper: 0.18, crownLift: 0.75, crownWidth: 1.35, crownDepth: 1.2, barkWidth: 0.14, canopyStyle: 'upright' },
    stages: buildStages(4.45, 1.0, {}),
  },
  willow: {
    id: 'willow', name: 'Weeping Willow', family: 'deciduous',
    physics: { stiffness: 4.3, damping: 2.0, hoverImpulse: 3.1, maxBend: 0.3, idleAmplitude: 0.035, idleSpeed: 0.58, branchMultiplier: 1.44, foliageMultiplier: 1.55, responseSpeed: 11 },
    visual: { bark: '#62472f', barkDark: '#3d2b1c', leaves: '#6d9e49', leavesLight: '#a2c06a', leavesFall: '#c98335', flower: '#f3d89b', trunkTexture: 'ridged' },
    structure: { trunkSegments: 8, primaryBranches: 9, secondaryBranches: 3, branchTwigs: 2, branchSpread: 1.45, taper: 0.24, crownLift: 0.58, crownWidth: 1.85, crownDepth: 1.6, barkWidth: 0.2, canopyStyle: 'weeping' },
    stages: buildStages(4.05, 1.25, {}),
  },
  cherry: {
    id: 'cherry', name: 'Cherry Blossom', family: 'blossom',
    physics: { stiffness: 6.5, damping: 2.7, hoverImpulse: 2.7, maxBend: 0.24, idleAmplitude: 0.026, idleSpeed: 0.86, branchMultiplier: 1.3, foliageMultiplier: 1.5, responseSpeed: 13 },
    visual: { bark: '#644835', barkDark: '#402b20', leaves: '#70994f', leavesLight: '#a2bd6f', leavesFall: '#d77e45', flower: '#f4a8c4', trunkTexture: 'smooth' },
    structure: { trunkSegments: 8, primaryBranches: 7, secondaryBranches: 3, branchTwigs: 2, branchSpread: 1.3, taper: 0.23, crownLift: 0.66, crownWidth: 1.6, crownDepth: 1.42, barkWidth: 0.16, canopyStyle: 'rounded' },
    stages: buildStages(3.8, 1.3, {}),
  },
  pine: {
    id: 'pine', name: 'Scots Pine', family: 'conifer',
    physics: { stiffness: 10.5, damping: 4.4, hoverImpulse: 1.7, maxBend: 0.12, idleAmplitude: 0.012, idleSpeed: 0.64, branchMultiplier: 1.1, foliageMultiplier: 1.2, responseSpeed: 10 },
    visual: { bark: '#6e5038', barkDark: '#4a3525', leaves: '#2f6038', leavesLight: '#5e8b55', leavesFall: '#395c40', flower: '#b8d39b', trunkTexture: 'ridged' },
    structure: { trunkSegments: 9, primaryBranches: 8, secondaryBranches: 2, branchTwigs: 2, branchSpread: 0.84, taper: 0.18, crownLift: 0.58, crownWidth: 1.25, crownDepth: 1.1, barkWidth: 0.15, canopyStyle: 'layered' },
    stages: buildStages(4.55, 1.18, {}, {}),
  },
  acacia: {
    id: 'acacia', name: 'Umbrella Acacia', family: 'tropical',
    physics: { stiffness: 7.5, damping: 2.9, hoverImpulse: 2.4, maxBend: 0.21, idleAmplitude: 0.026, idleSpeed: 0.78, branchMultiplier: 1.26, foliageMultiplier: 1.35, responseSpeed: 12 },
    visual: { bark: '#67442b', barkDark: '#442b1a', leaves: '#5b9139', leavesLight: '#91b952', leavesFall: '#c67b30', flower: '#efe5aa', trunkTexture: 'mottled' },
    structure: { trunkSegments: 8, primaryBranches: 6, secondaryBranches: 4, branchTwigs: 2, branchSpread: 1.5, taper: 0.24, crownLift: 0.62, crownWidth: 1.9, crownDepth: 1.7, barkWidth: 0.2, canopyStyle: 'umbrella' },
    stages: buildStages(4.1, 1.12, {}),
  },
};

// -----------------------------------------------------------------------------
// STRUCTURAL TREE GENERATOR
// -----------------------------------------------------------------------------

function mergeStructure(tree: TreeDefinition, stage: TreeStageDefinition): TreeStructureConfig {
  return {
    ...tree.structure,
    ...stage.structure,
    primaryBranches: Math.max(0, Math.round(tree.structure.primaryBranches * stage.branchScale)),
    secondaryBranches: Math.max(0, Math.round(tree.structure.secondaryBranches * stage.branchScale)),
    branchTwigs: Math.max(0, Math.round(tree.structure.branchTwigs * stage.branchScale)),
    branchSpread: tree.structure.branchSpread * stage.branchScale,
    crownWidth: tree.structure.crownWidth * stage.branchScale,
    crownDepth: tree.structure.crownDepth * stage.branchScale,
  };
}

function makeCylinder(a: THREE.Vector3, b: THREE.Vector3, radius: number, segments = 8) {
  const direction = b.clone().sub(a);
  const length = direction.length();
  const geometry = new THREE.CylinderGeometry(Math.max(radius * 0.56, 0.012), radius, length, segments, 1, false);
  const midpoint = a.clone().add(b).multiplyScalar(0.5);
  geometry.translate(0, length / 2, 0);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
  geometry.translate(midpoint.x, midpoint.y, midpoint.z);
  return geometry;
}

function generateBranchNetwork(tree: TreeDefinition, stage: TreeStageDefinition, seed: number): BranchNode[] {
  const structure = mergeStructure(tree, stage);
  const nodes: BranchNode[] = [];
  const trunkHeight = stage.height * 0.84;
  const trunkSegments = Math.max(3, Math.round(structure.trunkSegments * (0.8 + stage.branchScale * 0.25)));

  // Trunk is represented as connected nodes. Child branches start on those
  // nodes, creating a true branch hierarchy instead of independent floating
  // cylinders.
  let previous = new THREE.Vector3(0, 0, 0);
  let trunkRadius = structure.barkWidth * (0.8 + stage.branchScale * 0.25);
  for (let i = 0; i < trunkSegments; i += 1) {
    const t = (i + 1) / trunkSegments;
    const next = new THREE.Vector3(
      seededSigned(seed + i * 17) * 0.035 * (1 - t),
      trunkHeight * t,
      seededSigned(seed + i * 23) * 0.035 * (1 - t),
    );
    const node: BranchNode = {
      id: `trunk-${i}`,
      parentId: i === 0 ? null : `trunk-${i - 1}`,
      depth: 0,
      start: previous.clone(),
      end: next.clone(),
      radius: trunkRadius,
      rotationY: 0,
      rotationX: 0,
      childIds: [],
    };
    nodes.push(node);
    if (i > 0) nodes[i - 1].childIds.push(node.id);
    previous = next;
    trunkRadius *= 1 - structure.taper / trunkSegments;
  }

  const trunkTop = nodes[nodes.length - 1];
  const primaryCount = Math.max(0, structure.primaryBranches);
  const primaryLevels = primaryCount ? Array.from({ length: primaryCount }, (_, index) => {
    const trunkIndex = Math.min(trunkSegments - 2, Math.floor((index + 1) / (primaryCount + 1) * trunkSegments));
    return { trunkIndex, index };
  }) : [];

  primaryLevels.forEach(({ trunkIndex, index }) => {
    const anchor = nodes[trunkIndex].end;
    const angle = (index / primaryCount) * Math.PI * 2 + seededSigned(seed + index * 31) * 0.2;
    const upward = 0.16 + seeded01(seed + index * 41) * 0.28;
    const length = Math.max(0.2, structure.branchSpread * (0.52 + seeded01(seed + index * 53) * 0.38) * stage.branchScale);
    const direction = new THREE.Vector3(Math.cos(angle), upward, Math.sin(angle)).normalize();
    const end = anchor.clone().add(direction.multiplyScalar(length));
    end.y += tree.family === 'tropical' ? 0.05 : seededSigned(seed + index * 61) * 0.05;
    if (tree.structure.canopyStyle === 'weeping') end.y -= length * 0.26;
    if (tree.structure.canopyStyle === 'umbrella') end.y += length * 0.16;

    const id = `p-${index}`;
    nodes.push({ id, parentId: nodes[trunkIndex].id, depth: 1, start: anchor.clone(), end, radius: structure.barkWidth * stage.branchScale * 0.45, rotationY: angle, rotationX: upward, childIds: [] });
    nodes[trunkIndex].childIds.push(id);

    const secondaries = structure.secondaryBranches;
    for (let second = 0; second < secondaries; second += 1) {
      const t = (second + 1) / (secondaries + 1);
      const secondaryStart = anchor.clone().lerp(end, t);
      const secondaryAngle = angle + (second % 2 ? 1 : -1) * (0.65 + seeded01(seed + index * 101 + second) * 0.42);
      const secondaryPitch = 0.18 + seeded01(seed + index * 107 + second) * 0.22;
      const secondaryLength = length * (0.38 + seeded01(seed + index * 113 + second) * 0.22);
      const secondaryDirection = new THREE.Vector3(Math.cos(secondaryAngle) * Math.cos(secondaryPitch), Math.sin(secondaryPitch), Math.sin(secondaryAngle) * Math.cos(secondaryPitch)).normalize();
      const secondaryEnd = secondaryStart.clone().add(secondaryDirection.multiplyScalar(secondaryLength));
      if (tree.structure.canopyStyle === 'weeping') secondaryEnd.y -= secondaryLength * 0.35;
      const sid = `p-${index}-s-${second}`;
      nodes.push({ id: sid, parentId: id, depth: 2, start: secondaryStart, end: secondaryEnd, radius: structure.barkWidth * stage.branchScale * 0.25, rotationY: secondaryAngle, rotationX: secondaryPitch, childIds: [] });
      const parentNode = nodes.find((node) => node.id === id);
      parentNode?.childIds.push(sid);

      for (let twig = 0; twig < structure.branchTwigs; twig += 1) {
        const twigT = (twig + 1) / (structure.branchTwigs + 1);
        const twigStart = secondaryStart.clone().lerp(secondaryEnd, twigT);
        const twigAngle = secondaryAngle + seededSigned(seed + index * 127 + second * 17 + twig) * 0.65;
        const twigPitch = 0.15 + seeded01(seed + index * 131 + second * 19 + twig) * 0.28;
        const twigLength = secondaryLength * (0.34 + seeded01(seed + index * 137 + second * 23 + twig) * 0.2);
        const twigDir = new THREE.Vector3(Math.cos(twigAngle) * Math.cos(twigPitch), Math.sin(twigPitch), Math.sin(twigAngle) * Math.cos(twigPitch)).normalize();
        const twigEnd = twigStart.clone().add(twigDir.multiplyScalar(twigLength));
        if (tree.structure.canopyStyle === 'weeping') twigEnd.y -= twigLength * 0.3;
        const tid = `p-${index}-s-${second}-t-${twig}`;
        nodes.push({ id: tid, parentId: sid, depth: 3, start: twigStart, end: twigEnd, radius: structure.barkWidth * stage.branchScale * 0.13, rotationY: twigAngle, rotationX: twigPitch, childIds: [] });
        const secondNode = nodes.find((node) => node.id === sid);
        secondNode?.childIds.push(tid);
      }
    }
  });

  // Some very young stages should still have a visible trunk, even when the
  // branch count rounds down to zero.
  if (nodes.length === 0 && trunkTop) nodes.push(trunkTop);
  return nodes;
}

// -----------------------------------------------------------------------------
// MATERIALS / SEASONAL TREE DECOR
// -----------------------------------------------------------------------------

function seasonLeafMaterial(tree: TreeDefinition, season: Season) {
  const theme = SEASON_THEME[season];
  if (season === 'fall') return { primary: tree.visual.leavesFall, secondary: '#efb04b' };
  if (season === 'winter') return { primary: '#d8e0dd', secondary: '#edf3ef' };
  if (season === 'monsoon') return { primary: theme.treeLeafTint, secondary: theme.treeLeafTint2 };
  return { primary: tree.visual.leaves, secondary: tree.visual.leavesLight };
}

function BarkMaterial({ color, dark, texture }: { color: string; dark: string; texture: TreeVisualConfig['trunkTexture'] }) {
  if (texture === 'mottled') {
    return <meshStandardMaterial color={color} roughness={0.94} metalness={0.02} />;
  }
  return <meshStandardMaterial color={color === dark ? dark : color} roughness={0.97} metalness={0.01} />;
}

function LeafCluster({ position, radius, primary, secondary, seed, season, family, hanging = false }: {
  position: [number, number, number]; radius: number; primary: string; secondary: string; seed: number; season: Season; family: TreeDefinition['family']; hanging?: boolean;
}) {
  const clusterCount = family === 'conifer' ? 2 : 3;
  const scale = 0.84 + seeded01(seed) * 0.26;
  return (
    <group position={position} scale={scale}>
      {Array.from({ length: clusterCount }, (_, index) => {
        const offset = index - (clusterCount - 1) / 2;
        const local = seededRange(seed + index * 13, -0.32, 0.32);
        return (
          <mesh key={index} position={[offset * radius * 0.42, local * radius * 0.55, seededSigned(seed + index * 19) * radius * 0.22]} castShadow>
            {family === 'conifer' ? <coneGeometry args={[radius * (0.75 - index * 0.06), radius * 1.18, 7]} /> : <dodecahedronGeometry args={[radius * (0.88 - index * 0.07), 1]} />}
            <meshStandardMaterial color={index === 1 ? secondary : primary} roughness={1} flatShading />
          </mesh>
        );
      })}
      {hanging && (
        <mesh position={[0, -radius * 0.75, 0]} scale={[0.28, 1.1, 0.28]} castShadow>
          <sphereGeometry args={[radius * 0.75, 7, 5]} />
          <meshStandardMaterial color={primary} roughness={1} />
        </mesh>
      )}
      {season === 'winter' && (
        <mesh position={[0, radius * 0.42, 0]} scale={[1.08, 0.34, 1.08]}>
          <sphereGeometry args={[radius * 0.78, 8, 5]} />
          <meshStandardMaterial color="#f2f6f3" roughness={1} />
        </mesh>
      )}
    </group>
  );
}

function TreeSeasonDecor({ tree, season, branchNodes, stage, seed }: { tree: TreeDefinition; season: Season; branchNodes: BranchNode[]; stage: TreeStageDefinition; seed: number }) {
  const theme = SEASON_THEME[season];
  const leaves = seasonLeafMaterial(tree, season);
  const foliageNodes = branchNodes.filter((node) => node.depth >= 2);
  const visible = Math.ceil(foliageNodes.length * Math.min(1, stage.foliageDensity + 0.05));

  return (
    <group>
      {foliageNodes.slice(0, visible).map((node, index) => {
        const isHanging = tree.structure.canopyStyle === 'weeping' || (tree.structure.canopyStyle === 'layered' && node.depth === 2);
        const radius = 0.17 + stage.leafScale * (0.12 + seeded01(seed + index * 29) * 0.08);
        return <LeafCluster key={`leaf-${node.id}`} position={[node.end.x, node.end.y, node.end.z]} radius={radius} primary={leaves.primary} secondary={leaves.secondary} seed={seed + index * 31} season={season} family={tree.family} hanging={isHanging} />;
      })}

      {tree.family === 'blossom' && season === 'summer' && stage.foliageDensity > 0.45 && (
        <group>
          {foliageNodes.slice(0, Math.min(12, foliageNodes.length)).map((node, index) => (
            <mesh key={`flower-${node.id}`} position={[node.end.x, node.end.y + 0.06, node.end.z]}>
              <sphereGeometry args={[0.08 + seeded01(seed + index * 73) * 0.035, 7, 5]} />
              <meshStandardMaterial color={tree.visual.flower ?? theme.treeFlowerTint} roughness={0.88} />
            </mesh>
          ))}
        </group>
      )}

      {season === 'monsoon' && (
        <group>
          {foliageNodes.slice(0, 8).map((node, index) => (
            <mesh key={`moss-${node.id}`} position={[node.end.x * 0.98, node.end.y - 0.09, node.end.z * 0.98]} scale={[0.18, 0.05, 0.09]}>
              <sphereGeometry args={[0.24, 7, 4]} />
              <meshStandardMaterial color="#235f3b" roughness={1} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

// -----------------------------------------------------------------------------
// PROCEDURAL TREE RENDERER + INTERACTION
// -----------------------------------------------------------------------------

function AuthoredTreeModel({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  const clone = useMemo(() => scene.clone(true), [scene]);
  clone.traverse((object: Object3D) => {
    object.castShadow = true;
    object.receiveShadow = true;
  });
  return <primitive object={clone} />;
}

function ProceduralTree({ tree, instance, season, onSelect }: { tree: TreeDefinition; instance: TreeInstance; season: Season; onSelect: (id: string) => void }) {
  const rootRef = useRef<Group>(null);
  const structureRef = useRef<Group>(null);
  const branchRef = useRef<Group>(null);
  const foliageRef = useRef<Group>(null);
  const motion = useRef<MotionState>({ bend: 0, velocity: 0, clickKick: 0, clickGrow: 0 });
  const hoveredRef = useRef(false);
  const visualBend = useRef(0);
  const visualScale = useRef(1);
  const [hovered, setHovered] = useState(false);

  const stage = tree.stages[instance.stage];
  const branchNodes = useMemo(() => generateBranchNetwork(tree, stage, instance.seed), [tree, stage, instance.seed]);
  const localScale = 0.94 + seeded01(instance.seed) * 0.12;
  const seasonal = SEASON_THEME[season];

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 1 / 30);
    const spring = -tree.physics.stiffness * motion.current.bend;
    const damping = -tree.physics.damping * motion.current.velocity;
    motion.current.velocity += (spring + damping) * dt;
    motion.current.bend = THREE.MathUtils.clamp(motion.current.bend + motion.current.velocity * dt, -tree.physics.maxBend, tree.physics.maxBend);
    motion.current.clickKick = Math.max(0, motion.current.clickKick - dt * 4.7);
    motion.current.clickGrow = Math.max(0, motion.current.clickGrow - dt * 5.5);

    const periodic = Math.sin(clock.elapsedTime * tree.physics.idleSpeed + instance.seed * 0.13) * tree.physics.idleAmplitude;
    const hover = hoveredRef.current ? Math.sin(clock.elapsedTime * 3.2 + instance.seed) * tree.physics.idleAmplitude * 1.7 : 0;
    const target = motion.current.bend + periodic + hover;
    visualBend.current += (target - visualBend.current) * (1 - Math.exp(-tree.physics.responseSpeed * dt));
    const scaleTarget = 1 + motion.current.clickGrow * 0.06;
    visualScale.current += (scaleTarget - visualScale.current) * (1 - Math.exp(-18 * dt));

    if (!rootRef.current) return;
    const clickJitter = Math.sin(clock.elapsedTime * 34 + instance.seed) * motion.current.clickKick * 0.033;
    rootRef.current.rotation.y = instance.rotationY + clickJitter;
    rootRef.current.scale.setScalar(instance.scale * localScale * visualScale.current);

    if (structureRef.current) {
      structureRef.current.rotation.z = visualBend.current;
      structureRef.current.rotation.x = visualBend.current * 0.14;
    }
    if (branchRef.current) {
      branchRef.current.rotation.z = visualBend.current * tree.physics.branchMultiplier;
      branchRef.current.rotation.x = visualBend.current * 0.25;
    }
    if (foliageRef.current) {
      foliageRef.current.rotation.z = visualBend.current * tree.physics.foliageMultiplier;
      foliageRef.current.rotation.x = visualBend.current * 0.42;
    }
  });

  const handleClick = () => {
    // The click is feedback only. Actual Focus Forge growth/progression remains
    // in application state, so this renderer never silently changes game state.
    motion.current.clickKick = Math.min(1, motion.current.clickKick + 0.95);
    motion.current.clickGrow = Math.min(1, motion.current.clickGrow + 1);
    motion.current.velocity += tree.physics.hoverImpulse * (instance.seed % 2 === 0 ? 1 : -1);
    onSelect(instance.id);
  };

  const foliageNodes = branchNodes.filter((node) => node.depth >= 2);
  const themeLeaves = seasonLeafMaterial(tree, season);

  return (
    <group
      ref={rootRef}
      position={instance.position}
      onPointerEnter={(event) => { event.stopPropagation(); hoveredRef.current = true; setHovered(true); }}
      onPointerLeave={(event) => { event.stopPropagation(); hoveredRef.current = false; setHovered(false); }}
      onPointerDown={(event) => { event.stopPropagation(); handleClick(); }}
    >
      {stage.model ? <AuthoredTreeModel url={stage.model} /> : (
        <group ref={structureRef}>
          {/* Trunk and its child branch hierarchy are separate from foliage. This
              lets us apply a physically plausible sway from trunk → branches → leaves. */}
          <group>
            {branchNodes.filter((node) => node.depth === 0).map((node) => (
              <mesh key={node.id} geometry={makeCylinder(node.start, node.end, node.radius, 9)} castShadow receiveShadow>
                <BarkMaterial color={tree.visual.bark} dark={tree.visual.barkDark} texture={tree.visual.trunkTexture} />
              </mesh>
            ))}
          </group>

          <group ref={branchRef}>
            {branchNodes.filter((node) => node.depth > 0).map((node) => (
              <mesh key={node.id} geometry={makeCylinder(node.start, node.end, node.radius, node.depth === 1 ? 8 : 6)} castShadow receiveShadow>
                <BarkMaterial color={tree.visual.bark} dark={tree.visual.barkDark} texture={tree.visual.trunkTexture} />
              </mesh>
            ))}
          </group>

          <group ref={foliageRef}>
            <TreeSeasonDecor tree={tree} season={season} branchNodes={branchNodes} stage={stage} seed={instance.seed} />

            {/* Species-specific crown masses reinforce the silhouette while the
                underlying branch network remains visible and structural. */}
            {instance.stage !== 'sapling' && (
              <group position={[0, stage.height * tree.structure.crownLift, 0]}>
                {tree.structure.canopyStyle === 'layered' ? (
                  [0.4, 0.62, 0.82].map((fraction, index) => (
                    <mesh key={index} position={[0, index * 0.37, 0]} scale={[tree.structure.crownWidth * fraction * 0.7, 0.45 + index * 0.1, tree.structure.crownDepth * fraction * 0.7]} castShadow>
                      <coneGeometry args={[1, 1.2, 9]} />
                      <meshStandardMaterial color={index === 1 ? themeLeaves.secondary : themeLeaves.primary} roughness={1} flatShading />
                    </mesh>
                  ))
                ) : (
                  <mesh scale={[tree.structure.crownWidth * 0.62, 0.62 + stage.foliageDensity * 0.25, tree.structure.crownDepth * 0.62]} castShadow>
                    <icosahedronGeometry args={[1, 1]} />
                    <meshStandardMaterial color={themeLeaves.primary} roughness={1} flatShading />
                  </mesh>
                )}
              </group>
            )}

            {tree.structure.canopyStyle === 'weeping' && instance.stage !== 'sapling' && foliageNodes.slice(0, 7).map((node, index) => (
              <mesh key={`veil-${node.id}`} position={[node.end.x, node.end.y - 0.35, node.end.z]} scale={[0.13, 0.42 + index * 0.03, 0.13]}>
                <sphereGeometry args={[0.36, 7, 5]} />
                <meshStandardMaterial color={themeLeaves.primary} roughness={1} />
              </mesh>
            ))}
          </group>
        </group>
      )}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[Math.max(0.35, tree.structure.crownWidth * 0.5), 32]} />
        <meshStandardMaterial color="#183d27" transparent opacity={hovered ? 0.38 : 0.22} roughness={1} />
      </mesh>

      {season === 'monsoon' && (
        <mesh position={[0.08, stage.height * 0.42, -0.03]} rotation={[Math.PI / 2, 0, 0]} scale={[0.1, 0.22, 0.1]}>
          <sphereGeometry args={[0.15, 8, 6]} />
          <meshPhysicalMaterial color="#b9e8ea" roughness={0.05} transmission={0.35} transparent opacity={0.75} />
        </mesh>
      )}

      {hovered && (
        <Html position={[0, stage.height * 1.08, 0]} center distanceFactor={7.5} zIndexRange={[10, 20]}>
          <div className="tree-tooltip">
            <span className="tree-tooltip__eyebrow">PLANTED TREE</span>
            <strong>{tree.name}</strong>
            <span>{new Date(instance.plantedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          </div>
        </Html>
      )}
    </group>
  );
}

// -----------------------------------------------------------------------------
// SEASONAL TILE DECOR
// -----------------------------------------------------------------------------

function TileDecor({ season }: { season: Season }) {
  const theme = SEASON_THEME[season];
  const items = useMemo(() => Array.from({ length: 42 }, (_, index) => {
    const angle = seeded01(index + 400) * Math.PI * 2;
    const radius = 1.0 + seeded01(index + 500) * 3.15;
    return {
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius * 0.74,
      scale: 0.55 + seeded01(index + 600) * 0.85,
      rotation: seeded01(index + 700) * Math.PI * 2,
    };
  }), [season]);

  return (
    <group>
      {theme.groundDecor === 'flowers' && items.slice(0, 22).map((item, index) => (
        <group key={index} position={[item.x, 0.22, item.z]} rotation={[0, item.rotation, 0]} scale={item.scale}>
          <mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.008, 0.012, 0.18, 5]} /><meshStandardMaterial color="#3d7c35" roughness={1} /></mesh>
          <mesh position={[0, 0.2, 0]}><sphereGeometry args={[0.055, 7, 5]} /><meshStandardMaterial color={index % 3 === 0 ? '#f2c45a' : index % 3 === 1 ? '#f2e9cf' : '#e9a9c4'} roughness={1} /></mesh>
        </group>
      ))}

      {theme.groundDecor === 'leaves' && items.slice(0, 34).map((item, index) => (
        <mesh key={index} position={[item.x, 0.235, item.z]} rotation={[-Math.PI / 2 + item.scale * 0.12, 0, item.rotation]} scale={[item.scale * 0.8, item.scale * 0.45, item.scale * 0.2]}>
          <sphereGeometry args={[0.09, 6, 4]} />
          <meshStandardMaterial color={index % 3 === 0 ? '#c65f2a' : index % 3 === 1 ? '#e19a3a' : '#8f532b'} roughness={1} />
        </mesh>
      ))}

      {theme.groundDecor === 'moss' && items.slice(0, 18).map((item, index) => (
        <group key={index} position={[item.x, 0.24, item.z]} scale={item.scale}>
          <mesh scale={[0.32, 0.06, 0.2]}><sphereGeometry args={[0.3, 8, 5]} /><meshStandardMaterial color={index % 2 ? '#2c7845' : '#3b9151'} roughness={1} /></mesh>
          {index % 3 === 0 && <mesh position={[0.13, 0.11, 0]}><sphereGeometry args={[0.06, 7, 5]} /><meshStandardMaterial color="#7a5f3d" roughness={1} /></mesh>}
        </group>
      ))}

      {theme.groundDecor === 'snow' && items.slice(0, 25).map((item, index) => (
        <mesh key={index} position={[item.x, 0.26, item.z]} rotation={[-Math.PI / 2, 0, item.rotation]} scale={[item.scale, 0.55, 0.2]}>
          <sphereGeometry args={[0.18, 8, 5]} />
          <meshStandardMaterial color="#eff5f3" roughness={1} />
        </mesh>
      ))}

      {theme.puddle && items.slice(0, 9).map((item, index) => (
        <mesh key={`puddle-${index}`} position={[item.x * 0.75, 0.175, item.z * 0.72]} rotation={[-Math.PI / 2, 0, item.rotation]} scale={[1.1 + item.scale, 0.6 + item.scale * 0.4, 1]}>
          <circleGeometry args={[0.28, 24]} />
          <meshPhysicalMaterial color="#5d8991" roughness={0.08} metalness={0.06} transparent opacity={0.52} transmission={0.15} />
        </mesh>
      ))}
    </group>
  );
}

function WeatherFX({ season }: { season: Season }) {
  const theme = SEASON_THEME[season];
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const count = season === 'monsoon' ? 180 : season === 'winter' ? 130 : season === 'fall' ? 26 : 0;
    const values = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      values[i * 3] = seededSigned(8000 + i) * 5;
      values[i * 3 + 1] = 0.5 + seeded01(9000 + i) * 5.2;
      values[i * 3 + 2] = seededSigned(10000 + i) * 4.1;
    }
    return values;
  }, [season]);

  useFrame((_, delta) => {
    if (!ref.current || !positions.length) return;
    const array = ref.current.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < array.length; i += 3) {
      array[i + 1] -= (season === 'monsoon' ? 4.5 : 0.7) * delta;
      array[i] += season === 'monsoon' ? 0.5 * delta : 0;
      if (array[i + 1] < 0.15) {
        array[i + 1] = 5.4;
        array[i] = seededSigned(8000 + i) * 5;
      }
    }
    ref.current.geometry.attributes.position.needsUpdate = true;
  });

  if (!positions.length) return null;

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={positions.length / 3} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color={theme.snow ? '#f3f7f6' : theme.fallingLeaves ? '#d98a34' : '#b9e1e4'} size={season === 'monsoon' ? 0.045 : 0.09} transparent opacity={season === 'monsoon' ? 0.72 : 0.82} depthWrite={false} />
    </points>
  );
}

// -----------------------------------------------------------------------------
// 3D FIELD / TILE
// -----------------------------------------------------------------------------

function TerrainTile({ season }: { season: Season }) {
  const theme = SEASON_THEME[season];
  return (
    <group>
      {/* A real 3D panel: bevelled top slab + thicker soil undercut + raised turf.
          This is intentionally geometry, not a DOM card sitting over the scene. */}
      <RoundedBox args={[8.3, 0.48, 6.4]} radius={0.18} smoothness={4} position={[0, -0.22, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={theme.soilEdge} roughness={1} />
      </RoundedBox>
      <RoundedBox args={[8.05, 0.34, 6.18]} radius={0.16} smoothness={4} position={[0, 0.02, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={theme.soil} roughness={1} />
      </RoundedBox>
      <RoundedBox args={[7.88, 0.18, 6.0]} radius={0.12} smoothness={4} position={[0, 0.23, 0]} receiveShadow>
        <meshStandardMaterial color={theme.grass} roughness={1} />
      </RoundedBox>

      <mesh position={[0, 0.33, 0]} scale={[3.7, 0.5, 2.75]} receiveShadow>
        <boxGeometry args={[2, 0.05, 2]} />
        <meshStandardMaterial color={theme.grassDark} roughness={1} transparent opacity={0.22} />
      </mesh>

      <TileDecor season={season} />
      <WeatherFX season={season} />
    </group>
  );
}

// -----------------------------------------------------------------------------
// FOREST WORLD
// -----------------------------------------------------------------------------

const INSTANCES: TreeInstance[] = [
  { id: 'tree-001', definitionId: 'oak', stage: 'mature', plantedAt: '2026-08-04T09:30:00Z', position: [-2.25, 0.34, 0.35], rotationY: 0.15, scale: 0.95, seed: 17, alive: true },
  { id: 'tree-002', definitionId: 'birch', stage: 'small', plantedAt: '2026-08-21T15:12:00Z', position: [-0.35, 0.34, -0.75], rotationY: -0.18, scale: 0.9, seed: 61, alive: true },
  { id: 'tree-003', definitionId: 'willow', stage: 'mature', plantedAt: '2026-07-13T11:02:00Z', position: [2.15, 0.34, 0.2], rotationY: 0.28, scale: 0.96, seed: 103, alive: true },
  { id: 'tree-004', definitionId: 'cherry', stage: 'shrub', plantedAt: '2026-09-01T18:40:00Z', position: [-0.65, 0.34, 1.48], rotationY: 0.23, scale: 0.86, seed: 144, alive: true },
  { id: 'tree-005', definitionId: 'pine', stage: 'small', plantedAt: '2026-08-29T07:16:00Z', position: [1.05, 0.34, 1.55], rotationY: -0.12, scale: 0.84, seed: 191, alive: true },
  { id: 'tree-006', definitionId: 'acacia', stage: 'bush', plantedAt: '2026-09-03T12:48:00Z', position: [-2.65, 0.34, -1.55], rotationY: -0.1, scale: 0.88, seed: 227, alive: true },
  { id: 'tree-007', definitionId: 'oak', stage: 'shrub', plantedAt: '2026-09-05T10:11:00Z', position: [2.6, 0.34, -1.45], rotationY: 0.13, scale: 0.8, seed: 263, alive: true },
];

function ForestWorld({ season, onSelectTree }: { season: Season; onSelectTree: (id: string) => void }) {
  const theme = SEASON_THEME[season];
  return (
    <>
      <color attach="background" args={[theme.sky]} />
      <fog attach="fog" args={[theme.fog, 7.5, 16]} />
      <ambientLight intensity={theme.light * 0.38} />
      <directionalLight
        castShadow
        intensity={theme.light}
        position={[4.5, 8.5, 5.2]}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0002}
      />
      <hemisphereLight intensity={season === 'winter' ? 0.65 : 0.35} color="#eff8f0" groundColor={theme.soil} />

      <TerrainTile season={season} />

      {INSTANCES.map((instance) => {
        const tree = TREE_REGISTRY[instance.definitionId];
        return <ProceduralTree key={instance.id} tree={tree} instance={instance} season={season} onSelect={onSelectTree} />;
      })}

      <OrbitControls makeDefault enableDamping dampingFactor={0.08} minDistance={7} maxDistance={13} target={[0, 1.4, 0]} maxPolarAngle={Math.PI * 0.47} minPolarAngle={Math.PI * 0.28} />
    </>
  );
}

// -----------------------------------------------------------------------------
// DEBUG / PROTOTYPE UI
// -----------------------------------------------------------------------------

function App() {
  const [season, setSeason] = useState<Season>('summer');
  const [selectedTree, setSelectedTree] = useState('tree-001');
  const selectedInstance = INSTANCES.find((tree) => tree.id === selectedTree) ?? INSTANCES[0];
  const selectedDefinition = TREE_REGISTRY[selectedInstance.definitionId];

  return (
    <main className="app-shell">
      <div className="scene-shell">
        <Canvas shadows dpr={[1, 1.65]} camera={{ position: [7.4, 5.8, 8.7], fov: 39, near: 0.1, far: 40 }}>
          <ForestWorld season={season} onSelectTree={setSelectedTree} />
        </Canvas>
      </div>

      <section className="dev-panel">
        <div className="dev-panel__eyebrow">FOCUS FORGE · STRUCTURED 3D FOREST</div>
        <h1>{selectedDefinition.name}</h1>
        <p>Click gives tactile jitter + grow feedback. Hover gives physical sway and planting details. Seasonal tiles, foliage, bark decor and weather all change together.</p>

        <div className="control-row">
          {SEASONS.map((candidate) => (
            <button key={candidate} className={candidate === season ? 'control active' : 'control'} onClick={() => setSeason(candidate)}>
              {candidate[0].toUpperCase() + candidate.slice(1)}
            </button>
          ))}
        </div>

        <div className="dev-stat-grid">
          <div><span>Lifecycle</span><strong>{selectedInstance.stage}</strong></div>
          <div><span>Growth</span><strong>{Math.round(STAGE_PROGRESS[selectedInstance.stage] * 100)}%</strong></div>
          <div><span>Asset</span><strong>{selectedDefinition.stages[selectedInstance.stage].model ? 'GLB' : 'Procedural'}</strong></div>
        </div>

        <small>Prototype geometry is now structurally branched. The production pipeline can swap any stage for an artist-authored GLB without changing tree instances, seasons, interaction or world placement.</small>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
