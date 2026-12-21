import { useLayoutEffect, useMemo, useRef } from "react";
import { Color, InstancedMesh, Object3D } from "three";
import { MAP_HALF_SIZE } from "./controls";

export type Obstacle = { x: number; z: number; r: number };

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(7);
const spread = () => (rand() * 2 - 1) * (MAP_HALF_SIZE - 4);
const awayFromSpawn = (x: number, z: number) => Math.hypot(x, z) > 9;

function scatter(count: number) {
  const out: { x: number; z: number; s: number; rot: number }[] = [];
  while (out.length < count) {
    const x = spread();
    const z = spread();
    if (awayFromSpawn(x, z)) out.push({ x, z, s: 0.7 + rand() * 0.8, rot: rand() * Math.PI * 2 });
  }
  return out;
}

const trees = scatter(90);
const rocks = scatter(60);
const flowers = Array.from({ length: 900 }, () => ({
  x: spread(),
  z: spread(),
  s: 0.6 + rand() * 0.6,
  hue: rand(),
}));

export const obstacles: Obstacle[] = [
  ...trees.map((t) => ({ x: t.x, z: t.z, r: 0.55 * t.s })),
  ...rocks.map((r) => ({ x: r.x, z: r.z, r: 0.9 * r.s })),
];

const FLOWER_COLORS = ["#ff7a6b", "#ffd25e", "#ffffff", "#c99bff", "#ff9ccf"];

function Flowers() {
  const heads = useRef<InstancedMesh>(null);
  const stems = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const dummy = new Object3D();
    const color = new Color();
    flowers.forEach((f, i) => {
      dummy.position.set(f.x, 0.25 * f.s, f.z);
      dummy.scale.setScalar(f.s);
      dummy.updateMatrix();
      stems.current!.setMatrixAt(i, dummy.matrix);
      dummy.position.y = 0.5 * f.s;
      dummy.updateMatrix();
      heads.current!.setMatrixAt(i, dummy.matrix);
      heads.current!.setColorAt(i, color.set(FLOWER_COLORS[Math.floor(f.hue * FLOWER_COLORS.length)]));
    });
    stems.current!.instanceMatrix.needsUpdate = true;
    heads.current!.instanceMatrix.needsUpdate = true;
    heads.current!.instanceColor!.needsUpdate = true;
  }, []);

  return (
    <>
      <instancedMesh ref={stems} args={[undefined, undefined, flowers.length]}>
        <cylinderGeometry args={[0.02, 0.02, 0.5, 4]} />
        <meshStandardMaterial color="#4f8a3a" />
      </instancedMesh>
      <instancedMesh ref={heads} args={[undefined, undefined, flowers.length]}>
        <icosahedronGeometry args={[0.1, 0]} />
        <meshStandardMaterial />
      </instancedMesh>
    </>
  );
}

function Tree({ x, z, s, rot }: { x: number; z: number; s: number; rot: number }) {
  return (
    <group position={[x, 0, z]} scale={s} rotation-y={rot}>
      <mesh position-y={1.2} castShadow>
        <cylinderGeometry args={[0.22, 0.32, 2.4, 7]} />
        <meshStandardMaterial color="#7a5232" flatShading />
      </mesh>
      <mesh position-y={3.4} castShadow>
        <icosahedronGeometry args={[1.6, 0]} />
        <meshStandardMaterial color="#5fae4e" flatShading />
      </mesh>
      <mesh position={[0.6, 4.4, 0.3]} castShadow>
        <icosahedronGeometry args={[1.0, 0]} />
        <meshStandardMaterial color="#6fc05c" flatShading />
      </mesh>
    </group>
  );
}

function Rock({ x, z, s, rot }: { x: number; z: number; s: number; rot: number }) {
  return (
    <mesh position={[x, 0.25 * s, z]} scale={[s, s * 0.6, s * 0.9]} rotation-y={rot} castShadow receiveShadow>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#a2a49c" flatShading />
    </mesh>
  );
}

function Hills() {
  const hills = useMemo(() => {
    const r = mulberry32(21);
    return Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2 + r() * 0.2;
      const d = MAP_HALF_SIZE + 12 + r() * 20;
      return { x: Math.cos(a) * d, z: Math.sin(a) * d, s: 14 + r() * 16 };
    });
  }, []);
  return (
    <>
      {hills.map((h, i) => (
        <mesh key={i} position={[h.x, -h.s * 0.45, h.z]} scale={[h.s, h.s * 0.8, h.s]}>
          <sphereGeometry args={[1, 16, 12]} />
          <meshStandardMaterial color="#79b863" flatShading />
        </mesh>
      ))}
    </>
  );
}

export function World() {
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[MAP_HALF_SIZE * 2 + 80, MAP_HALF_SIZE * 2 + 80]} />
        <meshStandardMaterial color="#86c66e" />
      </mesh>
      {trees.map((t, i) => (
        <Tree key={i} {...t} />
      ))}
      {rocks.map((r, i) => (
        <Rock key={i} {...r} />
      ))}
      <Flowers />
      <Hills />
    </>
  );
}
