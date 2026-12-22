import { Suspense, useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { KeyboardControls, Sky } from "@react-three/drei";
import { World, obstacles as meadowObstacles } from "./World";
import { EldenWorld, eldenObstacles } from "./EldenWorld";
import { Fairy } from "./Fairy";
import { SunLight } from "./SunLight";
import { Menu, type MapId } from "./Menu";
import { keyMap } from "./controls";

export function App() {
  const [map, setMap] = useState<MapId>("elden");
  const isElden = map === "elden";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "KeyM" && !e.repeat) {
        setMap((m) => (m === "meadow" ? "elden" : "meadow"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <KeyboardControls map={keyMap}>
      <Canvas shadows camera={{ fov: 50, near: 0.1, far: 400, position: [0, 5, 10] }}>
        <color attach="background" args={[isElden ? "#2b2116" : "#bfe3f5"]} />
        <fog attach="fog" args={[isElden ? "#3b2c1a" : "#cfe8f2", isElden ? 26 : 40, isElden ? 155 : 140]} />
        {isElden ? (
          <>
            <Sky sunPosition={[0, 6, -100]} turbidity={12} rayleigh={2.4} mieCoefficient={0.025} mieDirectionalG={0.85} />
            <hemisphereLight args={["#f5c578", "#2d261a", 0.7]} />
            <SunLight color="#ffd28a" intensity={2.4} />
          </>
        ) : (
          <>
            <Sky sunPosition={[60, 40, 30]} turbidity={4} rayleigh={0.6} />
            <hemisphereLight args={["#e8f4ff", "#5c7a3a", 0.9]} />
            <SunLight color="#fff4e0" intensity={2.2} />
          </>
        )}
        <Suspense fallback={null}>
          {isElden ? <EldenWorld /> : <World />}
          <Fairy obstacles={isElden ? eldenObstacles : meadowObstacles} />
        </Suspense>
      </Canvas>
      <Menu map={map} onMapChange={setMap} />
    </KeyboardControls>
  );
}
