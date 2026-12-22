import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, InstancedMesh, Object3D, PointLight } from "three";
import { MAP_HALF_SIZE } from "./controls";
import type { Obstacle } from "./World";

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(42);
const spread = () => (rand() * 2 - 1) * (MAP_HALF_SIZE - 6);
const awayFromSpawn = (x: number, z: number) => Math.hypot(x, z) > 10 && Math.hypot(x - 6, z + 8) > 5;

function scatter(count: number) {
  const out: { x: number; z: number; s: number; rot: number }[] = [];
  while (out.length < count) {
    const x = spread();
    const z = spread();
    if (awayFromSpawn(x, z)) out.push({ x, z, s: 0.75 + rand() * 0.9, rot: rand() * Math.PI * 2 });
  }
  return out;
}

const pillars = scatter(55);
const arches = scatter(14);
const trees = scatter(65);
const rocks = scatter(70);
const graves = scatter(140);

export const eldenObstacles: Obstacle[] = [
  ...pillars.map((p) => ({ x: p.x, z: p.z, r: 0.85 * p.s })),
  ...trees.map((t) => ({ x: t.x, z: t.z, r: 0.6 * t.s })),
  ...rocks.map((r) => ({ x: r.x, z: r.z, r: 1.0 * r.s })),
  ...arches.flatMap((a) => {
    const dx = Math.cos(a.rot) * 2.4 * a.s;
    const dz = -Math.sin(a.rot) * 2.4 * a.s;
    return [
      { x: a.x - dx, z: a.z - dz, r: 0.65 * a.s },
      { x: a.x + dx, z: a.z + dz, r: 0.65 * a.s },
    ];
  }),
];

function Erdtree() {
  return (
    <group position={[0, 0, -MAP_HALF_SIZE - 35]}>
      {/* massive golden-bark trunk */}
      <mesh position={[0, 32, 0]}>
        <cylinderGeometry args={[6.5, 13, 66, 12]} />
        <meshStandardMaterial color="#8f6b29" emissive="#c9851a" emissiveIntensity={0.7} roughness={0.6} flatShading />
      </mesh>
      {/* twisted roots */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 12, 8, 6]} rotation={[0.2, 0, -side * 0.55]}>
          <cylinderGeometry args={[2.2, 4.5, 22, 8]} />
          <meshStandardMaterial color="#7a5a22" emissive="#b57614" emissiveIntensity={0.5} flatShading />
        </mesh>
      ))}
      {/* glowing golden canopy */}
      <mesh position={[0, 72, 0]} scale={[1.35, 1.05, 1.2]}>
        <icosahedronGeometry args={[32, 1]} />
        <meshStandardMaterial color="#ffd466" emissive="#ffaa1d" emissiveIntensity={1.5} roughness={0.4} flatShading />
      </mesh>
      <mesh position={[-22, 60, 8]} scale={[1.1, 0.9, 1.0]}>
        <icosahedronGeometry args={[20, 1]} />
        <meshStandardMaterial color="#ffca4d" emissive="#f59a16" emissiveIntensity={1.3} roughness={0.4} flatShading />
      </mesh>
      <mesh position={[24, 62, 6]} scale={[1.05, 0.95, 1.0]}>
        <icosahedronGeometry args={[21, 1]} />
        <meshStandardMaterial color="#ffd973" emissive="#ffae24" emissiveIntensity={1.35} roughness={0.4} flatShading />
      </mesh>
      <pointLight position={[0, 68, 25]} color="#ffbe44" intensity={400} distance={260} decay={1.2} />
    </group>
  );
}

