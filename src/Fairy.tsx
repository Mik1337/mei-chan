import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF, useKeyboardControls } from "@react-three/drei";
import {
  AnimationClip,
  AnimationMixer,
  Bone,
  Group,
  LoopOnce,
  MathUtils,
  Mesh,
  Object3D,
  PropertyBinding,
  Quaternion,
  Vector3,
} from "three";
import { MAP_HALF_SIZE, playerPosition, type Controls } from "./controls";
import type { Obstacle } from "./World";

const MODEL_URL = `${import.meta.env.BASE_URL}fairy.glb`;
const WALK_SPEED = 5.5;
const SPRINT_SPEED = 10;
const CROUCH_SPEED = 2.4;
const JUMP_VELOCITY = 9.5;
const GRAVITY = 26;
const PLAYER_RADIUS = 0.8;
const SKIRT_COUNT = 5;
const CROUCH_DROP = 0.45;
const LAND_DROP = 0.25;

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

const _axis = new Vector3();
const _parentQuat = new Quaternion();
const _rot = new Quaternion();

// must run after mixer.update, which overwrites bone quaternions every frame
function rotateBone(bone: Object3D, axis: Vector3, angle: number, facing: Quaternion) {
  if (!bone.parent || angle === 0) return;
  bone.parent.getWorldQuaternion(_parentQuat);
  _axis.copy(axis).applyQuaternion(facing).applyQuaternion(_parentQuat.invert());
  bone.quaternion.premultiply(_rot.setFromAxisAngle(_axis.normalize(), angle));
}

