import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { KeyboardControls, Sky } from "@react-three/drei";
import { World } from "./World";
import { Fairy } from "./Fairy";
import { SunLight } from "./SunLight";
import { Menu } from "./Menu";
import { keyMap } from "./controls";

export function App() {
  return (
    <KeyboardControls map={keyMap}>
      <Canvas shadows camera={{ fov: 50, near: 0.1, far: 400, position: [0, 5, 10] }}>
        <color attach="background" args={["#bfe3f5"]} />
        <fog attach="fog" args={["#cfe8f2", 40, 140]} />
        <Sky sunPosition={[60, 40, 30]} turbidity={4} rayleigh={0.6} />
        <hemisphereLight args={["#e8f4ff", "#5c7a3a", 0.9]} />
        <SunLight />
        <Suspense fallback={null}>
          <World />
          <Fairy />
        </Suspense>
      </Canvas>
      <Menu />
    </KeyboardControls>
  );
}