function SiteOfGrace() {
  const flame = useRef<Object3D>(null);
  const light = useRef<PointLight>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (flame.current) {
      flame.current.position.y = 1.05 + Math.sin(t * 2.4) * 0.1;
      flame.current.rotation.y = t * 1.4;
    }
    if (light.current) {
      light.current.intensity = 16 + Math.sin(t * 5.5) * 3;
    }
  });

  return (
    <group position={[6, 0, -8]}>
      {/* dark stone ring */}
      <mesh position-y={0.12} receiveShadow castShadow>
        <cylinderGeometry args={[1.1, 1.35, 0.24, 9]} />
        <meshStandardMaterial color="#3c3a35" flatShading />
      </mesh>
      {/* glowing grace core */}
      <group ref={flame} position-y={1.05}>
        <mesh scale={[0.28, 0.55, 0.28]}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#fff3b0" emissive="#ffbe33" emissiveIntensity={2.5} toneMapped={false} />
        </mesh>
      </group>
      {/* guidance of grace arc pointing toward the Erdtree */}
      <mesh position={[0, 1.3, -2.6]} rotation={[Math.PI / 2 - 0.18, 0, 0]}>
        <coneGeometry args={[0.09, 4.5, 6]} />
        <meshStandardMaterial
          color="#ffe694"
          emissive="#ffba2b"
          emissiveIntensity={2.0}
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </mesh>
      <pointLight ref={light} position={[0, 1.4, 0]} color="#ffbe40" intensity={16} distance={24} decay={1.6} />
    </group>
  );
}

function RuinPillar({ x, z, s, rot }: { x: number; z: number; s: number; rot: number }) {
  const h = 2.4 + (rot % 2.6);
  return (
    <group position={[x, 0, z]} scale={s} rotation-y={rot}>
      <mesh position-y={0.25} castShadow receiveShadow>
        <boxGeometry args={[1.3, 0.5, 1.3]} />
        <meshStandardMaterial color="#5c5950" flatShading />
      </mesh>
      <mesh position-y={0.5 + h / 2} castShadow receiveShadow>
        <cylinderGeometry args={[0.45, 0.52, h, 8]} />
        <meshStandardMaterial color="#6e6b60" flatShading />
      </mesh>
    </group>
  );
}

function RuinArch({ x, z, s, rot }: { x: number; z: number; s: number; rot: number }) {
  return (
    <group position={[x, 0, z]} scale={s} rotation-y={rot}>
      <mesh position={[-2.4, 2.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.9, 5, 0.9]} />
        <meshStandardMaterial color="#656258" flatShading />
      </mesh>
      <mesh position={[2.4, 2.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.9, 5, 0.9]} />
        <meshStandardMaterial color="#656258" flatShading />
      </mesh>
      <mesh position={[0, 5.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.2, 0.9, 1.1]} />
        <meshStandardMaterial color="#57544b" flatShading />
      </mesh>
    </group>
  );
}

function GnarledTree({ x, z, s, rot }: { x: number; z: number; s: number; rot: number }) {
  return (
    <group position={[x, 0, z]} scale={s} rotation-y={rot}>
      <mesh position-y={1.6} rotation-z={0.08} castShadow>
        <cylinderGeometry args={[0.18, 0.36, 3.2, 6]} />
        <meshStandardMaterial color="#3c3024" flatShading />
      </mesh>
      <mesh position={[0.25, 3.7, 0]} castShadow>
        <icosahedronGeometry args={[1.45, 0]} />
        <meshStandardMaterial color="#9e7426" emissive="#4a2e05" emissiveIntensity={0.2} flatShading />
      </mesh>
      <mesh position={[-0.6, 4.3, 0.4]} castShadow>
        <icosahedronGeometry args={[0.95, 0]} />
        <meshStandardMaterial color="#b8882e" emissive="#523308" emissiveIntensity={0.2} flatShading />
      </mesh>
    </group>
  );
}

function SlateRock({ x, z, s, rot }: { x: number; z: number; s: number; rot: number }) {
  return (
    <mesh position={[x, 0.35 * s, z]} scale={[s * 1.1, s * 0.75, s * 0.95]} rotation-y={rot} castShadow receiveShadow>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#4c4b45" flatShading />
    </mesh>
  );
}