function shortestAngle(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function onlyTracks(clip: AnimationClip, keep: (name: string) => boolean) {
  const out = clip.clone();
  out.tracks = out.tracks.filter((t) => keep(t.name));
  return out;
}

export function Fairy({ obstacles }: { obstacles: Obstacle[] }) {
  const { scene, animations } = useGLTF(MODEL_URL);
  const player = useRef<Group>(null);
  const body = useRef<Group>(null);
  const blob = useRef<Mesh>(null);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const [, getKeys] = useKeyboardControls<Controls>();

  const rig = useMemo(() => {
    const bone = (name: string) => scene.getObjectByName(PropertyBinding.sanitizeNodeName(name)) as Bone;
    scene.traverse((o) => {
      if ((o as Mesh).isMesh) {
        o.castShadow = true;
        o.frustumCulled = false;
      }
    });
    scene.updateMatrixWorld(true);

    const hipsPos = bone("hips").getWorldPosition(new Vector3());
    const skirt = Array.from({ length: SKIRT_COUNT }, (_, i) => {
      const upper = bone(`skirt_${i}.01`);
      const lower = bone(`skirt_${i}.02`);
      const waist = upper.getWorldPosition(new Vector3());
      const knee = lower.getWorldPosition(new Vector3());
      const hem = knee.clone().multiplyScalar(2).sub(waist);
      const drop = waist.y - Math.max(hem.y, 0);
      const length = hem.distanceTo(waist);
      const out = knee.sub(hipsPos).setY(0).normalize();
      return {
        upper,
        lower,
        flareAxis: new Vector3().crossVectors(out, Y).normalize(),
        restAngle: Math.acos(MathUtils.clamp(drop / length, -1, 1)),
        drop,
        length,
      };
    });

    const isEye = (track: string) => track.startsWith("eye");
    const mixer = new AnimationMixer(scene);
    const idleClip = animations.find((a) => a.name === "Idle")!;
    const blinkClip = animations.find((a) => a.name === "Blink")!;
    const idle = mixer.clipAction(onlyTracks(idleClip, (t) => !isEye(t)));
    const blink = mixer.clipAction(onlyTracks(blinkClip, isEye));
    blink.setLoop(LoopOnce, 1);

    return {
      mixer,
      idle,
      blink,
      skirt,
      hips: bone("hips"),
      head: bone("head"),
      headTip: bone("head_tip"),
      arms: (["L", "R"] as const).map((side) => ({
        side: side === "L" ? 1 : -1,
        upper: bone(`upper_arm.${side}`),
        fore: bone(`forearm.${side}`),
        hand: bone(`hand.${side}`),
      })),
      eyesOpen: scene.getObjectByName("Fairy_EyesOpen")!,
      eyesClosed: scene.getObjectByName("Fairy_EyesClosed")!,
    };
  }, [scene, animations]);

  const state = useRef({
    velocity: new Vector3(),
    vy: 0,
    grounded: true,
    jumpHeld: false,
    yaw: 0,
    turnRate: 0,
    move: 0,
    crouch: 0,
    land: 0,
    phase: 0,
    blinkIn: 2,
    camYaw: 0,
    camPitch: 0.32,
    camDist: 9,
  });

  useEffect(() => {
    rig.idle.play();
    rig.eyesClosed.visible = false;
    return () => {
      rig.mixer.stopAllAction();
    };
  }, [rig]);

  useEffect(() => {
    const el = gl.domElement;
    const click = () => {
      if (document.pointerLockElement !== el) el.requestPointerLock?.();
    };
    const move = (e: MouseEvent) => {
      if (document.pointerLockElement !== el) return;
      const s = state.current;
      // chrome sometimes reports a huge jump on the first event after locking
      const dx = MathUtils.clamp(e.movementX, -120, 120);
      const dy = MathUtils.clamp(e.movementY, -120, 120);
      s.camYaw -= dx * 0.004;
      s.camPitch = MathUtils.clamp(s.camPitch + dy * 0.003, 0.05, 1.2);
    };
    const wheel = (e: WheelEvent) => {
      const s = state.current;
      s.camDist = MathUtils.clamp(s.camDist + e.deltaY * 0.01, 4, 22);
    };
    el.addEventListener("click", click);
    document.addEventListener("mousemove", move);
    el.addEventListener("wheel", wheel, { passive: true });
    return () => {
      el.removeEventListener("click", click);
      document.removeEventListener("mousemove", move);
      el.removeEventListener("wheel", wheel);
    };
  }, [gl]);

  const camTarget = useMemo(() => new Vector3(), []);
  const camGoal = useMemo(() => new Vector3(), []);
  const wish = useMemo(() => new Vector3(), []);
  const facing = useMemo(() => new Quaternion(), []);
  const hipsWorld = useMemo(() => new Vector3(), []);
  const hipsDrop = useMemo(() => new Vector3(), []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const s = state.current;
    const keys = getKeys();
    const p = player.current!;
    const b = body.current!;

    const ix = Number(keys.right) - Number(keys.left);
    const iz = Number(keys.forward) - Number(keys.back);
    const sin = Math.sin(s.camYaw);
    const cos = Math.cos(s.camYaw);
    wish.set(-sin * iz + cos * ix, 0, -cos * iz - sin * ix);
    const hasInput = wish.lengthSq() > 0;
    if (hasInput) wish.normalize();

    const crouching = keys.crouch && s.grounded;
    s.crouch = MathUtils.damp(s.crouch, crouching ? 1 : 0, 12, dt);
    const baseSpeed = keys.sprint && !crouching ? SPRINT_SPEED : WALK_SPEED;
    const speed = MathUtils.lerp(baseSpeed, CROUCH_SPEED, s.crouch);
    s.velocity.x = MathUtils.damp(s.velocity.x, wish.x * speed, s.grounded ? 12 : 4, dt);
    s.velocity.z = MathUtils.damp(s.velocity.z, wish.z * speed, s.grounded ? 12 : 4, dt);

    if (keys.jump && !s.jumpHeld && s.grounded) {
      s.vy = JUMP_VELOCITY * (1 + s.crouch * 0.25);
      s.grounded = false;
    }
    s.jumpHeld = keys.jump;

    p.position.x += s.velocity.x * dt;
    p.position.z += s.velocity.z * dt;
    if (!s.grounded) {
      s.vy -= GRAVITY * dt;
      p.position.y += s.vy * dt;
      if (p.position.y <= 0) {
        s.land = Math.min(1, -s.vy / JUMP_VELOCITY);
        p.position.y = 0;
        s.vy = 0;
        s.grounded = true;
      }
    }

    for (const o of obstacles) {
      const dx = p.position.x - o.x;
      const dz = p.position.z - o.z;
      const min = o.r + PLAYER_RADIUS;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        p.position.x = o.x + (dx / d) * min;
        p.position.z = o.z + (dz / d) * min;
      }
    }
    p.position.x = MathUtils.clamp(p.position.x, -MAP_HALF_SIZE, MAP_HALF_SIZE);
    p.position.z = MathUtils.clamp(p.position.z, -MAP_HALF_SIZE, MAP_HALF_SIZE);
    playerPosition.copy(p.position);
    blob.current!.position.y = 0.01 - p.position.y;
    blob.current!.scale.setScalar(1 / (1 + p.position.y * 0.25));

    const planarSpeed = Math.hypot(s.velocity.x, s.velocity.z);
    if (hasInput) {
      const delta = shortestAngle(s.yaw, Math.atan2(wish.x, wish.z));
      const step = delta * (1 - Math.exp(-12 * dt));
      s.yaw += step;
      s.turnRate = MathUtils.damp(s.turnRate, step / dt, 8, dt);
    } else {
      s.turnRate = MathUtils.damp(s.turnRate, 0, 8, dt);
    }
    p.rotation.y = s.yaw;

    s.move = MathUtils.damp(s.move, planarSpeed / WALK_SPEED, 10, dt);
    s.land = MathUtils.damp(s.land, 0, 9, dt);
    s.phase += dt * (6 + planarSpeed * 1.4);

    const air = s.grounded ? 0 : 1;
    const hop = s.grounded ? Math.abs(Math.sin(s.phase)) * 0.22 * s.move * (1 - s.crouch * 0.7) : 0;
    const squish = s.crouch * CROUCH_DROP + s.land * LAND_DROP;
    b.position.y = hop;
    b.rotation.x = MathUtils.damp(b.rotation.x, 0.16 * s.move - air * 0.06, 8, dt);
    b.rotation.z = MathUtils.damp(b.rotation.z, MathUtils.clamp(-s.turnRate * 0.04, -0.25, 0.25), 6, dt);

    rig.idle.setEffectiveWeight(MathUtils.lerp(1, 0.35, Math.min(1, s.move + air)));
    s.blinkIn -= dt;
    if (s.blinkIn <= 0 && s.grounded) {
      rig.blink.reset().play();
      s.blinkIn = 2.5 + Math.random() * 3;
    }
    rig.mixer.update(dt);
    rig.eyesOpen.visible = s.grounded;
    rig.eyesClosed.visible = !rig.eyesOpen.visible;

    p.updateMatrixWorld(true);
    facing.setFromAxisAngle(Y, s.yaw);

    if (squish > 0.001 && rig.hips.parent) {
      const parent = rig.hips.parent;
      rig.hips.getWorldPosition(hipsWorld);
      hipsDrop.copy(hipsWorld).setY(hipsWorld.y - squish);
      parent.worldToLocal(hipsWorld);
      parent.worldToLocal(hipsDrop);
      rig.hips.position.add(hipsDrop.sub(hipsWorld));
      rig.hips.updateMatrixWorld(true);
    }

    const swing = Math.sin(s.phase) * s.move;
    for (const arm of rig.arms) {
      const out = air * 1.1 + s.crouch * 0.35 + s.land * 0.3;
      rotateBone(arm.upper, Z, arm.side * out, facing);
      rotateBone(arm.upper, X, swing * 0.55 * arm.side, facing);
      rotateBone(arm.fore, Z, arm.side * air * 0.5, facing);
      rotateBone(arm.hand, Z, arm.side * air * 0.4, facing);
    }

    const flare = air * 0.35 + Math.abs(Math.sin(s.phase)) * 0.08 * s.move;
    for (let i = 0; i < rig.skirt.length; i++) {
      const petal = rig.skirt[i];
      const ripple = Math.sin(s.phase * 2 + i * 1.3) * 0.06 * s.move;
      const squishAngle =
        Math.acos(MathUtils.clamp((petal.drop - squish) / petal.length, -1, 1)) - petal.restAngle;
      rotateBone(petal.upper, petal.flareAxis, flare + ripple + squishAngle, facing);
      rotateBone(petal.lower, petal.flareAxis, flare * 0.6 - s.vy * 0.012, facing);
    }

    rotateBone(rig.head, Z, MathUtils.clamp(s.turnRate * 0.05, -0.3, 0.3), facing);
    rotateBone(rig.head, X, -0.12 * s.move, facing);
    rotateBone(rig.headTip, X, -s.vy * 0.03 - swing * 0.1, facing);
    rotateBone(rig.headTip, Z, -s.turnRate * 0.06, facing);

    camTarget.set(p.position.x, p.position.y * 0.6 + 1.7 - squish * 0.6, p.position.z);
    const horiz = Math.cos(s.camPitch) * s.camDist;
    camGoal.set(
      camTarget.x + Math.sin(s.camYaw) * horiz,
      camTarget.y + Math.sin(s.camPitch) * s.camDist,
      camTarget.z + Math.cos(s.camYaw) * horiz,
    );
    camera.position.lerp(camGoal, 1 - Math.exp(-8 * dt));
    camera.lookAt(camTarget);
  });

  return (
    <group ref={player}>
      <group ref={body}>
        <primitive object={scene} />
      </group>
      <mesh ref={blob} rotation-x={-Math.PI / 2} position-y={0.01}>
        <circleGeometry args={[0.9, 24]} />
        <meshBasicMaterial color="#000" transparent opacity={0.12} depthWrite={false} />
      </mesh>
    </group>
  );
}

useGLTF.preload(MODEL_URL);
