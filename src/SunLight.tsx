import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { DirectionalLight } from "three";
import { playerPosition } from "./controls";

const SUN_OFFSET = [18, 30, 12] as const;

export function SunLight({ color = "#fff4e0", intensity = 2.2 }: { color?: string; intensity?: number }) {
  const light = useRef<DirectionalLight>(null);

  useEffect(() => {
    const l = light.current!;
    l.parent?.add(l.target);
  }, []);

  useFrame(() => {
    const l = light.current!;
    l.position.set(
      playerPosition.x + SUN_OFFSET[0],
      SUN_OFFSET[1],
      playerPosition.z + SUN_OFFSET[2],
    );
    l.target.position.copy(playerPosition);
  });

  return (
    <directionalLight
      ref={light}
      intensity={intensity}
      color={color}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-bias={-0.0005}
      shadow-camera-left={-25}
      shadow-camera-right={25}
      shadow-camera-top={25}
      shadow-camera-bottom={-25}
      shadow-camera-far={90}
    />
  );
}