function Gravestones() {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const dummy = new Object3D();
    graves.forEach((g, i) => {
      dummy.position.set(g.x, 0.45 * g.s, g.z);
      dummy.rotation.set((g.rot % 0.25) - 0.12, g.rot, (g.s % 0.2) - 0.1);
      dummy.scale.set(0.45 * g.s, 0.95 * g.s, 0.14 * g.s);
      dummy.updateMatrix();
      mesh.current!.setMatrixAt(i, dummy.matrix);
    });
    mesh.current!.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, graves.length]} castShadow receiveShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#67655c" flatShading />
    </instancedMesh>
  );
}

const EMBER_COUNT = 260;

function ErdtreeEmbers() {
  const mesh = useRef<InstancedMesh>(null);
  const seeds = useMemo(() => {
    const r = mulberry32(99);
    return Array.from({ length: EMBER_COUNT }, () => ({
      x: (r() * 2 - 1) * MAP_HALF_SIZE,
      y: r() * 14,
      z: (r() * 2 - 1) * MAP_HALF_SIZE,
      speed: 0.35 + r() * 0.55,
      drift: r() * Math.PI * 2,
      scale: 0.05 + r() * 0.07,
    }));
  }, []);
  const dummy = useMemo(() => new Object3D(), []);

  useLayoutEffect(() => {
    const c = new Color();
    for (let i = 0; i < EMBER_COUNT; i++) {
      mesh.current!.setColorAt(i, c.set(i % 2 === 0 ? "#ffd966" : "#ffae2b"));
    }
    mesh.current!.instanceColor!.needsUpdate = true;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    for (let i = 0; i < EMBER_COUNT; i++) {
      const s = seeds[i];
      const y = ((s.y + t * s.speed) % 14) + 0.3;
      dummy.position.set(s.x + Math.sin(t * 0.6 + s.drift) * 0.8, y, s.z + Math.cos(t * 0.5 + s.drift) * 0.8);
      dummy.rotation.set(t + s.drift, t * 0.7, 0);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      mesh.current!.setMatrixAt(i, dummy.matrix);
    }
    mesh.current!.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, EMBER_COUNT]}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#ffd966" toneMapped={false} />
    </instancedMesh>
  );
}

function Crags() {
  const crags = useMemo(() => {
    const r = mulberry32(77);
    return Array.from({ length: 32 }, (_, i) => {
      const a = (i / 32) * Math.PI * 2 + r() * 0.18;
      const d = MAP_HALF_SIZE + 16 + r() * 22;
      return { x: Math.cos(a) * d, z: Math.sin(a) * d, s: 16 + r() * 22, rot: r() * Math.PI };
    });
  }, []);

  return (
    <>
      {crags.map((c, i) => (
        <mesh key={i} position={[c.x, c.s * 0.25, c.z]} scale={[c.s, c.s * 1.15, c.s]} rotation-y={c.rot}>
          <coneGeometry args={[1, 1.3, 6]} />
          <meshStandardMaterial color="#34332a" flatShading />
        </mesh>
      ))}
    </>
  );
}

export function EldenWorld() {
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[MAP_HALF_SIZE * 2 + 120, MAP_HALF_SIZE * 2 + 120]} />
        <meshStandardMaterial color="#4e4f36" roughness={0.95} />
      </mesh>
      <Erdtree />
      <SiteOfGrace />
      {pillars.map((p, i) => (
        <RuinPillar key={i} {...p} />
      ))}
      {arches.map((a, i) => (
        <RuinArch key={i} {...a} />
      ))}
      {trees.map((t, i) => (
        <GnarledTree key={i} {...t} />
      ))}
      {rocks.map((r, i) => (
        <SlateRock key={i} {...r} />
      ))}
      <Gravestones />
      <ErdtreeEmbers />
      <Crags />
    </>
  );
}
